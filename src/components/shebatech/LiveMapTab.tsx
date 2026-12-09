import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Users,
  Radio,
  Search,
  Briefcase,
  Phone,
  MapPin,
  CheckCircle2,
  ExternalLink,
  X,
  Battery,
  ArrowRight,
  UserX,
  Copy,
  Check,
  LocateFixed,
  Loader2,
  AlertCircle,
  Hash,
  RefreshCw,
  Wifi,
} from 'lucide-react';
import { FleetMapView, JobAssignmentPrefill } from '../FleetMapView';
import {
  ShebaTechLiveLocation,
  StrTechSyncStatus,
  ServiceType,
  ShebaTechUserAdmin,
} from '../../types/shebatech';
import {
  isLiveNow,
  isTrackerActive,
  formatTimeAgo,
  createJob,
  toEpochMs,
} from '../../firebase/shebatechService';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { WorkerRecord, Language } from '../../types/ops';
import { st } from '../../i18n/shebatechTranslations';
import {
  buildWorkerShareMessage,
  copyTextToClipboard,
  extractAndLocateAddress,
} from '../../utils/locationHelpers';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';
import { JobIdBadge } from './JobIdBadge';

interface LiveMapTabProps {
  lang: Language;
  liveLocs: ShebaTechLiveLocation[];
  syncStatus?: StrTechSyncStatus;
  onRefreshStrTech?: () => Promise<void>;
  currentAdmin?: ShebaTechUserAdmin | null;
  onNavigateToJobs?: (workerId: string) => void;
}

export function LiveMapTab({
  lang,
  liveLocs,
  syncStatus,
  onRefreshStrTech,
  currentAdmin,
  onNavigateToJobs,
}: LiveMapTabProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'inactive'>('all');
  const [rosterSearch, setRosterSearch] = useState('');
  const [focusRequest, setFocusRequest] = useState<{ workerId: string; nonce: number } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const mapTopRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Direct Job Assignment Modal State
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetWorker, setTargetWorker] = useState<WorkerRecord | null>(null);
  const [jobId, setJobId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [googleMapUrl, setGoogleMapUrl] = useState('');
  const [jobGeo, setJobGeo] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [serviceType, setServiceType] = useState<ServiceType>('ac');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [jobNote, setJobNote] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);
  const [isLocatingLink, setIsLocatingLink] = useState(false);
  const [modalCopied, setModalCopied] = useState(false);

  const totalWorkers = liveLocs.length;
  const activeCount = useMemo(() => {
    void nowTick;
    return liveLocs.filter(isTrackerActive).length;
  }, [liveLocs, nowTick]);
  const inactiveCount = Math.max(0, totalWorkers - activeCount);

  // Build WorkerRecord list strictly from Str Tech database (`str-tech/users` + latest `locations` ping)
  const workerRecords: WorkerRecord[] = useMemo(() => {
    void nowTick;
    return liveLocs
      .map((l) => {
        const isLive = isLiveNow(l);
        const isAct = isTrackerActive(l);
        const seenMs = toEpochMs(l.ts) || null;
        const timeAgo = formatTimeAgo(l.ts);

        const hasGps = Number.isFinite(Number(l.lat)) && Number.isFinite(Number(l.lng));
        const lat = hasGps ? Number(l.lat) : null;
        const lng = hasGps ? Number(l.lng) : null;

        return {
          id: l.userId,
          name: l.name || l.phone || l.userId,
          phone: l.phone,
          role: l.role || 'technician',
          isActive: isAct,
          isLiveNow: isLive,
          isTrackingActive: l.trackingEnabled === true,
          statusLabel: isAct ? `অ্যাক্টিভ · ${timeAgo}` : `ইনঅ্যাক্টিভ · ${timeAgo}`,
          lat,
          lng,
          lastSeenMs: seenMs,
          acc: l.acc,
          bat: l.bat,
          trackerUid: l.trackerUid,
          deviceModel: l.deviceModel,
          totalUploads: l.totalUploads,
          networkType: l.networkType,
          provider: l.provider,
          speedMps: l.speedMps,
          sourceDb: 'firestore-primary' as const,
          sourcePath: 'str-tech/users',
          raw: { ...l },
        };
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        const msA = a.lastSeenMs || 0;
        const msB = b.lastSeenMs || 0;
        if (msA !== msB) return msB - msA;
        return a.name.localeCompare(b.name);
      });
  }, [liveLocs, nowTick]);

  // Filtered workers for the bottom cards section
  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return workerRecords.filter((w) => {
      if (filterMode === 'active' && !w.isActive) return false;
      if (filterMode === 'inactive' && w.isActive) return false;
      if (
        q &&
        !w.name.toLowerCase().includes(q) &&
        !(w.phone || '').includes(q) &&
        !(w.trackerUid || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workerRecords, filterMode, rosterSearch]);

  const handleFocusOnMap = (workerId: string) => {
    setFilterMode('all');
    setFocusRequest({ workerId, nonce: Date.now() });
    mapTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenAssignModal = (worker: WorkerRecord, prefill?: JobAssignmentPrefill) => {
    setTargetWorker(worker);
    setJobId('');
    setCustomerName(prefill?.customerName || '');
    setCustomerPhone(prefill?.customerPhone || '');
    setAddress(prefill?.address || '');
    setGoogleMapUrl(prefill?.googleMapUrl || '');
    setJobGeo(prefill?.geo);
    setServiceType('ac');
    setScheduledDate(new Date().toISOString().split('T')[0]);
    setJobNote('');
    setAssignError(null);
    setAssignSuccess(null);
    setModalCopied(false);
    setAssignModalOpen(true);
  };

  const handleAutoLocateJobLink = async () => {
    const query = address.trim();
    if (!query || isLocatingLink) return;
    setIsLocatingLink(true);
    setAssignError(null);
    try {
      const result = await extractAndLocateAddress(query);
      setGoogleMapUrl(result.googleMapUrl);
      setJobGeo({ lat: result.lat, lng: result.lng });
    } catch (err: unknown) {
      setAssignError(err instanceof Error ? err.message : 'ম্যাপ লোকেশন লিংক বের করা যায়নি।');
    } finally {
      setIsLocatingLink(false);
    }
  };

  const handleCopyModalJobDetails = async () => {
    const msg = buildWorkerShareMessage({
      jobId: jobId.trim() || null,
      customerName,
      customerPhone,
      fullAddress: address,
      serviceType,
      scheduledDate,
      note: jobNote,
      googleMapUrl,
    });
    const ok = await copyTextToClipboard(msg);
    if (ok) {
      setModalCopied(true);
      setTimeout(() => setModalCopied(false), 2200);
    }
  };

  const handleAssignJobSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanJobId = jobId.trim();
    if (!cleanJobId) {
      setAssignError(
        lang === 'bn'
          ? 'জব আইডি দেওয়া বাধ্যতামূলক! জব আইডি ছাড়া ডাটা সেন্ড করা যাবে না।'
          : 'Job ID is required — cannot submit without a Job ID.'
      );
      return;
    }
    if (!targetWorker || !customerName.trim() || !address.trim()) {
      setAssignError(
        lang === 'bn'
          ? 'গ্রাহকের নাম এবং ঠিকানা অবশ্যই দিতে হবে।'
          : 'Customer name and address are required.'
      );
      return;
    }
    setIsAssigning(true);
    setAssignError(null);

    try {
      await createJob({
        jobId: cleanJobId,
        assignedTo: targetWorker.id,
        assignedToName: targetWorker.name,
        createdBy: currentAdmin?.id || currentAdmin?.userNumber || 'admin_master',
        createdByName: currentAdmin?.name || 'Master Admin',
        source: 'admin',
        status: 'assigned',
        serviceType,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        address: address.trim(),
        googleMapUrl: googleMapUrl.trim() || undefined,
        geo: jobGeo,
        scheduledDate,
        note: jobNote.trim() || undefined,
      });

      setIsAssigning(false);
      setAssignSuccess(`জব (${cleanJobId}) সফলভাবে ${targetWorker.name}-কে বরাদ্দ করা হয়েছে!`);
    } catch (err: any) {
      setIsAssigning(false);
      setAssignError('Error creating job: ' + (err?.message || 'Unknown error'));
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-6 pb-16">
      {/* 0. Str Tech Live & Active Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={`text-left p-4 rounded-2xl border transition-all bg-[var(--theme-card)] ${
            filterMode === 'all'
              ? 'border-slate-900 dark:border-slate-200 ring-1 ring-slate-900/15 shadow-sm'
              : 'border-[var(--theme-border)] hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'bn' ? 'মোট ইউজার (Str Tech)' : 'Total Users (Str Tech)'}</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {totalWorkers}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('active')}
          className={`text-left p-4 rounded-2xl border transition-all bg-[var(--theme-card)] ${
            filterMode === 'active'
              ? 'border-emerald-600 ring-2 ring-emerald-500/25 shadow-sm'
              : 'border-[var(--theme-border)] hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
            <span>{lang === 'bn' ? 'অ্যাক্টিভ / লাইভ (৫ মি.)' : 'Active / Live (5m)'}</span>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {activeCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode('inactive')}
          className={`text-left p-4 rounded-2xl border transition-all bg-[var(--theme-card)] ${
            filterMode === 'inactive'
              ? 'border-rose-600 ring-2 ring-rose-500/25 shadow-sm'
              : 'border-[var(--theme-border)] hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-rose-700 dark:text-rose-400 font-semibold">
            <span>{lang === 'bn' ? 'ইনঅ্যাক্টিভ / অফলাইন' : 'Inactive / Offline'}</span>
            <UserX className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {inactiveCount}
          </div>
        </button>
      </div>

      {/* 1. Master Map Display */}
      <motion.div
        ref={mapTopRef}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-4"
      >
        <FleetMapView
          lang={lang}
          workers={workerRecords}
          statusFilter={filterMode}
          onStatusFilterChange={(f) => setFilterMode(f)}
          focusRequest={focusRequest}
          onAssignWorker={(w, prefill) => handleOpenAssignModal(w, prefill)}
          onInspectWorker={() => {}}
        />
      </motion.div>

      {/* 2. Worker Cards Section Below Map */}
      <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Section Header & Search / Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center">
              <FloatingIsoCube3D size={36} accent="theme" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'Str Tech লাইভ ট্র্যাকার ও সর্বশেষ অবস্থান' : 'Str Tech Live Tracker & Latest Locations'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xl">
                {lang === 'bn'
                  ? 'এখানে Str Tech অ্যাপে যুক্ত সকল কর্মীর লাইভ ও অ্যাক্টিভ অবস্থা, সর্বশেষ GPS লোকেশন এবং সরাসরি ম্যাপে অবস্থান দেখা যাচ্ছে।'
                  : 'Real-time connected Str Tech app users with live vs active status and latest updated GPS coordinates.'}
              </p>
            </div>
          </div>

          {/* Quick Filter Buttons & Search */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'নাম, ফোন বা ট্র্যাকার আইডি...' : 'Name, phone or tracker ID...'}
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Filter Buttons */}
            <div className="flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  filterMode === 'all'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                সবাই ({totalWorkers})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('active')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 ${
                  filterMode === 'active'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>অ্যাক্টিভ ({activeCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('inactive')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 ${
                  filterMode === 'inactive'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>ইনঅ্যাক্টিভ ({inactiveCount})</span>
              </button>
            </div>

            {onRefreshStrTech && (
              <button
                type="button"
                disabled={syncStatus?.loading}
                onClick={() => void onRefreshStrTech()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-60 transition-colors"
                title={lang === 'bn' ? 'ডাটা রিফ্রেশ করুন' : 'Refresh data'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus?.loading ? 'animate-spin text-emerald-600' : ''}`} />
                <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            )}
          </div>
        </div>

        {syncStatus?.error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncStatus.error}</span>
            </div>
            {onRefreshStrTech && (
              <button
                type="button"
                onClick={() => void onRefreshStrTech()}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold shrink-0"
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
              </button>
            )}
          </div>
        )}

        {/* Worker Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRoster.map((worker, idx) => {
            const l = liveLocs.find((x) => x.userId === worker.id);
            const isAct = worker.isActive;
            const bat = l?.bat;
            const initial = worker.name.slice(0, 2);

            return (
              <Tilt3DCard
                key={worker.id}
                delay={Math.min(idx * 0.035, 0.35)}
                maxTilt={5}
                hoverLift={-5}
                className={`group relative bg-[var(--theme-card)] border rounded-3xl p-5 shadow-xs hover:shadow-xl transition-shadow duration-300 flex flex-col justify-between gap-4 h-full ${
                  isAct
                    ? 'border-emerald-500/50 hover:border-emerald-500 ring-1 ring-emerald-500/20'
                    : 'border-[var(--theme-border)] hover:border-rose-300'
                }`}
              >
                {/* Top Row: Avatar + Name + Status */}
                <div className="flex items-start gap-4">
                  {/* Initial Circle strictly from Str Tech */}
                  <div className="relative shrink-0">
                    <div
                      className={`w-16 h-16 rounded-full flex items-center justify-center font-extrabold text-lg border-4 shadow-md bg-white ${
                        isAct
                          ? 'border-[#0F766E] text-slate-900 ring-4 ring-emerald-400/40'
                          : 'border-[#E11D48] text-[#E11D48]'
                      }`}
                    >
                      {initial}
                    </div>
                    {/* Status Badge Pin on Avatar */}
                    {isAct ? (
                      <span className="absolute -bottom-1 -right-1 flex h-4 w-4">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-white shadow-xs" />
                      </span>
                    ) : (
                      <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white bg-rose-600" />
                    )}
                  </div>

                  {/* Name, Tracker UID & Phone */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {worker.name}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          isAct
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {isAct ? '● অ্যাক্টিভ' : 'ইনঅ্যাক্টিভ'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {l?.trackerUid && (
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {l.trackerUid}
                        </span>
                      )}
                      {typeof l?.trackingEnabled === 'boolean' && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg ${
                            l.trackingEnabled
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          <Radio className="w-2.5 h-2.5" />
                          <span>{l.trackingEnabled ? 'ট্র্যাকিং চালু' : 'ট্র্যাকিং বন্ধ'}</span>
                        </span>
                      )}
                      {l?.deviceModel && (
                        <span className="text-[11px] text-slate-500 truncate max-w-[150px]">
                          {l.deviceModel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono mt-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{worker.phone || 'No phone'}</span>
                    </div>
                  </div>
                </div>

                {/* Location Details & Telemetry */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>সর্বশেষ অবস্থান:</span>
                    </span>
                    {worker.lat !== null && worker.lng !== null ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${worker.lat},${worker.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>
                          {worker.lat.toFixed(5)}, {worker.lng.toFixed(5)}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="font-mono text-slate-400">No GPS data</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="flex flex-wrap items-center gap-2 font-mono">
                      {typeof bat === 'number' && (
                        <span className="flex items-center gap-1">
                          <Battery className="w-3.5 h-3.5 text-emerald-600" />
                          <strong>{bat}%</strong>
                        </span>
                      )}
                      {l?.networkType && (
                        <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
                          <Wifi className="w-3 h-3" />
                          <span>{l.networkType}</span>
                        </span>
                      )}
                      {typeof l?.acc === 'number' && (
                        <span>±{Math.round(l.acc)}m</span>
                      )}
                      {typeof l?.speedMps === 'number' && l.speedMps > 0.5 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          {Math.round(l.speedMps * 3.6)} km/h
                        </span>
                      )}
                      {typeof l?.totalUploads === 'number' && (
                        <span>{l.totalUploads} pings</span>
                      )}
                    </span>
                    <span>আপডেট: <strong>{formatTimeAgo(l?.ts)}</strong></span>
                  </div>
                </div>

                {/* Action Buttons: Focus on Map, Assign Job & View on Tab */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleFocusOnMap(worker.id)}
                    className="py-2.5 px-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-bold transition-colors flex items-center gap-1.5"
                    title="ম্যাপে সর্বশেষ অবস্থান দেখুন"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    <span>ম্যাপে দেখুন</span>
                  </button>

                  {/* Primary Direct Assign Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenAssignModal(worker)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>জব অ্যাসাইন</span>
                  </button>

                  {/* Open in Jobs Tab */}
                  {onNavigateToJobs && (
                    <button
                      type="button"
                      onClick={() => onNavigateToJobs(worker.id)}
                      className="py-2.5 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
                      title="জব ট্যাবে নিয়ে যান"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </Tilt3DCard>
            );
          })}
        </div>

        {filteredRoster.length === 0 && (
          <div className="py-12 text-center text-slate-400 text-xs">
            কোনো কর্মী পাওয়া যায়নি। ফিল্টার বা সার্চ পরিবর্তন করে দেখুন।
          </div>
        )}
      </div>

      {/* Direct Job Assignment Modal */}
      <AnimatePresence>
        {assignModalOpen && targetWorker && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ perspective: '1200px' }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18, rotateX: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12, rotateX: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            >
            {/* Top 3D Lucid Worker Card Header */}
            <div className="px-6 py-5 bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white flex items-center justify-between gap-4 relative overflow-hidden">
              <div className="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />
              <div className="flex items-center gap-3.5 min-w-0 relative z-10">
                {targetWorker.photoUrl ? (
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shrink-0 ring-2 ring-white/40 shadow-md">
                    <img
                      src={targetWorker.photoUrl}
                      alt={targetWorker.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-white/20 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-md">
                    {targetWorker.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold truncate">
                      {targetWorker.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-white/20 text-[11px] font-bold uppercase tracking-wide">
                      {targetWorker.role === 'helper' ? 'Helper' : 'Technician'}
                    </span>
                  </div>
                  <div className="text-xs text-white/85 font-mono mt-0.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{targetWorker.phone || 'No phone'}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors relative z-10"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Quick Worker Selector Bar (Switch target worker while keeping form data intact) */}
            <div className="px-6 py-3 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                {lang === 'bn' ? 'কর্মী পরিবর্তন করুন:' : 'Switch Worker:'}
              </span>
              <div className="w-56">
                {(() => {
                  const workerOpts: SelectOption[] = workerRecords.map((w) => ({
                    value: w.id,
                    label: w.name,
                    subLabel: w.role === 'helper' ? 'Helper' : 'Technician',
                    avatarUrl: w.photoUrl || undefined,
                  }));
                  return (
                    <AnimatedSelect
                      value={targetWorker.id}
                      onChange={(id) => {
                        const found = workerRecords.find((w) => w.id === id);
                        if (found) setTargetWorker(found);
                      }}
                      options={workerOpts}
                      placeholder="Select worker..."
                    />
                  );
                })()}
              </div>
            </div>

            {assignSuccess ? (
              <div className="p-7 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="space-y-2">
                  <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">সফল হয়েছে!</h4>
                  <p className="text-xs text-emerald-600 font-medium">{assignSuccess}</p>
                  <div className="flex justify-center pt-1">
                    <JobIdBadge jobId={jobId.trim()} lang={lang} />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyModalJobDetails()}
                    className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      modalCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/25'
                    }`}
                  >
                    {modalCopied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>কপি হয়েছে!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>ডিটেইলস ও ম্যাপ লিংক কপি করুন</span>
                      </>
                    )}
                  </button>

                  {googleMapUrl.trim() && (
                    <a
                      href={googleMapUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                      <span>ম্যাপ ওপেন করুন</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAssignModalOpen(false);
                      setAssignSuccess(null);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    বন্ধ করুন
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAssignJobSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
                {assignError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{assignError}</span>
                  </div>
                )}

                <div className="p-3 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/25 border border-indigo-200/90 dark:border-indigo-900/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>{st(lang, 'jobIdLabel')} *</span>
                    </label>
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                      {lang === 'bn' ? 'বাধ্যতামূলক' : 'Required'}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder={lang === 'bn' ? 'যেমন: ST-1001 বা যেকোনো জব আইডি লিখুন' : 'e.g. ST-1001'}
                    value={jobId}
                    onChange={(e) => {
                      setJobId(e.target.value);
                      if (assignError) setAssignError(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'জব আইডি ছাড়া কোনোভাবেই ডাটা পাঠানো যাবে না।'
                      : 'Job ID cannot be empty when assigning a job.'}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    গ্রাহকের নাম (Customer Name) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      গ্রাহকের ফোন নম্বর *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="01XXXXXXXXX"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <AnimatedSelect
                      label="সেবার ধরন (Service Type)"
                      value={serviceType}
                      onChange={(v) => setServiceType(v as ServiceType)}
                      options={[
                        { value: 'ac', label: 'AC Service', badge: 'AC' },
                        { value: 'fridge', label: 'Fridge Service', badge: 'Fridge' },
                        { value: 'other', label: 'Other Service', badge: 'Other' },
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    সার্ভিস ঠিকানা (Address) *
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder="বাড়ি নং, রোড নং, এলাকা (যেমন: বাসা #৪৫, রোড #১০, মিরপুর-১, ঢাকা)"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Dedicated Google Maps Location Link Field */}
                <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      <span>জয় এজেন্ট ম্যাপ লোকেশন লিংক (Map Link)</span>
                    </label>
                    <button
                      type="button"
                      disabled={!address.trim() || isLocatingLink}
                      onClick={() => void handleAutoLocateJobLink()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[10px] font-bold transition-colors"
                    >
                      {isLocatingLink ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>খুঁজছে...</span>
                        </>
                      ) : (
                        <>
                          <LocateFixed className="w-3 h-3" />
                          <span>Joy Agent লিংক</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      placeholder="https://www.google.com/maps/search/?api=1&query=23.7997,90.3372"
                      value={googleMapUrl}
                      onChange={(e) => setGoogleMapUrl(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-[11px]"
                    />
                    {googleMapUrl.trim() && (
                      <a
                        href={googleMapUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 shrink-0"
                        title="জয় এজেন্ট ম্যাপে দেখুন"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    হাউস/ফ্ল্যাট নং ছাড়া শুধু রোড/সেক্টর অনুযায়ী নির্ভুল পিন লিংক তৈরি হয়ে ডাটাবেজে সেভ থাকবে।
                  </p>
                </div>

                <div>
                  <AnimatedDatePicker
                    label="নির্ধারিত তারিখ (Scheduled Date)"
                    value={scheduledDate}
                    onChange={setScheduledDate}
                    placeholder="Select scheduled date..."
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    অতিরিক্ত নোট বা নির্দেশনা (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: গ্রাহক বিকেল ৫টার পর ফ্রি থাকবেন"
                    value={jobNote}
                    onChange={(e) => setJobNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyModalJobDetails()}
                    disabled={!address.trim() && !googleMapUrl.trim()}
                    className={`px-3 py-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-45 ${
                      modalCopied
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                    }`}
                  >
                    {modalCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{modalCopied ? 'কপি হয়েছে!' : 'কপি (ডিটেইলস+লিংক)'}</span>
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setAssignModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold hover:bg-slate-100"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      disabled={isAssigning}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all shadow-md shadow-emerald-600/30"
                    >
                      {isAssigning ? 'বরাদ্দ হচ্ছে...' : 'জব নিশ্চিত করুন'}
                    </button>
                  </div>
                </div>
              </form>
            )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
