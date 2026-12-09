/// <reference types="google.maps" />
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  Polyline,
  useMap,
  useMapsLibrary,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Plus,
  Minus,
  Maximize2,
  Briefcase,
  Search,
  Users,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Route as RouteIcon,
  Clock,
  Wrench,
  CheckCircle2,
  Target,
  LocateFixed,
  MapPin,
  X,
  Loader2,
  Navigation,
  Trash2,
  History,
  Copy,
  Check,
} from 'lucide-react';
import { Language, WorkerRecord } from '../types/ops';
import { t } from '../i18n/translations';
import { computeRadialSpiderfyLayout, SpatialHub, SpiderfiedWorker } from '../utils/spiderfy';
import {
  buildWorkerShareMessage,
  copyTextToClipboard,
  extractAndLocateAddress,
} from '../utils/locationHelpers';
import { fetchStrTechLocationTrail } from '../firebase/shebatechService';

export interface PinnedSearchAddress {
  id: string;
  rawText: string;
  cleanAddress: string;
  fullAddress: string;
  formattedAddress: string;
  areaOrCity: string;
  removedDetailsSummary: string;
  detectedCustomerName?: string;
  detectedCustomerPhone?: string;
  lat: number;
  lng: number;
  placeId?: string;
  googleMapUrl: string;
  source: 'places' | 'geocode';
  elapsedMs?: number;
}

export interface JobAssignmentPrefill {
  customerName?: string;
  customerPhone?: string;
  address?: string;
  googleMapUrl?: string;
  geo?: { lat: number; lng: number };
}

export interface FleetMapViewProps {
  lang: Language;
  workers: WorkerRecord[];
  onAssignWorker: (worker: WorkerRecord, prefill?: JobAssignmentPrefill) => void;
  onInspectWorker: (worker: WorkerRecord) => void;
  statusFilter?: 'all' | 'active' | 'inactive';
  onStatusFilterChange?: (filter: 'all' | 'active' | 'inactive') => void;
  focusRequest?: { workerId: string; nonce: number } | null;
}

const DEFAULT_CENTER: google.maps.LatLngLiteral = { lat: 23.7997, lng: 90.3372 };
const DEFAULT_ZOOM = 14;
const OVERVIEW_AUTO_ZOOM = 14;

// Worker Avatar Pin strictly styled as shown in user's reference Screenshot 2
function WorkerAvatarPin({
  worker,
  selected,
}: {
  worker: WorkerRecord;
  selected: boolean;
}) {
  const isAct = worker.isActive;
  const initial = worker.name.slice(0, 2);

  return (
    <div className="group relative flex flex-col items-center cursor-pointer select-none">
      {/* Active Glowing Radar Beacon */}
      {isAct && (
        <>
          <span className="absolute top-0 -inset-3 rounded-full bg-emerald-400/50 animate-ping pointer-events-none duration-1000" />
          <span className="absolute top-0 -inset-4 rounded-full bg-emerald-300/30 animate-pulse pointer-events-none" />
        </>
      )}

      {/* Circle Avatar matching Screenshot 2 */}
      <div
        className={`relative flex items-center justify-center w-12 h-12 rounded-full border-4 shadow-xl transition-transform duration-200 bg-white ${
          isAct
            ? 'border-[#0F766E] ring-4 ring-emerald-400/40 text-slate-900'
            : 'border-[#E11D48] text-[#E11D48]'
        } ${selected ? 'scale-125 ring-4 ring-slate-900/30' : 'group-hover:scale-110'}`}
      >
        {worker.photoUrl ? (
          <img
            src={worker.photoUrl}
            alt={worker.name}
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <span className="text-sm font-extrabold tracking-tight">{initial}</span>
        )}
      </div>

      {/* Pill Label with Bike Icon matching Screenshot 2 */}
      <div
        className={`mt-1 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shadow-lg flex items-center gap-1.5 border transition-all ${
          isAct
            ? 'bg-[#0F766E] text-white border-emerald-300 shadow-emerald-700/40 animate-pulse'
            : 'bg-[#E11D48] text-white border-rose-300 shadow-rose-700/40'
        }`}
      >
        <span className="text-sm leading-none">🚲</span>
        <span>{worker.name}</span>
        {!isAct && (
          <span className="text-[10px] font-normal opacity-90 border-l border-white/40 pl-1.5">
            শেষ অবস্থান
          </span>
        )}
      </div>
    </div>
  );
}

// Center Hub Badge matching Screenshot 2 (e.g. ⚫ 12 here)
function HubClusterBadge({
  hub,
  isInactiveOnly,
}: {
  hub: SpatialHub;
  isInactiveOnly?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950 text-white border-2 border-white shadow-2xl text-xs font-bold whitespace-nowrap select-none">
      <span
        className={`w-2.5 h-2.5 rounded-full ${
          isInactiveOnly ? 'bg-rose-500' : 'bg-amber-400 animate-pulse'
        }`}
      />
      <span>
        {hub.workers.length} {isInactiveOnly ? 'Inactive here' : 'here'}
      </span>
    </div>
  );
}

interface WorkerAdvancedMarkerProps {
  item: SpiderfiedWorker;
  selected: boolean;
  zIndex: number;
  onSelect: (worker: WorkerRecord, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
  onRegisterMarker: (id: string, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}

function WorkerAdvancedMarker({
  item,
  selected,
  zIndex,
  onSelect,
  onRegisterMarker,
}: WorkerAdvancedMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  useEffect(() => {
    onRegisterMarker(item.worker.id, marker);
  }, [item.worker.id, marker, onRegisterMarker]);

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: item.displayLat, lng: item.displayLng }}
      zIndex={zIndex}
      title={`${item.worker.name} (${item.worker.isActive ? 'Live' : 'Last Location'})`}
      onClick={() => onSelect(item.worker, marker)}
    >
      <WorkerAvatarPin worker={item.worker} selected={selected} />
    </AdvancedMarker>
  );
}

// Target Red/White Pin inspired by the user's reference image
function SearchTargetPin({ pin }: { pin: PinnedSearchAddress }) {
  return (
    <div className="group relative flex flex-col items-center cursor-pointer select-none">
      {/* Pulsing radar ring */}
      <span className="absolute -top-2 w-14 h-14 rounded-full bg-rose-500/35 animate-ping pointer-events-none" />
      <span className="absolute -top-1 w-12 h-12 rounded-full bg-rose-500/20 animate-pulse pointer-events-none" />

      {/* Target Bullseye Marker SVG */}
      <svg
        width="44"
        height="56"
        viewBox="0 0 44 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative drop-shadow-[0_10px_18px_rgba(225,29,72,0.5)] transition-transform duration-200 group-hover:scale-110"
      >
        <path d="M22 30L17 54L22 55L27 54L22 30Z" fill="#CBD5E1" />
        <circle cx="22" cy="20" r="18" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="22" cy="20" r="10.5" fill="#E2E8F0" />
        <circle cx="22" cy="20" r="5" fill="#FFFFFF" />
      </svg>

      {/* Clean Address Floating Pill */}
      <div className="mt-0.5 max-w-[230px] px-3 py-1 rounded-full bg-slate-950/95 text-white border border-rose-400/70 shadow-xl text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md">
        <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
        <span className="truncate">{pin.cleanAddress}</span>
      </div>
    </div>
  );
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function GoogleMapInner({
  lang,
  allWorkers,
  filteredWorkers,
  selectedWorker,
  setSelectedWorker,
  statusFilter,
  setStatusFilter,
  myGps,
  onLocateMe,
  onAssignWorker,
  onAuthFailure,
  showLiveRoute,
  onToggleLiveRoute,
  workerTrails,
  searchedPin,
  pinFocusTrigger,
  focusRequest,
  placesSearchRef,
}: {
  lang: Language;
  allWorkers: WorkerRecord[];
  filteredWorkers: WorkerRecord[];
  selectedWorker: WorkerRecord | null;
  setSelectedWorker: (w: WorkerRecord | null) => void;
  statusFilter: 'all' | 'active' | 'inactive';
  setStatusFilter: (f: 'all' | 'active' | 'inactive') => void;
  myGps: google.maps.LatLngLiteral | null;
  onLocateMe: () => void;
  onAssignWorker: (w: WorkerRecord, prefill?: JobAssignmentPrefill) => void;
  onAuthFailure: () => void;
  showLiveRoute: boolean;
  onToggleLiveRoute: () => void;
  workerTrails: Record<string, google.maps.LatLngLiteral[]>;
  searchedPin: PinnedSearchAddress | null;
  pinFocusTrigger: number;
  focusRequest?: { workerId: string; nonce: number } | null;
  placesSearchRef: React.MutableRefObject<
    ((
      query: string,
      options?: { isDhakaRegion?: boolean }
    ) => Promise<{
      lat: number;
      lng: number;
      formattedAddress: string;
      placeId?: string;
    } | null>) | null
  >;
}) {
  const map = useMap();
  const geometryLib = useMapsLibrary('geometry');
  const placesLib = useMapsLibrary('places');
  const status = useApiLoadingStatus();
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [activeMarkerEl, setActiveMarkerEl] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [pinInfoOpen, setPinInfoOpen] = useState(false);
  const markerLookupRef = useRef<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
      onAuthFailure();
    }
  }, [status, onAuthFailure]);

  // Expose modern Places API (New) Place.searchByText bridge supporting all 64 districts of Bangladesh
  useEffect(() => {
    if (!placesLib?.Place) {
      placesSearchRef.current = null;
      return;
    }
    placesSearchRef.current = async (query: string, options?: { isDhakaRegion?: boolean }) => {
      const request: google.maps.places.SearchByTextRequest = {
        textQuery: query,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        region: 'bd',
        language: 'en',
        maxResultCount: 4,
        ...(options?.isDhakaRegion
          ? {
              locationBias: {
                center: { lat: 23.88, lng: 90.39 },
                radius: 45000,
              },
            }
          : {}),
      };
      const { places } = await placesLib.Place.searchByText(request);
      if (!places?.length) return null;

      // Prefer first result inside Bangladesh geographical bounds (20.3..26.75 N, 88.0..92.75 E)
      const inBangladesh = places.find((p) => {
        if (!p.location) return false;
        const pLat = p.location.lat();
        const pLng = p.location.lng();
        return pLat >= 20.3 && pLat <= 26.75 && pLng >= 88.0 && pLng <= 92.75;
      });
      const match = inBangladesh || places[0];
      if (!match?.location) return null;
      const lat = match.location.lat();
      const lng = match.location.lng();
      if (lat < 20.3 || lat > 26.75 || lng < 88.0 || lng > 92.75) return null;

      return {
        lat,
        lng,
        formattedAddress: match.formattedAddress || match.displayName || query,
        placeId: match.id || '',
      };
    };
    return () => {
      placesSearchRef.current = null;
    };
  }, [placesLib, placesSearchRef]);

  // Automatically pan and zoom smoothly whenever a new AI pin is placed or focused
  useEffect(() => {
    if (!map || !searchedPin || pinFocusTrigger === 0) return;
    map.panTo({ lat: searchedPin.lat, lng: searchedPin.lng });
    map.setZoom(16);
    setPinInfoOpen(false);
  }, [map, searchedPin, pinFocusTrigger]);

  const panToLocation = useCallback(
    (target: google.maps.LatLngLiteral, targetZoom?: number) => {
      if (!map) return;
      map.panTo(target);
      if (targetZoom !== undefined) {
        map.setZoom(targetZoom);
      }
    },
    [map]
  );

  // Pan & select immediately when triggered externally from a worker card
  useEffect(() => {
    if (!map || !focusRequest) return;
    const target = allWorkers.find((w) => w.id === focusRequest.workerId);
    if (!target) return;
    setSelectedWorker(target);
    if (target.lat !== null && target.lng !== null) {
      map.panTo({ lat: target.lat, lng: target.lng });
      map.setZoom(16);
    }
  }, [map, focusRequest, allWorkers, setSelectedWorker]);

  const fitFleetBounds = useCallback(
    (preferFocusCluster = false) => {
      if (!map || typeof google === 'undefined') return;
      const locatedWorkers = filteredWorkers.filter((w) => w.lat !== null && w.lng !== null);
      if (locatedWorkers.length === 0) {
        map.panTo(DEFAULT_CENTER);
        map.setZoom(OVERVIEW_AUTO_ZOOM);
        return;
      }

      let targetWorkers = locatedWorkers;
      if (preferFocusCluster && statusFilter === 'all' && locatedWorkers.length > 1) {
        const lats = locatedWorkers.map((w) => w.lat!);
        const lngs = locatedWorkers.map((w) => w.lng!);
        const crossContinent =
          Math.max(...lats) - Math.min(...lats) > 10 || Math.max(...lngs) - Math.min(...lngs) > 10;
        if (crossContinent) {
          const activeLocated = locatedWorkers.filter((w) => w.isActive);
          const bdLocated = locatedWorkers.filter(
            (w) => w.lat! >= 20 && w.lat! <= 27 && w.lng! >= 87 && w.lng! <= 93
          );
          if (activeLocated.length > 0) {
            targetWorkers = activeLocated;
          } else if (bdLocated.length > 0) {
            targetWorkers = bdLocated;
          }
        }
      }

      const located = targetWorkers.map((w) => ({ lat: w.lat!, lng: w.lng! }));
      if (located.length === 1) {
        map.panTo(located[0]);
        map.setZoom(OVERVIEW_AUTO_ZOOM);
        return;
      }

      const overviewLayout = computeRadialSpiderfyLayout(
        targetWorkers,
        OVERVIEW_AUTO_ZOOM,
        'auto'
      );
      const bounds = new google.maps.LatLngBounds();
      located.forEach((p) => bounds.extend(p));
      [...overviewLayout.singles, ...overviewLayout.spiderfied].forEach((item) => {
        bounds.extend({ lat: item.displayLat, lng: item.displayLng });
      });
      if (myGps) bounds.extend(myGps);
      if (searchedPin) bounds.extend({ lat: searchedPin.lat, lng: searchedPin.lng });

      // Cap auto-fit zoom at city/neighborhood overview level so co-located pins never zoom to rooftop level
      google.maps.event.addListenerOnce(map, 'bounds_changed', () => {
        const currentZoom = map.getZoom();
        if (currentZoom !== undefined && currentZoom > OVERVIEW_AUTO_ZOOM) {
          map.setZoom(OVERVIEW_AUTO_ZOOM);
        }
      });
      map.fitBounds(bounds, { top: 96, right: 64, bottom: 132, left: 64 });
    },
    [map, filteredWorkers, statusFilter, myGps, searchedPin]
  );

  // Auto-fit once on initial worker load and whenever statusFilter changes (never overrides user's manual zoom on live GPS ticks)
  const lastAutoFitTriggerRef = useRef<string>('');
  useEffect(() => {
    if (!map) return;
    const hasWorkers = filteredWorkers.some((w) => w.lat !== null && w.lng !== null);
    const triggerKey = `${statusFilter}:${hasWorkers ? 'ready' : 'empty'}`;
    if (lastAutoFitTriggerRef.current === triggerKey) return;
    lastAutoFitTriggerRef.current = triggerKey;

    const timer = setTimeout(() => {
      fitFleetBounds(true);
    }, 80);
    return () => clearTimeout(timer);
  }, [map, statusFilter, filteredWorkers, fitFleetBounds]);

  const registerMarker = useCallback(
    (id: string, marker: google.maps.marker.AdvancedMarkerElement | null) => {
      markerLookupRef.current[id] = marker;
    },
    []
  );

  // Compute spiderfy layout with auto-expand enabled for filtered workers
  const layout = useMemo(
    () => computeRadialSpiderfyLayout(filteredWorkers, zoom, 'auto'),
    [filteredWorkers, zoom]
  );

  // Real overall team stats from Str Tech database
  const totalActiveCount = allWorkers.filter((w) => w.isActive).length;
  const totalInactiveCount = allWorkers.length - totalActiveCount;

  const firstActiveWorker = allWorkers.find((w) => w.isActive) || null;
  const firstInactiveWorker = allWorkers.find((w) => !w.isActive) || null;
  const focusWorker =
    statusFilter === 'inactive'
      ? (selectedWorker && !selectedWorker.isActive ? selectedWorker : firstInactiveWorker)
      : (firstActiveWorker || selectedWorker || allWorkers[0] || null);

  const allRenderedItems = [...layout.singles, ...layout.spiderfied];

  return (
    <div className="relative w-full h-full min-h-[560px] lg:min-h-[740px]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={DEFAULT_CENTER}
        defaultZoom={DEFAULT_ZOOM}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={true}
        zoomControl={true}
        streetViewControl={true}
        fullscreenControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onCameraChanged={(ev) => {
          setZoom(ev.detail.zoom);
        }}
        className="w-full h-full"
      >
        {/* Spiderfy radial legs connecting center hub to each worker */}
        {layout.spiderfied.map((item) => (
          <Polyline
            key={`spider-leg-${item.worker.id}`}
            path={[
              { lat: item.originLat, lng: item.originLng },
              { lat: item.displayLat, lng: item.displayLng },
            ]}
            strokeColor={item.worker.isActive ? '#0F766E' : '#E11D48'}
            strokeOpacity={0.85}
            strokeWeight={item.worker.isActive ? 2.5 : 2}
          />
        ))}

        {/* Live Route Polyline if toggled */}
        {showLiveRoute && selectedWorker && selectedWorker.lat !== null && selectedWorker.lng !== null && (
          <Polyline
            path={workerTrails[selectedWorker.id] || []}
            geodesic
            strokeColor="#2563EB"
            strokeOpacity={0.85}
            strokeWeight={3.5}
          />
        )}

        {/* Center Hub Badges (⚫ X here) */}
        {layout.hubs.map((hub) => (
          <AdvancedMarker
            key={hub.id}
            position={{ lat: hub.centerLat, lng: hub.centerLng }}
            zIndex={400}
            onClick={() => panToLocation({ lat: hub.centerLat, lng: hub.centerLng }, 16)}
          >
            <HubClusterBadge hub={hub} isInactiveOnly={statusFilter === 'inactive'} />
          </AdvancedMarker>
        ))}

        {/* Worker Pins with Custom Avatar & Name Badge */}
        {allRenderedItems.map((item) => (
          <WorkerAdvancedMarker
            key={item.worker.id}
            item={item}
            selected={selectedWorker?.id === item.worker.id}
            zIndex={selectedWorker?.id === item.worker.id ? 1000 : item.worker.isActive ? 900 : 300}
            onSelect={(worker, marker) => {
              setSelectedWorker(worker);
              if (marker) setActiveMarkerEl(marker);
            }}
            onRegisterMarker={registerMarker}
          />
        ))}

        {/* Dispatcher GPS Location */}
        {myGps && (
          <AdvancedMarker position={myGps} zIndex={1000} title="My Location">
            <Pin background="#2563EB" glyphColor="#FFFFFF" borderColor="#1D4ED8" scale={1.2} />
          </AdvancedMarker>
        )}

        {/* AI Extracted & Searched Customer Pin */}
        {searchedPin && (
          <>
            <AdvancedMarker
              position={{ lat: searchedPin.lat, lng: searchedPin.lng }}
              zIndex={1500}
              title={searchedPin.cleanAddress}
              onClick={() => {
                panToLocation({ lat: searchedPin.lat, lng: searchedPin.lng }, 17);
                setPinInfoOpen((prev) => !prev);
              }}
            >
              <SearchTargetPin pin={searchedPin} />
            </AdvancedMarker>

            {pinInfoOpen && (
              <InfoWindow
                position={{ lat: searchedPin.lat, lng: searchedPin.lng }}
                pixelOffset={[0, -52]}
                onCloseClick={() => setPinInfoOpen(false)}
              >
                <div className="p-1 max-w-[230px] text-slate-900 space-y-1">
                  <div className="text-[11px] font-bold tracking-wide text-blue-600">
                    {lang === 'bn' ? 'Joy Agent · পিন করা লোকেশন' : 'Joy Agent · Pinned Location'}
                  </div>
                  <div className="text-xs font-bold leading-snug">{searchedPin.cleanAddress}</div>
                  {searchedPin.formattedAddress && searchedPin.formattedAddress !== searchedPin.cleanAddress && (
                    <div className="text-[11px] text-slate-600">{searchedPin.formattedAddress}</div>
                  )}
                  <div className="text-[10px] font-mono text-slate-500">
                    {searchedPin.lat.toFixed(5)}, {searchedPin.lng.toFixed(5)}
                  </div>
                </div>
              </InfoWindow>
            )}
          </>
        )}
      </GoogleMap>

      {/* Top Floating Control Bar matching Screenshot 2 */}
      <div className="absolute top-4 left-4 right-4 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Title and Live / Active / Inactive Badge */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {lang === 'bn' ? 'লাইভ টিম লোকেশন' : 'Live Team Locations'}
          </span>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold flex-wrap">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{totalActiveCount} Active</span>
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="flex items-center gap-1.5 text-rose-600">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>{totalInactiveCount} Inactive</span>
            </span>
          </div>
        </div>

        {/* Controls: Filter Buttons + Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Filter Buttons */}
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                if (!selectedWorker) setSelectedWorker(firstActiveWorker || allWorkers[0] || null);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All ({allWorkers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('active');
                if (firstActiveWorker) setSelectedWorker(firstActiveWorker);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Active ({totalActiveCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('inactive');
                if (firstInactiveWorker) setSelectedWorker(firstInactiveWorker);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                statusFilter === 'inactive'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-rose-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Inactive ({totalInactiveCount})</span>
            </button>
          </div>

          {/* Focus Worker Button */}
          {focusWorker && (
            <button
              type="button"
              onClick={() => {
                if (focusWorker.lat && focusWorker.lng) {
                  panToLocation({ lat: focusWorker.lat, lng: focusWorker.lng }, 16);
                  setSelectedWorker(focusWorker);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold hover:bg-blue-100 transition-colors whitespace-nowrap shadow-xs"
            >
              <Target className="w-3.5 h-3.5 text-blue-600" />
              <span>Focus {focusWorker.name}</span>
            </button>
          )}

          {/* My Live GPS Button */}
          <button
            type="button"
            onClick={onLocateMe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 transition-colors whitespace-nowrap shadow-xs"
          >
            <Crosshair className="w-3.5 h-3.5 text-emerald-600" />
            <span>My Live GPS</span>
          </button>

          {/* Zoom to Exact Spot */}
          <button
            type="button"
            onClick={() => {
              const target = selectedWorker?.lat ? selectedWorker : focusWorker;
              if (target && target.lat && target.lng) {
                panToLocation({ lat: target.lat, lng: target.lng }, 17);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 transition-colors whitespace-nowrap shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Zoom to Exact Spot</span>
          </button>

          {/* Route Trail Toggle */}
          <button
            type="button"
            onClick={onToggleLiveRoute}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold transition-colors whitespace-nowrap shadow-xs ${
              showLiveRoute
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
            }`}
            title={lang === 'bn' ? 'সর্বশেষ গতিপথ রুট দেখান' : 'Show movement trail'}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'রুট' : 'Route'}</span>
          </button>

          {/* Fit All Pins */}
          <button
            type="button"
            onClick={() => fitFleetBounds(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 transition-colors whitespace-nowrap shadow-xs"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fit All Pins</span>
          </button>
        </div>
      </div>

      {/* Bottom Floating Inspection Card matching Screenshot 2 */}
      {selectedWorker && (
        <div className="absolute bottom-6 left-6 right-6 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-2xl flex flex-wrap items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Big Initial Avatar */}
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg border-4 shrink-0 bg-white shadow-md ${
                selectedWorker.isActive
                  ? 'border-[#0F766E] text-slate-900 ring-4 ring-emerald-400/40'
                  : 'border-[#E11D48] text-[#E11D48]'
              }`}
            >
              {selectedWorker.photoUrl ? (
                <img
                  src={selectedWorker.photoUrl}
                  alt={selectedWorker.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span>{selectedWorker.name.slice(0, 2)}</span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {selectedWorker.name}
                </span>
                <span className="text-slate-400">·</span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    selectedWorker.isActive
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                  }`}
                >
                  {selectedWorker.isActive
                    ? lang === 'bn'
                      ? '● অ্যাক্টিভ (লাইভ অবস্থান)'
                      : '● Active (Live)'
                    : lang === 'bn'
                      ? 'ইনঅ্যাক্টিভ (শেষ অবস্থান)'
                      : 'Inactive (Last Location)'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                {selectedWorker.lat !== null && selectedWorker.lng !== null
                  ? `${selectedWorker.lat.toFixed(6)}, ${selectedWorker.lng.toFixed(6)}${
                      selectedWorker.trackerUid ? ` · ${selectedWorker.trackerUid}` : ''
                    }`
                  : lang === 'bn'
                    ? 'কোনো GPS লোকেশন পাওয়া যায়নি'
                    : 'No GPS Coordinates'}
              </div>
            </div>
          </div>

          {/* Right Real Telemetry Chips */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 flex items-center gap-1.5 font-semibold shadow-xs">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>{selectedWorker.statusLabel}</span>
            </div>
            {typeof selectedWorker.acc === 'number' && (
              <div className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-medium shadow-xs">
                ±{Math.round(selectedWorker.acc)}m GPS
              </div>
            )}
            {typeof selectedWorker.bat === 'number' && (
              <div className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono font-medium shadow-xs">
                🔋 {selectedWorker.bat}%
              </div>
            )}
            {selectedWorker.networkType && (
              <div className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-mono font-semibold shadow-xs">
                {selectedWorker.networkType}
              </div>
            )}
            {selectedWorker.lat !== null && selectedWorker.lng !== null && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedWorker.lat},${selectedWorker.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold inline-flex items-center gap-1.5 shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ম্যাপে ওপেন' : 'Open Maps'}</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onAssignWorker(selectedWorker)}
              className="ml-1 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 shadow-sm"
            >
              {lang === 'bn' ? 'জব অ্যাসাইন' : 'Assign Job'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Fallback Radar Map when Maps API key fails
function SpatialRadarFallbackMap({
  lang,
  allWorkers,
  filteredWorkers,
  selectedWorker,
  setSelectedWorker,
  statusFilter,
  setStatusFilter,
  myGps,
  onLocateMe,
  onAssignWorker,
  mapsErrorReason,
  onRetryMaps,
  searchedPin,
}: {
  lang: Language;
  allWorkers: WorkerRecord[];
  filteredWorkers: WorkerRecord[];
  selectedWorker: WorkerRecord | null;
  setSelectedWorker: (w: WorkerRecord | null) => void;
  statusFilter: 'all' | 'active' | 'inactive';
  setStatusFilter: (f: 'all' | 'active' | 'inactive') => void;
  myGps: { lat: number; lng: number } | null;
  onLocateMe: () => void;
  onAssignWorker: (w: WorkerRecord, prefill?: JobAssignmentPrefill) => void;
  mapsErrorReason?: string | null;
  onRetryMaps?: () => void;
  searchedPin: PinnedSearchAddress | null;
}) {
  const located = useMemo(
    () => filteredWorkers.filter((w) => w.lat !== null && w.lng !== null),
    [filteredWorkers]
  );

  const layout = useMemo(
    () => computeRadialSpiderfyLayout(filteredWorkers, OVERVIEW_AUTO_ZOOM, 'auto'),
    [filteredWorkers]
  );

  const bounds = useMemo(() => {
    let targetLocated = located;
    if (statusFilter === 'all' && located.length > 1) {
      const rawLats = located.map((w) => w.lat!);
      const rawLngs = located.map((w) => w.lng!);
      const crossContinent =
        Math.max(...rawLats) - Math.min(...rawLats) > 10 ||
        Math.max(...rawLngs) - Math.min(...rawLngs) > 10;
      if (crossContinent) {
        const activeLocated = located.filter((w) => w.isActive);
        const bdLocated = located.filter(
          (w) => w.lat! >= 20 && w.lat! <= 27 && w.lng! >= 87 && w.lng! <= 93
        );
        if (activeLocated.length > 0) targetLocated = activeLocated;
        else if (bdLocated.length > 0) targetLocated = bdLocated;
      }
    }
    const targetIds = new Set(targetLocated.map((w) => w.id));
    const pts = [
      ...targetLocated.map((w) => ({ lat: w.lat!, lng: w.lng! })),
      ...[...layout.singles, ...layout.spiderfied]
        .filter((item) => targetIds.has(item.worker.id))
        .map((item) => ({
          lat: item.displayLat,
          lng: item.displayLng,
        })),
      ...(searchedPin ? [{ lat: searchedPin.lat, lng: searchedPin.lng }] : []),
    ];
    if (pts.length === 0) {
      return { centerLat: DEFAULT_CENTER.lat, centerLng: DEFAULT_CENTER.lng, spanDeg: 0.08 };
    }
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    return {
      centerLat: (minLat + maxLat) / 2,
      centerLng: (minLng + maxLng) / 2,
      spanDeg: Math.max(0.032, (maxLat - minLat) * 1.6, (maxLng - minLng) * 1.6),
    };
  }, [located, layout, searchedPin, statusFilter]);

  const project = useCallback(
    (lat: number, lng: number) => {
      const xPct = 50 + ((lng - bounds.centerLng) / bounds.spanDeg) * 70;
      const yPct = 50 - ((lat - bounds.centerLat) / bounds.spanDeg) * 70;
      return { xPct, yPct };
    },
    [bounds]
  );

  const totalActiveCount = allWorkers.filter((w) => w.isActive).length;
  const totalInactiveCount = allWorkers.length - totalActiveCount;
  const firstActiveWorker = allWorkers.find((w) => w.isActive) || null;
  const firstInactiveWorker = allWorkers.find((w) => !w.isActive) || null;
  const focusWorker =
    statusFilter === 'inactive'
      ? (selectedWorker && !selectedWorker.isActive ? selectedWorker : firstInactiveWorker)
      : (firstActiveWorker || selectedWorker || allWorkers[0] || null);

  return (
    <div className="relative w-full h-full min-h-[560px] lg:min-h-[740px] flex flex-col bg-slate-100 dark:bg-slate-900 overflow-hidden select-none">
      <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 z-10">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{mapsErrorReason || t(lang, 'mapsKeyNotice')}</span>
        </div>
        {onRetryMaps && (
          <button
            type="button"
            onClick={onRetryMaps}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 font-medium whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        )}
      </div>

      {/* Top Floating Control Bar matching Screenshot 2 */}
      <div className="absolute top-12 left-4 right-4 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Live Team Locations
          </span>
          <div className="flex items-center gap-2 font-mono text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{totalActiveCount} Active</span>
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="flex items-center gap-1.5 text-rose-600">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>{totalInactiveCount} Inactive</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                if (!selectedWorker) setSelectedWorker(firstActiveWorker || allWorkers[0] || null);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                statusFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All ({allWorkers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('active');
                if (firstActiveWorker) setSelectedWorker(firstActiveWorker);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Active ({totalActiveCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('inactive');
                if (firstInactiveWorker) setSelectedWorker(firstInactiveWorker);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                statusFilter === 'inactive'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-rose-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Inactive ({totalInactiveCount})</span>
            </button>
          </div>

          {focusWorker && (
            <button
              type="button"
              onClick={() => setSelectedWorker(focusWorker)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold hover:bg-blue-100 transition-colors whitespace-nowrap shadow-xs"
            >
              <Target className="w-3.5 h-3.5 text-blue-600" />
              <span>Focus {focusWorker.name}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLocateMe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-50 transition-colors whitespace-nowrap shadow-xs"
          >
            <Crosshair className="w-3.5 h-3.5 text-emerald-600" />
            <span>My Live GPS</span>
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-50">
          <defs>
            <pattern id="fleet-grid-fallback" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="0.75" className="text-slate-300 dark:text-slate-700" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#fleet-grid-fallback)" />
          {layout.spiderfied.map((item) => {
            const p1 = project(item.originLat, item.originLng);
            const p2 = project(item.displayLat, item.displayLng);
            return (
              <line
                key={`leg_${item.worker.id}`}
                x1={`${p1.xPct}%`}
                y1={`${p1.yPct}%`}
                x2={`${p2.xPct}%`}
                y2={`${p2.yPct}%`}
                stroke={item.worker.isActive ? '#0F766E' : '#E11D48'}
                strokeWidth="2"
                strokeDasharray="4 2"
              />
            );
          })}
        </svg>

        {layout.hubs.map((hub) => {
          const { xPct, yPct } = project(hub.centerLat, hub.centerLng);
          return (
            <div
              key={hub.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
            >
              <HubClusterBadge hub={hub} isInactiveOnly={statusFilter === 'inactive'} />
            </div>
          );
        })}

        {[...layout.singles, ...layout.spiderfied].map((item) => {
          const { xPct, yPct } = project(item.displayLat, item.displayLng);
          return (
            <div
              key={item.worker.id}
              onClick={() => setSelectedWorker(item.worker)}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer"
              style={{ left: `${xPct}%`, top: `${yPct}%` }}
            >
              <WorkerAvatarPin worker={item.worker} selected={selectedWorker?.id === item.worker.id} />
            </div>
          );
        })}

        {searchedPin && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 z-30"
            style={{
              left: `${project(searchedPin.lat, searchedPin.lng).xPct}%`,
              top: `${project(searchedPin.lat, searchedPin.lng).yPct}%`,
            }}
          >
            <SearchTargetPin pin={searchedPin} />
          </div>
        )}
      </div>

      {/* Bottom Floating Inspection Card */}
      {selectedWorker && (
        <div className="absolute bottom-6 left-6 right-6 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-2xl flex flex-wrap items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg border-4 shrink-0 bg-white shadow-md ${
                selectedWorker.isActive
                  ? 'border-[#0F766E] text-slate-900 ring-4 ring-emerald-400/40'
                  : 'border-[#E11D48] text-[#E11D48]'
              }`}
            >
              {selectedWorker.photoUrl ? (
                <img
                  src={selectedWorker.photoUrl}
                  alt={selectedWorker.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span>{selectedWorker.name.slice(0, 2)}</span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {selectedWorker.name}
                </span>
                <span className="text-slate-400">·</span>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    selectedWorker.isActive
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                  }`}
                >
                  {selectedWorker.isActive ? 'Active (লাইভ অবস্থান)' : 'Inactive (সর্বশেষ রেকর্ডকৃত অবস্থান)'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                {selectedWorker.lat !== null && selectedWorker.lng !== null
                  ? `${selectedWorker.lat.toFixed(6)}, ${selectedWorker.lng.toFixed(6)}${
                      selectedWorker.trackerUid ? ` · ${selectedWorker.trackerUid}` : ''
                    }`
                  : lang === 'bn'
                    ? 'কোনো GPS লোকেশন পাওয়া যায়নি'
                    : 'No GPS Coordinates'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onAssignWorker(selectedWorker)}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 shadow-sm"
            >
              Assign Job
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Master FleetMapView Component matching Screenshot 2
export function FleetMapView({
  lang,
  workers,
  onAssignWorker,
  onInspectWorker,
  statusFilter: externalStatusFilter,
  onStatusFilterChange,
  focusRequest,
}: FleetMapViewProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const [mapsAuthFailed, setMapsAuthFailed] = useState(() => Boolean(window.__gmpMapErrorCode));
  const [mapsErrorCode, setMapsErrorCode] = useState<string | null>(
    () => window.__gmpMapErrorCode || null
  );

  const [internalStatusFilter, setInternalStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const statusFilter = externalStatusFilter !== undefined ? externalStatusFilter : internalStatusFilter;
  const setStatusFilter = (tab: 'all' | 'active' | 'inactive') => {
    setInternalStatusFilter(tab);
    onStatusFilterChange?.(tab);
  };

  // Default selected worker to first live/active worker or first worker in list
  const [selectedWorker, setSelectedWorker] = useState<WorkerRecord | null>(() => {
    return workers.find((w) => w.isLiveNow) || workers.find((w) => w.isActive) || workers[0] || null;
  });

  // Sync selectedWorker with fresh real-time GPS updates
  useEffect(() => {
    if (workers.length === 0) {
      if (selectedWorker !== null) setSelectedWorker(null);
      return;
    }
    if (!selectedWorker) {
      setSelectedWorker(workers.find((w) => w.isLiveNow) || workers.find((w) => w.isActive) || workers[0]);
      return;
    }
    const fresh = workers.find((w) => w.id === selectedWorker.id);
    if (fresh && fresh !== selectedWorker) {
      setSelectedWorker(fresh);
    }
  }, [workers, selectedWorker]);

  const [myGps, setMyGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showLiveRoute, setShowLiveRoute] = useState(false);
  const [workerTrails, setWorkerTrails] = useState<Record<string, google.maps.LatLngLiteral[]>>({});

  useEffect(() => {
    setWorkerTrails((prev) => {
      let changed = false;
      const next: Record<string, google.maps.LatLngLiteral[]> = { ...prev };
      for (const w of workers) {
        if (w.lat === null || w.lng === null) continue;
        const existing = next[w.id] || [];
        const last = existing[existing.length - 1];
        if (
          !last ||
          Math.abs(last.lat - w.lat) > 0.00005 ||
          Math.abs(last.lng - w.lng) > 0.00005
        ) {
          next[w.id] = [...existing.slice(-24), { lat: w.lat, lng: w.lng }];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [workers]);

  // Fetch historical Str Tech ping trail on demand when Route toggle is active
  const fetchedTrailIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!showLiveRoute || !selectedWorker) return;
    const workerId = selectedWorker.id;
    if (fetchedTrailIdsRef.current.has(workerId)) return;
    fetchedTrailIdsRef.current.add(workerId);

    let cancelled = false;
    void fetchStrTechLocationTrail(workerId, 30).then((pts) => {
      if (cancelled || pts.length === 0) return;
      const trailPts = pts.map((p) => ({ lat: p.lat, lng: p.lng }));
      if (selectedWorker.lat !== null && selectedWorker.lng !== null) {
        const last = trailPts[trailPts.length - 1];
        if (
          !last ||
          Math.abs(last.lat - selectedWorker.lat) > 0.00003 ||
          Math.abs(last.lng - selectedWorker.lng) > 0.00003
        ) {
          trailPts.push({ lat: selectedWorker.lat, lng: selectedWorker.lng });
        }
      }
      setWorkerTrails((prev) => ({
        ...prev,
        [workerId]: trailPts,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [showLiveRoute, selectedWorker]);

  useEffect(() => {
    const onMapErr = (ev: Event) => {
      const code = (ev as CustomEvent<string>).detail || window.__gmpMapErrorCode || 'AUTH_FAILURE';
      setMapsAuthFailed(true);
      setMapsErrorCode(code);
    };
    window.addEventListener('gmp-map-error', onMapErr);
    if (window.__gmpMapErrorCode) {
      setMapsAuthFailed(true);
      setMapsErrorCode(window.__gmpMapErrorCode);
    }
    return () => window.removeEventListener('gmp-map-error', onMapErr);
  }, []);

  const mapsErrorReason = useMemo(() => {
    if (!mapsErrorCode) return null;
    return lang === 'bn'
      ? 'জয় এজেন্ট ম্যাপ API কী অনুমোদিত নয় অথবা সার্ভিস সক্রিয় নেই। লাইভ কোঅর্ডিনেট রাডার ম্যাপ সচল রয়েছে।'
      : 'Joy Agent Map API key authentication or service check failed. Live coordinate radar map remains active.';
  }, [mapsErrorCode, lang]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (statusFilter === 'active' && !w.isActive) return false;
      if (statusFilter === 'inactive' && w.isActive) return false;
      return true;
    });
  }, [workers, statusFilter]);

  const handleLocateMe = useCallback(() => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        setGpsError(err.message || 'Unable to access live GPS.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const useGoogleMaps = Boolean(apiKey) && !mapsAuthFailed;

  // AI Address Extractor & Map Locator State (Right Sidebar Panel)
  const [aiInputText, setAiInputText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [searchedPin, setSearchedPin] = useState<PinnedSearchAddress | null>(null);
  const [pinFocusTrigger, setPinFocusTrigger] = useState(0);
  const [recentPins, setRecentPins] = useState<PinnedSearchAddress[]>([]);
  const [copiedMode, setCopiedMode] = useState<'full' | 'link' | null>(null);
  const placesSearchRef = useRef<
    ((
      query: string,
      options?: { isDhakaRegion?: boolean }
    ) => Promise<{
      lat: number;
      lng: number;
      formattedAddress: string;
      placeId?: string;
    } | null>) | null
  >(null);

  const nearestWorkerInfo = useMemo(() => {
    if (!searchedPin) return null;
    const candidates = workers.filter((w) => w.lat !== null && w.lng !== null);
    if (candidates.length === 0) return null;

    let best: WorkerRecord | null = null;
    let bestDist = Infinity;
    for (const w of candidates) {
      const dist = haversineKm(searchedPin.lat, searchedPin.lng, w.lat!, w.lng!);
      if (dist < bestDist) {
        bestDist = dist;
        best = w;
      }
    }
    return best ? { worker: best, distanceKm: bestDist } : null;
  }, [searchedPin, workers]);

  const handleAiLocateAddress = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const raw = aiInputText.trim();
      if (!raw || aiLoading) return;

      setAiLoading(true);
      setAiError(null);
      setCopiedMode(null);

      try {
        const result = await extractAndLocateAddress(raw, placesSearchRef.current);

        const newPin: PinnedSearchAddress = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          rawText: raw,
          cleanAddress: result.cleanAddress,
          fullAddress: result.fullAddress,
          formattedAddress: result.formattedAddress,
          areaOrCity: result.areaOrCity,
          removedDetailsSummary: result.removedDetailsSummary,
          detectedCustomerName: result.detectedCustomerName,
          detectedCustomerPhone: result.detectedCustomerPhone,
          lat: result.lat,
          lng: result.lng,
          placeId: result.placeId,
          googleMapUrl: result.googleMapUrl,
          source: result.source,
          elapsedMs: result.elapsedMs,
        };

        setSearchedPin(newPin);
        setPinFocusTrigger((c) => c + 1);
        setRecentPins((prev) => {
          const filtered = prev.filter(
            (p) => p.cleanAddress.toLowerCase() !== newPin.cleanAddress.toLowerCase()
          );
          return [newPin, ...filtered].slice(0, 5);
        });
      } catch (err: unknown) {
        setAiError(err instanceof Error ? err.message : 'ঠিকানা খুঁজতে সমস্যা হয়েছে।');
      } finally {
        setAiLoading(false);
      }
    },
    [aiInputText, aiLoading]
  );

  const handleClearPin = () => {
    setSearchedPin(null);
    setAiError(null);
    setCopiedMode(null);
  };

  const handleCopyFullPinDetails = async () => {
    if (!searchedPin) return;
    const text = buildWorkerShareMessage({
      customerName: searchedPin.detectedCustomerName,
      customerPhone: searchedPin.detectedCustomerPhone,
      fullAddress: searchedPin.fullAddress,
      cleanAddress: searchedPin.cleanAddress,
      rawDetails: searchedPin.rawText,
      googleMapUrl: searchedPin.googleMapUrl,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMode('full');
      setTimeout(() => setCopiedMode((prev) => (prev === 'full' ? null : prev)), 2200);
    }
  };

  const handleCopyMapLinkOnly = async () => {
    if (!searchedPin) return;
    const ok = await copyTextToClipboard(searchedPin.googleMapUrl);
    if (ok) {
      setCopiedMode('link');
      setTimeout(() => setCopiedMode((prev) => (prev === 'link' ? null : prev)), 2200);
    }
  };

  const handleAssignFromPin = () => {
    if (!searchedPin) return;
    const target = selectedWorker || nearestWorkerInfo?.worker || workers[0];
    if (!target) return;
    onAssignWorker(target, {
      customerName: searchedPin.detectedCustomerName || '',
      customerPhone: searchedPin.detectedCustomerPhone || '',
      address: searchedPin.fullAddress || searchedPin.cleanAddress,
      googleMapUrl: searchedPin.googleMapUrl,
      geo: { lat: searchedPin.lat, lng: searchedPin.lng },
    });
  };

  const sampleText =
    lang === 'bn'
      ? 'নাম: মোঃ রাশেদ, ফোন: 01712345678, ফ্ল্যাট ৩এ, বাসা ১২, রোড ৫, সেক্টর ৭, উত্তরা, ঢাকা। এসি ঠান্ডা হচ্ছে না।'
      : 'Name: Md. Rashed, Phone: 01712345678, Flat 3A, House 12, Road 5, Sector 7, Uttara, Dhaka. AC service needed.';

  return (
    <div className="flex flex-col lg:flex-row gap-4 w-full items-stretch">
      {/* Left: Existing Google Map Canvas (Preserved completely, ~68% width on desktop) */}
      <div className="relative flex-1 min-w-0 h-[560px] lg:h-[740px] rounded-3xl overflow-hidden shadow-2xl border border-slate-200/80 dark:border-slate-800">
        {gpsError && (
          <div className="absolute top-20 left-6 z-30 px-4 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200 shadow-md">
            {gpsError}
          </div>
        )}

        {useGoogleMaps ? (
          <APIProvider
            apiKey={apiKey}
            libraries={['marker', 'geometry', 'places']}
            language={lang === 'bn' ? 'bn' : 'en'}
            region="BD"
          >
            <GoogleMapInner
              lang={lang}
              allWorkers={workers}
              filteredWorkers={filteredWorkers}
              selectedWorker={selectedWorker}
              setSelectedWorker={setSelectedWorker}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              myGps={myGps}
              onLocateMe={handleLocateMe}
              onAssignWorker={onAssignWorker}
              onAuthFailure={() => setMapsAuthFailed(true)}
              showLiveRoute={showLiveRoute}
              onToggleLiveRoute={() => setShowLiveRoute((v) => !v)}
              workerTrails={workerTrails}
              searchedPin={searchedPin}
              pinFocusTrigger={pinFocusTrigger}
              focusRequest={focusRequest}
              placesSearchRef={placesSearchRef}
            />
          </APIProvider>
        ) : (
          <SpatialRadarFallbackMap
            lang={lang}
            allWorkers={workers}
            filteredWorkers={filteredWorkers}
            selectedWorker={selectedWorker}
            setSelectedWorker={setSelectedWorker}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            myGps={myGps}
            onLocateMe={handleLocateMe}
            onAssignWorker={onAssignWorker}
            mapsErrorReason={mapsErrorReason}
            searchedPin={searchedPin}
            onRetryMaps={
              apiKey
                ? () => {
                    window.__gmpMapErrorCode = undefined;
                    setMapsErrorCode(null);
                    setMapsAuthFailed(false);
                  }
                : undefined
            }
          />
        )}
      </div>

      {/* Right: AI Address Extractor & Map Pinning Sidebar Panel */}
      <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 lg:h-[740px] rounded-3xl bg-white dark:bg-[#17191d] border border-slate-200/90 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Sidebar Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <LocateFixed className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                <span className="text-blue-600 dark:text-blue-400 font-extrabold">Joy Agent</span>
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  {lang === 'bn' ? ' · লোকেশন পিন' : ' · Pin Locator'}
                </span>
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {lang === 'bn'
                ? 'নাম ও ফোন বাদ দিয়ে শুধু ঠিকানা ম্যাপে পিন করুন'
                : 'Strips names & phones to pin exact address'}
            </p>
          </div>

          {(aiInputText || searchedPin) && (
            <button
              type="button"
              onClick={() => {
                setAiInputText('');
                handleClearPin();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={lang === 'bn' ? 'রিসেট করুন' : 'Clear all'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Panel Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Prompt / Address Input Box matching reference sidebar */}
          <form onSubmit={handleAiLocateAddress} className="space-y-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-[#202329] border border-slate-200 dark:border-slate-700/80 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all overflow-hidden flex flex-col">
              <textarea
                rows={5}
                value={aiInputText}
                onChange={(e) => setAiInputText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleAiLocateAddress();
                  }
                }}
                placeholder={
                  lang === 'bn'
                    ? 'বাংলাদেশের যেকোনো জেলার ঠিকানা, টিকেট বা Google Maps লিংক পেস্ট করুন...\nযেমন: আম্বরখানা, সিলেট / রোড ৫, সেক্টর ৭, উত্তরা / বগুড়া সদর'
                    : 'Paste any Bangladesh address, customer ticket, GPS coords, or Google Maps link...'
                }
                className="w-full px-4 pt-3.5 pb-2.5 bg-transparent text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none"
              />

              {/* Dedicated Non-Overlapping Footer Strip */}
              <div className="px-3 py-2 border-t border-slate-200/70 dark:border-slate-700/60 bg-slate-100/60 dark:bg-[#1a1d23] flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAiInputText(sampleText)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#2a2e36] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors shadow-2xs"
                >
                  <MapPin className="w-3 h-3" />
                  <span>{lang === 'bn' ? 'নমুনা টিকেট' : 'Sample Ticket'}</span>
                </button>
                <span className="text-[10px] text-slate-400 font-mono">
                  Ctrl+Enter
                </span>
              </div>
            </div>

            {/* Smart Filter Mode Card */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#202329] border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  <span className="text-blue-600 dark:text-blue-400 font-bold">Joy Agent</span>
                  {lang === 'bn' ? ' · সারা বাংলাদেশ (৬৪ জেলা)' : ' · All-Bangladesh Mode'}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  No House/Flat
                </span>
              </div>
              <div className="flex items-center justify-between text-xs px-2.5 py-2 rounded-xl bg-white dark:bg-[#282c34] border border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {lang === 'bn'
                      ? 'ঢাকা · উত্তরা · গাজীপুর — হাউস/ফ্ল্যাট বাদ দিয়ে নির্ভুল পিন'
                      : 'Dhaka · Uttara · Gazipur — Precise Pin (No House/Flat)'}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Vibrant Blue Animated CTA Button matching reference Generate ✨ button */}
            <button
              type="submit"
              disabled={aiLoading || !aiInputText.trim()}
              className={`group relative w-full py-3 px-4 rounded-xl font-bold text-xs text-white shadow-lg transition-all duration-300 flex items-center justify-center gap-2 overflow-hidden ${
                aiLoading || !aiInputText.trim()
                  ? 'bg-blue-600/50 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#3B82F6] hover:from-[#1D4ED8] hover:to-[#2563EB] shadow-blue-600/30 hover:shadow-blue-600/45 active:scale-[0.99]'
              }`}
            >
              {/* Subtle animated sheen on hover */}
              {!aiLoading && aiInputText.trim() && (
                <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              )}

              {aiLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {lang === 'bn'
                      ? 'Joy Agent ঠিকানা খুঁজছে ও পিন করছে...'
                      : 'Joy Agent locating & pinning...'}
                  </span>
                </>
              ) : (
                <>
                  <span>{lang === 'bn' ? 'Joy Agent দিয়ে খুঁজুন ও পিন করুন' : 'Locate & Pin with Joy Agent'}</span>
                  <LocateFixed className="w-4 h-4 transition-transform group-hover:scale-110" />
                </>
              )}
            </button>
          </form>

          {/* Secondary Action Pair matching Open Editor / Download layout in reference */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!searchedPin}
              onClick={() => setPinFocusTrigger((c) => c + 1)}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-[#23272f] hover:bg-slate-200 dark:hover:bg-[#2d323c] disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 text-blue-500" />
              <span>{lang === 'bn' ? 'পিনে ফোকাস' : 'Focus Pin'}</span>
            </button>

            <button
              type="button"
              disabled={!searchedPin || workers.length === 0}
              onClick={handleAssignFromPin}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-[#23272f] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200/80 dark:border-slate-700/70 hover:border-emerald-400/60 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Briefcase className="w-3.5 h-3.5 text-emerald-500" />
              <span>{lang === 'bn' ? 'জব অ্যাসাইন' : 'Assign Job'}</span>
            </button>
          </div>

          {/* Error Feedback */}
          {aiError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5 overflow-hidden animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                {aiError}
              </div>
            </div>
          )}

          {/* Active Pinned Spot Result Card */}
          {searchedPin && (
            <div className="rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/50 dark:from-[#20242c] dark:to-[#1a2234] border border-blue-200/80 dark:border-blue-800/60 p-4 space-y-3 animate-fade-in shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
                  </span>
                  <span className="text-[11px] font-bold tracking-wide text-blue-600 dark:text-blue-400 truncate">
                    {lang === 'bn' ? 'Joy Agent শনাক্তকৃত ঠিকানা পিন' : 'Joy Agent Pinned Address'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearPin}
                  className="text-slate-400 hover:text-rose-500 p-1 rounded-md transition-colors"
                  title={lang === 'bn' ? 'পিন সরান' : 'Remove pin'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {searchedPin.cleanAddress}
                </div>
                {searchedPin.fullAddress &&
                  searchedPin.fullAddress.toLowerCase() !== searchedPin.cleanAddress.toLowerCase() && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                      <span className="font-semibold">
                        {lang === 'bn' ? 'মূল ঠিকানা: ' : 'Full Address: '}
                      </span>
                      {searchedPin.fullAddress}
                    </div>
                  )}
                {searchedPin.formattedAddress &&
                  searchedPin.formattedAddress !== searchedPin.cleanAddress && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Maps: {searchedPin.formattedAddress}
                    </div>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                  ✓ {searchedPin.removedDetailsSummary}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  {searchedPin.lat.toFixed(5)}, {searchedPin.lng.toFixed(5)}
                </span>
                {typeof searchedPin.elapsedMs === 'number' && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-300 font-mono tabular-nums font-semibold">
                    {(searchedPin.elapsedMs / 1000).toFixed(2)}s
                  </span>
                )}
              </div>

              {/* Clickable Google Maps Pin Link Box */}
              <div className="rounded-xl bg-white/80 dark:bg-[#15181e] border border-slate-200/80 dark:border-slate-700/70 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'সরাসরি জয় এজেন্ট ম্যাপ লিংক' : 'Direct Joy Agent Map Link'}
                  </span>
                  <a
                    href={searchedPin.googleMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <span>{lang === 'bn' ? 'ম্যাপ ওপেন করুন' : 'Open Maps'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate bg-slate-100 dark:bg-slate-800/80 px-2 py-1 rounded-lg select-all">
                  {searchedPin.googleMapUrl}
                </div>

                {/* Copy Buttons: Full Details + Map Link OR Map Link Only */}
                <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyFullPinDetails()}
                    className={`col-span-3 py-2 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                      copiedMode === 'full'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                    }`}
                  >
                    {copiedMode === 'full' ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {lang === 'bn' ? 'ডিটেইলস ও লিংক কপি' : 'Copy Details + Link'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyMapLinkOnly()}
                    className={`col-span-2 py-2 px-2 rounded-lg text-[11px] font-semibold border flex items-center justify-center gap-1 transition-all ${
                      copiedMode === 'link'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {copiedMode === 'link' ? (
                      <>
                        <Check className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'কপিড' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" />
                        <span>{lang === 'bn' ? 'ম্যাপ লিংক' : 'Map Link'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {nearestWorkerInfo && (
                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/70 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                    <span>{lang === 'bn' ? 'নিকটতম ফিল্ড কর্মী' : 'Nearest Field Worker'}</span>
                    <span className="font-mono">{nearestWorkerInfo.distanceKm.toFixed(1)} km away</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-white dark:bg-[#161920] border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {nearestWorkerInfo.worker.photoUrl ? (
                        <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 ring-2 ring-emerald-500/30">
                          <img
                            src={nearestWorkerInfo.worker.photoUrl}
                            alt={nearestWorkerInfo.worker.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {nearestWorkerInfo.worker.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                          <span>{nearestWorkerInfo.worker.name}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold capitalize">
                            {nearestWorkerInfo.worker.role === 'helper'
                              ? lang === 'bn'
                                ? 'সহকারী (হেল্পার)'
                                : 'Helper'
                              : lang === 'bn'
                                ? 'টেকনিশিয়ান'
                                : 'Technician'}
                          </span>
                          {nearestWorkerInfo.worker.phone && (
                            <span className="font-mono text-slate-400 truncate">
                              · {nearestWorkerInfo.worker.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onAssignWorker(nearestWorkerInfo.worker, {
                          customerName: searchedPin.detectedCustomerName || '',
                          customerPhone: searchedPin.detectedCustomerPhone || '',
                          address: searchedPin.fullAddress || searchedPin.cleanAddress,
                          googleMapUrl: searchedPin.googleMapUrl,
                          geo: { lat: searchedPin.lat, lng: searchedPin.lng },
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0 transition-colors shadow-sm whitespace-nowrap"
                    >
                      {lang === 'bn' ? 'অ্যাসাইন করুন' : 'Assign Job'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recent AI Pins History */}
          {recentPins.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <History className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সাম্প্রতিক সার্চ করা লোকেশন' : 'Recent Pinned Locations'}</span>
              </div>
              <div className="space-y-1.5">
                {recentPins.map((pin) => {
                  const isCurrent = searchedPin?.id === pin.id;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => {
                        setSearchedPin(pin);
                        setPinFocusTrigger((c) => c + 1);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${
                        isCurrent
                          ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700 text-blue-900 dark:text-blue-200'
                          : 'bg-slate-50 dark:bg-[#202329] border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isCurrent ? 'text-rose-500' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate font-medium">{pin.cleanAddress}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {pin.areaOrCity || 'Pin'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
