import React, { useState, useMemo, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  Clock,
  Calendar,
  Search,
  LayoutGrid,
  List,
  Download,
  CheckCircle2,
  Timer,
  Users,
  Activity,
  Phone,
  ChevronRight,
  RotateCcw,
  X,
  LogIn,
  LogOut,
  FileText,
} from 'lucide-react';
import { ShebaTechDuty, ShebaTechUser } from '../../types/shebatech';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface DutyTabProps {
  lang: 'bn' | 'en';
  duties: ShebaTechDuty[];
  users: ShebaTechUser[];
  onInspectUser?: (userId: string) => void;
}

type ViewMode = 'cards' | 'table';
type DutyStatusFilter = 'all' | 'active' | 'completed';

function AnimatedCounter({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 95, damping: 20, mass: 0.55 });
  const [display, setDisplay] = useState<number>(Math.round(value));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    const unsub = spring.on('change', (latest) => {
      setDisplay(Math.round(latest));
    });
    return () => unsub();
  }, [spring]);

  return <span className="font-mono tabular-nums">{display.toLocaleString()}</span>;
}

function toMs(ts: any): number {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    if (typeof ts?.toDate === 'function') {
      const d = ts.toDate();
      if (d instanceof Date && !isNaN(d.getTime())) return d.getTime();
    }
    if (ts instanceof Date && !isNaN(ts.getTime())) return ts.getTime();
    if (typeof ts === 'number' && !isNaN(ts)) {
      return ts < 10000000000 ? ts * 1000 : ts;
    }
    if (typeof ts?.seconds === 'number') {
      return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1000000);
    }
    if (typeof ts?._seconds === 'number') {
      return ts._seconds * 1000 + Math.floor((ts._nanoseconds || 0) / 1000000);
    }
    if (typeof ts === 'string') {
      const parsed = Date.parse(ts);
      if (!isNaN(parsed)) return parsed;
    }
  } catch {
    return 0;
  }
  return 0;
}

function formatTimeOnly(ms: number, lang: 'bn' | 'en'): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '—';
  }
}

function formatDateTimeFull(ms: number, lang: 'bn' | 'en'): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '—';
  }
}

function formatDuration(startMs: number, endMs: number, lang: 'bn' | 'en'): {
  label: string;
  minutes: number;
  progressPct: number;
} {
  if (!startMs) {
    return {
      label: lang === 'bn' ? 'তথ্য নেই' : 'N/A',
      minutes: 0,
      progressPct: 0,
    };
  }
  const effectiveEnd = endMs > startMs ? endMs : Date.now();
  const diffMs = Math.max(0, effectiveEnd - startMs);
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;

  // 9-hour standard shift progress visual bar
  const progressPct = Math.min(100, Math.max(8, Math.round((totalMins / (9 * 60)) * 100)));

  if (lang === 'bn') {
    if (hrs > 0 && mins > 0) return { label: `${hrs} ঘণ্টা ${mins} মি.`, minutes: totalMins, progressPct };
    if (hrs > 0) return { label: `${hrs} ঘণ্টা`, minutes: totalMins, progressPct };
    return { label: `${mins} মিনিট`, minutes: totalMins, progressPct };
  }
  if (hrs > 0 && mins > 0) return { label: `${hrs}h ${mins}m`, minutes: totalMins, progressPct };
  if (hrs > 0) return { label: `${hrs}h`, minutes: totalMins, progressPct };
  return { label: `${mins}m`, minutes: totalMins, progressPct };
}

interface WorkerAvatarProps {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textClass?: string;
  ringClass?: string;
}

function WorkerAvatar({
  name,
  photoUrl,
  sizeClass = 'w-12 h-12',
  textClass = 'text-sm',
  ringClass = 'ring-2 ring-[var(--theme-accent-soft)]',
}: WorkerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initials =
    (name || 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase() || 'U';

  if (photoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl overflow-hidden shrink-0 ${ringClass} bg-[var(--theme-muted)] relative`}
      >
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl shrink-0 ${ringClass} bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-extrabold ${textClass} select-none`}
    >
      {initials}
    </div>
  );
}

export function DutyTab({ lang, duties, users, onInspectUser }: DutyTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterWorker, setFilterWorker] = useState('');
  const [statusFilter, setStatusFilter] = useState<DutyStatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [selectedDuty, setSelectedDuty] = useState<ShebaTechDuty | null>(null);

  const userLookup = useMemo(() => {
    const map = new Map<string, ShebaTechUser>();
    users.forEach((u) => {
      if (u.userId) map.set(u.userId, u);
    });
    return map;
  }, [users]);

  const resolveWorker = (userId: string) => {
    const matched = userLookup.get(userId);
    const rawUser = matched as unknown as Record<string, unknown> | undefined;
    const photoUrl =
      matched?.photoUrl ||
      (typeof rawUser?.avatarUrl === 'string' ? rawUser.avatarUrl : undefined) ||
      (typeof rawUser?.photo === 'string' ? rawUser.photo : undefined);

    return {
      user: matched,
      name: matched?.name || userId || (lang === 'bn' ? 'অজানা কর্মী' : 'Unknown Worker'),
      photoUrl,
      phone: matched?.phone || '',
      role: matched?.role || 'technician',
    };
  };

  // Enrich and sort newest first
  const enrichedDuties = useMemo(() => {
    return duties
      .map((d) => {
        const startMs = toMs(d.startAt);
        const endMs = toMs(d.endAt);
        const isActive = startMs > 0 && !endMs;
        const duration = formatDuration(startMs, endMs, lang);
        const worker = resolveWorker(d.userId);
        return {
          raw: d,
          startMs,
          endMs,
          isActive,
          duration,
          worker,
        };
      })
      .sort((a, b) => {
        const keyB = b.startMs || (b.raw.date ? Date.parse(b.raw.date) : 0);
        const keyA = a.startMs || (a.raw.date ? Date.parse(a.raw.date) : 0);
        return keyB - keyA;
      });
  }, [duties, userLookup, lang]);

  // Worker select options
  const workerOptions: SelectOption[] = useMemo(() => {
    const seen = new Map<string, { name: string; photoUrl?: string; role: string }>();
    enrichedDuties.forEach((item) => {
      if (!seen.has(item.raw.userId)) {
        seen.set(item.raw.userId, {
          name: item.worker.name,
          photoUrl: item.worker.photoUrl,
          role: item.worker.role,
        });
      }
    });
    const opts: SelectOption[] = [
      {
        value: '',
        label: lang === 'bn' ? 'সব কর্মী' : 'All Workers',
      },
    ];
    seen.forEach((info, uid) => {
      opts.push({
        value: uid,
        label: info.name,
        subLabel: info.role === 'helper' ? (lang === 'bn' ? 'হেল্পার' : 'Helper') : (lang === 'bn' ? 'টেকনিশিয়ান' : 'Technician'),
        avatarUrl: info.photoUrl,
      });
    });
    return opts;
  }, [enrichedDuties, lang]);

  // Filtered duties
  const filteredDuties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedDuties.filter((item) => {
      if (filterDate && item.raw.date !== filterDate) return false;
      if (filterWorker && item.raw.userId !== filterWorker) return false;
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'completed' && item.isActive) return false;
      if (q) {
        const hay = `${item.worker.name} ${item.worker.phone} ${item.raw.userId} ${item.raw.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedDuties, filterDate, filterWorker, statusFilter, searchQuery]);

  // Counts scoped by date/worker/search
  const statusCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = enrichedDuties.filter((item) => {
      if (filterDate && item.raw.date !== filterDate) return false;
      if (filterWorker && item.raw.userId !== filterWorker) return false;
      if (q) {
        const hay = `${item.worker.name} ${item.worker.phone} ${item.raw.userId} ${item.raw.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return {
      all: base.length,
      active: base.filter((x) => x.isActive).length,
      completed: base.filter((x) => !x.isActive).length,
    };
  }, [enrichedDuties, filterDate, filterWorker, searchQuery]);

  // KPI metrics
  const metrics = useMemo(() => {
    const totalRecords = filteredDuties.length;
    const activeCount = filteredDuties.filter((x) => x.isActive).length;
    const completedCount = filteredDuties.filter((x) => !x.isActive).length;
    const totalMinutes = filteredDuties.reduce((sum, x) => sum + x.duration.minutes, 0);
    const totalHours = Math.round(totalMinutes / 60);
    const uniqueWorkers = new Set(filteredDuties.map((x) => x.raw.userId)).size;

    return {
      totalRecords,
      activeCount,
      completedCount,
      totalHours,
      uniqueWorkers,
    };
  }, [filteredDuties]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || filterDate || filterWorker || statusFilter !== 'all'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setFilterDate('');
    setFilterWorker('');
    setStatusFilter('all');
  };

  const handleExportCsv = () => {
    const headers = ['Worker Name', 'User ID', 'Phone', 'Date', 'Check-In', 'Check-Out', 'Duration', 'Status'];
    const rows = filteredDuties.map((item) => [
      item.worker.name,
      item.raw.userId,
      item.worker.phone,
      item.raw.date,
      formatTimeOnly(item.startMs, 'en'),
      item.isActive ? 'On-Duty' : formatTimeOnly(item.endMs, 'en'),
      item.duration.label,
      item.isActive ? 'On-Duty' : 'Completed',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `duty-attendance-${filterDate || 'all'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedEnriched = useMemo(() => {
    if (!selectedDuty) return null;
    const startMs = toMs(selectedDuty.startAt);
    const endMs = toMs(selectedDuty.endAt);
    const isActive = startMs > 0 && !endMs;
    const duration = formatDuration(startMs, endMs, lang);
    const worker = resolveWorker(selectedDuty.userId);
    const workerHistoryCount = enrichedDuties.filter((d) => d.raw.userId === selectedDuty.userId).length;
    return {
      raw: selectedDuty,
      startMs,
      endMs,
      isActive,
      duration,
      worker,
      workerHistoryCount,
    };
  }, [selectedDuty, enrichedDuties, lang]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8 perspective-stage">
        {/* 3D Layered Header Hero Banner */}
        <motion.div
          initial={{ opacity: 0, y: 14, rotateX: 4 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="preserve-3d relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-6 sm:p-7 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.28)]"
        >
          {/* 3D Subtle Isometric Grid Overlay */}
          <div className="absolute inset-0 opacity-20 pointer-events-none iso-grid-bg" />
          <div className="absolute -right-14 -top-14 w-56 h-56 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-16 w-48 h-48 rounded-full bg-black/20 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 text-xs font-medium text-white/80">
                <Clock className="w-4 h-4 text-white/90" />
                <span>{lang === 'bn' ? 'দৈনিক উপস্থিতি ও শিফট কমান্ড' : 'Daily Duty & Shift Tracking'}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
                {lang === 'bn' ? 'উপস্থিতি ও ডিউটি ড্যাশবোর্ড' : 'Duty & Attendance Overview'}
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
                {lang === 'bn'
                  ? 'প্রতিটি টেকনিশিয়ান ও হেল্পারের চেক-ইন, চেক-আউট, মোট কাজের সময় এবং লাইভ অন-ডিউটি অবস্থা রিয়েল-টাইমে পর্যবেক্ষণ করুন।'
                  : 'Monitor live check-ins, check-outs, active field shifts, and total logged hours across your team in real time.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div className="hidden sm:flex items-center justify-center">
                <FloatingIsoCube3D size={40} accent="violet" />
              </div>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={handleExportCsv}
                disabled={filteredDuties.length === 0}
                className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-xs font-bold text-white flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45 shadow-lg"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* 3D Tactile KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              label: lang === 'bn' ? 'মোট হাজিরা রেকর্ড' : 'Total Duty Logs',
              value: metrics.totalRecords,
              sub: lang === 'bn' ? `${metrics.uniqueWorkers} জন কর্মী` : `${metrics.uniqueWorkers} unique staff`,
              Icon: Users,
              accent: 'text-[var(--theme-accent-text)] bg-[var(--theme-accent-soft)]',
            },
            {
              label: lang === 'bn' ? 'এখন অন-ডিউটি' : 'Currently On-Duty',
              value: metrics.activeCount,
              sub: lang === 'bn' ? 'চলমান ফিল্ড শিফট' : 'Active shifts right now',
              Icon: Activity,
              accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
            },
            {
              label: lang === 'bn' ? 'সম্পন্ন শিফট' : 'Completed Shifts',
              value: metrics.completedCount,
              sub: lang === 'bn' ? 'চেক-আউট সম্পন্ন' : 'Checked-out records',
              Icon: CheckCircle2,
              accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/12',
            },
            {
              label: lang === 'bn' ? 'মোট কর্মঘণ্টা' : 'Total Hours Logged',
              value: metrics.totalHours,
              sub: lang === 'bn' ? 'ফিল্টারকৃত মোট ঘণ্টা' : 'Hours across visible logs',
              Icon: Timer,
              accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
              suffix: lang === 'bn' ? ' ঘ.' : 'h',
            },
          ].map((kpi, idx) => {
            const KIcon = kpi.Icon;
            return (
              <Tilt3DCard
                key={kpi.label}
                delay={idx * 0.05}
                maxTilt={5.5}
                hoverLift={-5}
                className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.14),0_4px_0_0_var(--theme-border)] dark:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45),0_3px_0_0_rgba(255,255,255,0.04)] flex items-start justify-between gap-3 h-full"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {kpi.label}
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight">
                    <AnimatedCounter value={kpi.value} />
                    {kpi.suffix && (
                      <span className="text-sm font-bold text-slate-500 dark:text-slate-400 ml-1">
                        {kpi.suffix}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {kpi.sub}
                  </div>
                </div>

                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-inner ${kpi.accent}`}
                >
                  <KIcon className="w-5 h-5" />
                </div>
              </Tilt3DCard>
            );
          })}
        </div>

        {/* Smart Filter & Control Toolbar */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.12)] space-y-3"
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Segmented Status Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)] overflow-x-auto">
              {(
                [
                  { id: 'all', bn: 'সবগুলো', en: 'All', count: statusCounts.all },
                  { id: 'active', bn: 'অন-ডিউটি', en: 'On-Duty', count: statusCounts.active },
                  { id: 'completed', bn: 'সম্পন্ন', en: 'Completed', count: statusCounts.completed },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="dutyStatusTabBg"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[var(--theme-card)] shadow-xs border border-[var(--theme-border)]"
                      />
                    )}
                    <span className="relative z-10">{lang === 'bn' ? tab.bn : tab.en}</span>
                    <span className="relative z-10 font-mono tabular-nums text-[11px] opacity-75">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Controls: Search + Worker Select + Date Picker + View Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live Search */}
              <div className="relative flex-1 sm:flex-initial min-w-[190px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'কর্মীর নাম বা ফোন খুঁজুন...' : 'Search worker or phone...'}
                  className="w-full pl-8 pr-7 py-2 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Worker Filter */}
              <div className="w-48">
                <AnimatedSelect
                  value={filterWorker}
                  onChange={setFilterWorker}
                  options={workerOptions}
                  searchable
                  placeholder={lang === 'bn' ? 'কর্মী ফিল্টার...' : 'Filter worker...'}
                />
              </div>

              {/* Smart Date Picker */}
              <div className="w-44">
                <AnimatedDatePicker
                  value={filterDate}
                  onChange={setFilterDate}
                  placeholder={lang === 'bn' ? 'তারিখ নির্বাচন...' : 'Pick date...'}
                />
              </div>

              {/* View Mode Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`relative p-1.5 rounded-lg transition-colors ${
                    viewMode === 'cards'
                      ? 'text-[var(--theme-accent-text)]'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  aria-label="3D Card view"
                >
                  {viewMode === 'cards' && (
                    <motion.span
                      layoutId="dutyViewToggleBg"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                    />
                  )}
                  <LayoutGrid className="w-4 h-4 relative z-10" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`relative p-1.5 rounded-lg transition-colors ${
                    viewMode === 'table'
                      ? 'text-[var(--theme-accent-text)]'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  aria-label="Table view"
                >
                  {viewMode === 'table' && (
                    <motion.span
                      layoutId="dutyViewToggleBg"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                    />
                  )}
                  <List className="w-4 h-4 relative z-10" />
                </button>
              </div>

              {hasActiveFilters && (
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
                </motion.button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Main Content Area: 3D Cards View OR Table View */}
        <AnimatePresence mode="wait">
          {filteredDuties.length === 0 ? (
            <motion.div
              key="empty-duty"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] py-16 px-6 text-center space-y-3 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.12)]"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'কোনো উপস্থিতি রেকর্ড পাওয়া যায়নি' : 'No Duty Records Found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {hasActiveFilters
                  ? lang === 'bn'
                    ? 'আপনার দেওয়া ফিল্টার অনুযায়ী কোনো উপস্থিতি তথ্য মিলেনি। ফিল্টার মুছে সব রেকর্ড দেখুন।'
                    : 'No duty logs matched your active filters. Reset filters to inspect all shifts.'
                  : lang === 'bn'
                    ? 'কর্মীরা মোবাইল অ্যাপ থেকে ডিউটি শুরু করলে এখানে রিয়েল-টাইমে চেক-ইন ও সময় দেখা যাবে।'
                    : 'Worker check-ins and shift timelines will appear here in real time.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 px-4 py-2 rounded-full bg-[var(--theme-accent)] text-white text-xs font-semibold hover:bg-[var(--theme-accent-strong)] transition-colors"
                >
                  {lang === 'bn' ? 'সব ফিল্টার মুছুন' : 'Reset Filters'}
                </button>
              )}
            </motion.div>
          ) : viewMode === 'cards' ? (
            <motion.div
              key="cards-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
            >
                {filteredDuties.map((item, idx) => {
                  const { raw, startMs, endMs, isActive, duration, worker } = item;

                  return (
                    <Tilt3DCard
                      key={raw.id || `${raw.userId}_${raw.date}_${idx}`}
                      delay={Math.min(idx * 0.035, 0.25)}
                      maxTilt={5}
                      hoverLift={-5}
                      onClick={() => setSelectedDuty(raw)}
                      className="cursor-pointer rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]/60 p-5 flex flex-col justify-between gap-4 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.14),0_4px_0_0_var(--theme-border)] dark:shadow-[0_16px_32px_-12px_rgba(0,0,0,0.5),0_3px_0_0_rgba(255,255,255,0.04)] transition-colors group h-full"
                    >
                      {/* Top: Worker Avatar, Name, Role & Status */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <motion.div
                            whileHover={{ scale: 1.07 }}
                            transition={{ type: 'spring', stiffness: 340, damping: 20 }}
                          >
                            <WorkerAvatar
                              name={worker.name}
                              photoUrl={worker.photoUrl}
                              sizeClass="w-12 h-12"
                              textClass="text-sm"
                            />
                          </motion.div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white truncate group-hover:text-[var(--theme-accent-text)] transition-colors flex items-center gap-1">
                              <span className="truncate">{worker.name}</span>
                              <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {worker.role === 'helper'
                                  ? lang === 'bn'
                                    ? 'হেল্পার'
                                    : 'Helper'
                                  : lang === 'bn'
                                    ? 'টেকনিশিয়ান'
                                    : 'Technician'}
                              </span>
                              {worker.phone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{worker.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                            isActive
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                              : 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-[var(--theme-border)]'
                          }`}
                        >
                          {isActive ? (
                            <Activity className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-[var(--theme-accent-text)]" />
                          )}
                          <span>
                            {isActive
                              ? lang === 'bn'
                                ? 'অন-ডিউটি'
                                : 'On-Duty'
                              : lang === 'bn'
                                ? 'সম্পন্ন'
                                : 'Completed'}
                          </span>
                        </span>
                      </div>

                      {/* Shift Date & Duration Summary Row */}
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-1">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                          {raw.date}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          <Timer className="w-3.5 h-3.5 text-amber-500" />
                          {duration.label}
                        </span>
                      </div>

                      {/* 3D Shift Timeline Panel (Check-in -> Progress Bar -> Check-out) */}
                      <div className="rounded-2xl bg-[var(--theme-muted)]/75 p-3.5 space-y-3 border border-[var(--theme-border)]">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <LogIn className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>{lang === 'bn' ? 'চেক-ইন' : 'Check-In'}</span>
                            </div>
                            <div className="mt-0.5 text-xs sm:text-sm font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatTimeOnly(startMs, lang)}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                              <span>{lang === 'bn' ? 'চেক-আউট' : 'Check-Out'}</span>
                              <LogOut className="w-3 h-3 text-rose-500" />
                            </div>
                            <div
                              className={`mt-0.5 text-xs sm:text-sm font-extrabold font-mono tabular-nums ${
                                isActive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {isActive
                                ? lang === 'bn'
                                  ? 'চলমান'
                                  : 'Active'
                                : formatTimeOnly(endMs, lang)}
                            </div>
                          </div>
                        </div>

                        {/* Shift Duration Progress Bar */}
                        <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${duration.progressPct}%` }}
                            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                            className={`h-full rounded-full ${
                              isActive
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                : 'bg-[linear-gradient(90deg,var(--theme-hero-from),var(--theme-accent))]'
                            }`}
                          />
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                        <span className="font-mono truncate max-w-[160px]">{raw.userId}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent-text)] group-hover:underline">
                          <FileText className="w-3.5 h-3.5" />
                          {lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}
                        </span>
                      </div>
                    </Tilt3DCard>
                  );
                })}
            </motion.div>
          ) : (
            /* High-Density Smart Table View */
            <motion.div
              key="table-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] overflow-hidden shadow-[0_12px_28px_-14px_rgba(15,23,42,0.12)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--theme-muted)] border-b border-[var(--theme-border)] text-slate-500 dark:text-slate-400 font-semibold">
                    <tr>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'কর্মী (ছবি ও নাম)' : 'Worker'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'চেক-ইন' : 'Check-In'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'চেক-আউট' : 'Check-Out'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'মোট সময়' : 'Duration'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {filteredDuties.map((item, idx) => {
                      const { raw, startMs, endMs, isActive, duration, worker } = item;
                      return (
                        <motion.tr
                          key={raw.id || `${raw.userId}_${raw.date}_${idx}`}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: Math.min(idx * 0.02, 0.2) }}
                          onClick={() => setSelectedDuty(raw)}
                          className="cursor-pointer hover:bg-[var(--theme-muted)]/60 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <WorkerAvatar
                                name={worker.name}
                                photoUrl={worker.photoUrl}
                                sizeClass="w-9 h-9"
                                textClass="text-xs"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-950 dark:text-white truncate max-w-[170px]">
                                  {worker.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                  {worker.phone || raw.userId}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {raw.date}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {formatTimeOnly(startMs, lang)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {isActive
                              ? lang === 'bn'
                                ? 'চলমান'
                                : 'Active'
                              : formatTimeOnly(endMs, lang)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {duration.label}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                isActive
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-[var(--theme-border)]'
                              }`}
                            >
                              {isActive ? (
                                <Activity className="w-3 h-3" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3 text-[var(--theme-accent-text)]" />
                              )}
                              <span>
                                {isActive
                                  ? lang === 'bn'
                                    ? 'অন-ডিউটি'
                                    : 'On-Duty'
                                  : lang === 'bn'
                                    ? 'সম্পন্ন'
                                    : 'Completed'}
                              </span>
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDuty(raw);
                              }}
                              className="px-3 py-1.5 rounded-xl border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 font-semibold transition-colors"
                            >
                              {lang === 'bn' ? 'দেখুন' : 'View'}
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3D Animated Shift Details Modal */}
        <AnimatePresence>
          {selectedEnriched && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
              onClick={() => setSelectedDuty(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 18, rotateX: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 14 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-lg w-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl overflow-hidden"
              >
                {/* Modal Top Banner */}
                <div className="bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-6 relative">
                  <button
                    type="button"
                    onClick={() => setSelectedDuty(null)}
                    className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                    aria-label="Close modal"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>

                  <div className="flex items-center gap-4">
                    <WorkerAvatar
                      name={selectedEnriched.worker.name}
                      photoUrl={selectedEnriched.worker.photoUrl}
                      sizeClass="w-16 h-16"
                      textClass="text-lg"
                      ringClass="ring-2 ring-white/40"
                    />
                    <div className="min-w-0 pr-6">
                      <div className="text-lg font-extrabold truncate">
                        {selectedEnriched.worker.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/85">
                        <span>
                          {selectedEnriched.worker.role === 'helper'
                            ? lang === 'bn'
                              ? 'হেল্পার'
                              : 'Helper'
                            : lang === 'bn'
                              ? 'টেকনিশিয়ান'
                              : 'Technician'}
                        </span>
                        {selectedEnriched.worker.phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {selectedEnriched.worker.phone}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-2 text-[11px] font-mono tabular-nums text-white/80">
                        {lang === 'bn' ? 'মোট হাজিরা রেকর্ড:' : 'Total attendance logs:'}{' '}
                        {selectedEnriched.workerHistoryCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modal Shift Details Body */}
                <div className="p-6 space-y-5">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'মোট ডিউটির সময়কাল' : 'Shift Duration'}
                      </div>
                      <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                        {selectedEnriched.duration.label}
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                        selectedEnriched.isActive
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-[var(--theme-border)]'
                      }`}
                    >
                      {selectedEnriched.isActive ? (
                        <Activity className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                      )}
                      <span>
                        {selectedEnriched.isActive
                          ? lang === 'bn'
                            ? 'অন-ডিউটি (চলমান)'
                            : 'On-Duty (Active)'
                          : lang === 'bn'
                            ? 'শিফট সম্পন্ন'
                            : 'Shift Completed'}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'চেক-ইন সময়' : 'Check-In Time'}</span>
                      </div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                        {formatDateTimeFull(selectedEnriched.startMs, lang)}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                      <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1.5">
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'চেক-আউট সময়' : 'Check-Out Time'}</span>
                      </div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                        {selectedEnriched.isActive
                          ? lang === 'bn'
                            ? 'এখনও ডিউটিতে আছেন'
                            : 'Still on duty'
                          : formatDateTimeFull(selectedEnriched.endMs, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'ডিউটির তারিখ' : 'Shift Date'}
                      </div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                        <span>{selectedEnriched.raw.date}</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? 'ইউজার আইডি' : 'Worker ID'}
                      </div>
                      <div className="font-bold font-mono text-slate-900 dark:text-white mt-0.5 truncate">
                        {selectedEnriched.raw.userId}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
                    {onInspectUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          const uid = selectedEnriched.raw.userId;
                          setSelectedDuty(null);
                          onInspectUser(uid);
                        }}
                        className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'সম্পূর্ণ প্রোফাইল (A–Z)' : 'Full Profile (A–Z)'}</span>
                      </button>
                    ) : <span />}
                    <button
                      type="button"
                      onClick={() => setSelectedDuty(null)}
                      className="px-5 py-2 rounded-xl bg-[var(--theme-muted)] hover:opacity-85 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-opacity"
                    >
                      {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
