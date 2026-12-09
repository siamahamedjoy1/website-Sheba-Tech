export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to execCommand below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildWorkerShareMessage(params: {
  jobId?: string | null;
  customerName?: string;
  customerPhone?: string;
  fullAddress?: string;
  cleanAddress?: string;
  serviceType?: string;
  scheduledDate?: string;
  note?: string;
  rawDetails?: string;
  googleMapUrl?: string;
}): string {
  const lines: string[] = [];

  if (params.jobId !== undefined) {
    lines.push(`🆔 জব আইডি: ${params.jobId?.trim() || 'জব আইডি নাই'}`);
  }
  if (params.customerName?.trim()) {
    lines.push(`👤 গ্রাহকের নাম: ${params.customerName.trim()}`);
  }
  if (params.customerPhone?.trim()) {
    lines.push(`📞 ফোন নম্বর: ${params.customerPhone.trim()}`);
  }
  if (params.serviceType?.trim()) {
    lines.push(`🛠️ সেবার ধরন: ${params.serviceType.toUpperCase()}`);
  }
  if (params.scheduledDate?.trim()) {
    lines.push(`📅 তারিখ: ${params.scheduledDate.trim()}`);
  }

  const primaryAddr = params.fullAddress?.trim() || params.cleanAddress?.trim();
  if (primaryAddr) {
    lines.push(`🏠 ঠিকানা: ${primaryAddr}`);
  }

  if (
    params.cleanAddress?.trim() &&
    params.fullAddress?.trim() &&
    params.cleanAddress.trim().toLowerCase() !== params.fullAddress.trim().toLowerCase()
  ) {
    lines.push(`📍 ম্যাপ এরিয়া/রোড: ${params.cleanAddress.trim()}`);
  }

  if (params.rawDetails?.trim() && !primaryAddr) {
    lines.push(`📝 বিস্তারিত: ${params.rawDetails.trim()}`);
  }

  if (params.note?.trim()) {
    lines.push(`📌 নোট: ${params.note.trim()}`);
  }

  if (params.googleMapUrl?.trim()) {
    lines.push(`🗺️ জয় এজেন্ট ম্যাপ লোকেশন লিংক:\n${params.googleMapUrl.trim()}`);
  }

  return lines.join('\n');
}

export interface AiGeocodedAddressResult {
  cleanAddress: string;
  fullAddress: string;
  areaOrCity: string;
  removedDetailsSummary: string;
  detectedCustomerName: string;
  detectedCustomerPhone: string;
  lat: number;
  lng: number;
  formattedAddress: string;
  placeId?: string;
  googleMapUrl: string;
  source: 'places' | 'geocode';
  elapsedMs?: number;
}

const CLIENT_LOCATE_CACHE = new Map<string, AiGeocodedAddressResult>();
const CLIENT_CACHE_STORAGE_KEY = 'shebatech_locate_cache_v2';
const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function readPersistentClientCache(normalizedKey: string): AiGeocodedAddressResult | null {
  const memHit = CLIENT_LOCATE_CACHE.get(normalizedKey);
  if (memHit) return memHit;
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CLIENT_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<
      string,
      { value: AiGeocodedAddressResult; expiresAt: number }
    >;
    const entry = store[normalizedKey];
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      delete store[normalizedKey];
      window.localStorage.setItem(CLIENT_CACHE_STORAGE_KEY, JSON.stringify(store));
      return null;
    }
    CLIENT_LOCATE_CACHE.set(normalizedKey, entry.value);
    return entry.value;
  } catch {
    return null;
  }
}

function writePersistentClientCache(normalizedKey: string, value: AiGeocodedAddressResult): void {
  if (CLIENT_LOCATE_CACHE.size >= 150) {
    const firstKey = CLIENT_LOCATE_CACHE.keys().next().value;
    if (firstKey) CLIENT_LOCATE_CACHE.delete(firstKey);
  }
  CLIENT_LOCATE_CACHE.set(normalizedKey, value);

  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(CLIENT_CACHE_STORAGE_KEY);
    const store = raw
      ? (JSON.parse(raw) as Record<string, { value: AiGeocodedAddressResult; expiresAt: number }>)
      : {};
    const keys = Object.keys(store);
    if (keys.length >= 150) {
      delete store[keys[0]];
    }
    store[normalizedKey] = {
      value,
      expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
    };
    window.localStorage.setItem(CLIENT_CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

async function defaultBrowserPlacesSearch(
  query: string,
  options?: { isDhakaRegion?: boolean }
): Promise<{
  lat: number;
  lng: number;
  formattedAddress: string;
  placeId?: string;
} | null> {
  if (typeof google === 'undefined' || !google.maps?.importLibrary) {
    return null;
  }
  const placesLib = (await google.maps.importLibrary('places')) as google.maps.PlacesLibrary;
  if (!placesLib?.Place) return null;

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
  if (lat < 20.3 || lat > 26.75 || lng < 88.0 || lng > 92.75) {
    return null;
  }
  return {
    lat,
    lng,
    formattedAddress: match.formattedAddress || match.displayName || query,
    placeId: match.id || '',
  };
}

export async function extractAndLocateAddress(
  rawText: string,
  placesSearchFn?: ((
    query: string,
    options?: { isDhakaRegion?: boolean }
  ) => Promise<{
    lat: number;
    lng: number;
    formattedAddress: string;
    placeId?: string;
  } | null>) | null
): Promise<AiGeocodedAddressResult> {
  const startedAt = performance.now();
  const normalizedKey = rawText.trim().toLowerCase();
  const cached = readPersistentClientCache(normalizedKey);
  if (cached) {
    return { ...cached, elapsedMs: Math.max(5, Math.round(performance.now() - startedAt)) };
  }

  // Primary: Single fast server round-trip (Direct coords/Maps links + Gemini/Deterministic + Places & OSM/BD fallback)
  const res = await fetch('/api/ai/locate-address', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rawText }),
  });

  const data = (await res.json()) as {
    cleanAddress?: string;
    searchVariants?: string[];
    fallbackAddress?: string;
    fullAddress?: string;
    areaOrCity?: string;
    removedDetailsSummary?: string;
    detectedCustomerName?: string;
    detectedCustomerPhone?: string;
    isDhakaRegion?: boolean;
    lat?: number;
    lng?: number;
    formattedAddress?: string;
    placeId?: string;
    source?: 'places' | 'geocode';
    needsClientGeocode?: boolean;
    fallbackLat?: number;
    fallbackLng?: number;
    fallbackFormattedAddress?: string;
    fallbackPlaceId?: string;
    fallbackSource?: 'places' | 'geocode';
    error?: string;
  };

  if (!res.ok || !data.cleanAddress) {
    throw new Error(data.error || 'Joy Agent ঠিকানাটি আলাদা করতে পারেনি।');
  }

  const cleanAddress = data.cleanAddress;
  const isDhakaRegion = Boolean(data.isDhakaRegion);
  let lat = data.lat;
  let lng = data.lng;
  let formattedAddress = data.formattedAddress || cleanAddress;
  let placeId = data.placeId;
  let source: 'places' | 'geocode' = data.source || 'geocode';

  const activePlacesSearch = placesSearchFn || defaultBrowserPlacesSearch;

  // Client Places SDK lookup when server deferred or needs sharper rooftop/POI lookup
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    const rawCandidates: Array<string | undefined> = [
      cleanAddress,
      ...(Array.isArray(data.searchVariants) ? data.searchVariants : []),
      data.fallbackAddress,
    ];
    if (data.areaOrCity?.trim()) {
      const area = data.areaOrCity.trim();
      rawCandidates.push(
        /bangladesh/i.test(area)
          ? area
          : isDhakaRegion && !/\bdhaka|gazipur|narayanganj\b/i.test(area)
            ? `${area}, Dhaka, Bangladesh`
            : `${area}, Bangladesh`
      );
    }

    const seen = new Set<string>();
    const queries: string[] = [];
    for (const candidate of rawCandidates) {
      const trimmed = candidate?.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      queries.push(trimmed);
    }

    for (const q of queries.slice(0, 4)) {
      try {
        const placeMatch = await activePlacesSearch(q, { isDhakaRegion });
        if (placeMatch) {
          lat = placeMatch.lat;
          lng = placeMatch.lng;
          formattedAddress = placeMatch.formattedAddress;
          placeId = placeMatch.placeId;
          source = 'places';
          break;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/429|403|401|quota|denied|restricted|permission/i.test(msg)) {
          console.warn('Places lookup aborted due to API auth/quota; using fallback:', msg);
          break;
        }
        console.warn('Places lookup failed for query:', q, err);
      }
    }
  }

  // Seamless fallback to server-resolved nationwide Bangladesh coordinates (OSM / Photon / 64-District Gazetteer)
  if (
    (typeof lat !== 'number' || typeof lng !== 'number') &&
    typeof data.fallbackLat === 'number' &&
    typeof data.fallbackLng === 'number'
  ) {
    lat = data.fallbackLat;
    lng = data.fallbackLng;
    formattedAddress = data.fallbackFormattedAddress || cleanAddress;
    placeId = data.fallbackPlaceId || '';
    source = data.fallbackSource || 'geocode';
  }

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    throw new Error(
      `জয় এজেন্ট "${cleanAddress}" ঠিকানার অবস্থান পাওয়া যায়নি। দয়া করে নিকটস্থ জেলা, উপজেলা বা এলাকার নাম যোগ করুন।`
    );
  }

  const result: AiGeocodedAddressResult = {
    cleanAddress,
    fullAddress: (data.fullAddress || cleanAddress).trim(),
    areaOrCity: (data.areaOrCity || '').trim(),
    removedDetailsSummary: (
      data.removedDetailsSummary || 'হাউস/ফ্ল্যাট নং, নাম ও ফোন বাদ দেওয়া হয়েছে'
    ).trim(),
    detectedCustomerName: (data.detectedCustomerName || '').trim(),
    detectedCustomerPhone: (data.detectedCustomerPhone || '').trim(),
    lat,
    lng,
    formattedAddress,
    placeId,
    googleMapUrl: buildGoogleMapsPinUrl(lat, lng),
    source,
    elapsedMs: Math.round(performance.now() - startedAt),
  };

  writePersistentClientCache(normalizedKey, result);

  return result;
}
