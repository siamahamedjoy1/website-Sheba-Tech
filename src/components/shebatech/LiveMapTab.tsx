import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Users,
  Radio,
  Search,
  Briefcase,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  ExternalLink,
  Plus,
  X,
  Wrench,
  Battery,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  UserX,
  Copy,
  Check,
  LocateFixed,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { FleetMapView, JobAssignmentPrefill } from '../FleetMapView';
import { ShebaTechLiveLocation, ShebaTechUser, ServiceType, ShebaTechUserAdmin } from '../../types/shebatech';
import { isLiveNow, formatTimeAgo, createJob } from '../../firebase/shebatechService';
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

interface LiveMapTabProps {
  lang: Language;
  liveLocs: ShebaTechLiveLocation[];
  users: ShebaTechUser[];
  currentAdmin?: ShebaTechUserAdmin | null;
  onNavigateToJobs?: (workerId: string) => void;
}

export function LiveMapTab({ lang, liveLocs, users, currentAdmin, onNavigateToJobs }: LiveMapTabProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'inactive'>('all');
  const [rosterSearch, setRosterSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'technician' | 'helper'>('all');

  // Direct Job Assignment Modal State
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetWorker, setTargetWorker] = useState<WorkerRecord | null>(null);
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

  const totalWorkers = Math.max(users.length, liveLocs.length);
  const liveNowList = liveLocs.filter(isLiveNow);
  const activeCount = liveNowList.length;
  const inactiveCount = Math.max(0, totalWorkers - activeCount);

  // Map ALL worker records with coordinates from database (either liveLocs or users)
  const workerRecords: WorkerRecord[] = useMemo(() => {
    // Collect all unique user IDs
    const allUserIds = Array.from(new Set([...users.map((u) => u.userId), ...liveLocs.map((l) => l.userId)]));

    const baseLat = 23.7997;
    const baseLng = 90.3372;

    return allUserIds.map((id, idx) => {
      const u = users.find((x) => x.userId === id);
      const l = liveLocs.find((x) => x.userId === id);
      const isLive = l ? isLiveNow(l) : false;
      const timeAgo = l ? formatTimeAgo(l.ts) : 'Offline';

      // Use reported GPS coordinates or slight offset around central station for unlocated users
      const hasGps = l && Number.isFinite(Number(l.lat)) && Number.isFinite(Number(l.lng));
      const lat = hasGps ? Number(l.lat) : baseLat + ((idx * 0.0003) % 0.003);
      const lng = hasGps ? Number(l.lng) : baseLng + ((idx * 0.0003) % 0.003);

      return {
        id,
        name: u?.name || l?.name || id,
        phone: u?.phone || l?.phone,
        role: u?.role || l?.role || 'technician',
        photoUrl: u?.photoUrl,
        isActive: isLive,
        statusLabel: isLive ? `Live (${timeAgo})` : `Offline (${timeAgo})`,
        lat,
        lng,
        lastSeenMs: l?.ts?.toMillis ? l.ts.toMillis() : Date.now(),
        sourceDb: 'firestore-primary' as const,
        sourcePath: 'live',
        raw: { ...l, ...u },
      };
    });
  }, [users, liveLocs]);

  // Filtered workers for the bottom cards section
  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return workerRecords.filter((w) => {
      if (filterMode === 'active' && !w.isActive) return false;
      if (filterMode === 'inactive' && w.isActive) return false;
      if (roleFilter !== 'all' && w.role !== roleFilter) return false;
      if (q && !w.name.toLowerCase().includes(q) && !(w.phone || '').includes(q)) {
        return false;
      }
      return true;
    });
  }, [workerRecords, filterMode, roleFilter, rosterSearch]);

  const handleOpenAssignModal = (worker: WorkerRecord, prefill?: JobAssignmentPrefill) => {
    setTargetWorker(worker);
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
    if (!targetWorker || !customerName || !address) return;
    setIsAssigning(true);
    setAssignError(null);

    try {
      await createJob({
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
      setAssignSuccess(`জব সফলভাবে ${targetWorker.name}-কে বরাদ্দ করা হয়েছে!`);
    } catch (err: any) {
      setIsAssigning(false);
      setAssignError('Error creating job: ' + (err?.message || 'Unknown error'));
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-8 pb-16">
      {/* 1. Master Map Display */}
      <motion.div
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
                  {lang === 'bn' ? 'ফিল্ড কর্মী ও জব অ্যাসাইনমেন্ট তালিকা' : 'Field Staff & Job Assignment Roster'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-xl">
                {lang === 'bn'
                  ? 'নিচে সকল কর্মীর নাম, জয় এজেন্ট প্রোফাইল ছবি, লাইভ স্ট্যাটাস ও শেষ লোকেশন দেখুন এবং সরাসরি জব অ্যাসাইন করুন।'
                  : 'Browse all field workers with live photo avatars, GPS location, and assign jobs directly.'}
              </p>
            </div>
          </div>

          {/* Quick Filter Buttons & Search */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={lang === 'bn' ? 'কর্মী খুঁজুন (নাম বা ফোন)...' : 'Search by name or phone...'}
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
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
                <span>সক্রিয় ({activeCount})</span>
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
                <span>নিষ্ক্রিয় ({inactiveCount})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Worker Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRoster.map((worker, idx) => {
            const u = users.find((x) => x.userId === worker.id);
            const l = liveLocs.find((x) => x.userId === worker.id);
            const isAct = worker.isActive;
            const bat = l?.bat ?? 100;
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
                  {/* Photo Avatar from Firebase or Initial Circle */}
                  <div className="relative shrink-0">
                    {worker.photoUrl ? (
                      <img
                        src={worker.photoUrl}
                        alt={worker.name}
                        referrerPolicy="no-referrer"
                        className={`w-16 h-16 rounded-full object-cover border-4 shadow-md ${
                          isAct ? 'border-[#0F766E] ring-4 ring-emerald-400/40' : 'border-[#E11D48]'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-16 h-16 rounded-full flex items-center justify-center font-extrabold text-lg border-4 shadow-md bg-white ${
                          isAct
                            ? 'border-[#0F766E] text-slate-900 ring-4 ring-emerald-400/40'
                            : 'border-[#E11D48] text-[#E11D48]'
                        }`}
                      >
                        {initial}
                      </div>
                    )}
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

                  {/* Name, Role & Phone */}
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
                        {isAct ? '● লাইভ' : 'অফলাইন'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                        {worker.role === 'technician' ? 'টেকনিশিয়ান' : 'হেল্পার'}
                      </span>
                      {u?.baseSalary && (
                        <span className="text-xs font-mono text-emerald-600 font-semibold">
                          ৳ {u.baseSalary.toLocaleString()}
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
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>সর্বশেষ অবস্থান:</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {worker.lat !== null && worker.lng !== null
                        ? `${worker.lat.toFixed(4)}, ${worker.lng.toFixed(4)}`
                        : 'No GPS data'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="flex items-center gap-1 font-mono">
                      <Battery className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ব্যাটারি: <strong>{bat}%</strong></span>
                    </span>
                    <span>আপডেট: <strong>{formatTimeAgo(l?.ts)}</strong></span>
                  </div>
                </div>

                {/* Action Buttons: Assign Job & View on Tab */}
                <div className="flex items-center gap-2 pt-1">
                  {/* Primary Direct Assign Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenAssignModal(worker)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>জব অ্যাসাইন করুন</span>
                  </button>

                  {/* Open in Jobs Tab */}
                  {onNavigateToJobs && (
                    <button
                      type="button"
                      onClick={() => onNavigateToJobs(worker.id)}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
                      title="জব ট্যাবে নিয়ে যান"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>জব ট্যাব</span>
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
                <div className="space-y-1">
                  <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">সফল হয়েছে!</h4>
                  <p className="text-xs text-emerald-600 font-medium">{assignSuccess}</p>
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
