import React, { useState, useMemo, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  Banknote,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  Wallet,
  AlertCircle,
  Check,
  X,
  Edit3,
  LayoutGrid,
  List,
  Calendar,
  TrendingUp,
  RotateCcw,
} from 'lucide-react';
import { ShebaTechSalary, ShebaTechUser } from '../../types/shebatech';
import { saveSalaryRecord, deleteSalaryDoc } from '../../firebase/shebatechService';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedMonthPicker } from '../AnimatedMonthPicker';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface SalariesTabProps {
  lang: 'bn' | 'en';
  salaries: ShebaTechSalary[];
  users: ShebaTechUser[];
}

type StatusFilter = 'all' | 'due' | 'cleared';
type ViewMode = 'cards' | 'table';

function AnimatedMoney({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 90, damping: 20, mass: 0.6 });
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

function WorkerAvatar({
  name,
  photoUrl,
  sizeClass = 'w-12 h-12',
  textClass = 'text-sm',
}: {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initials =
    (name || 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] || '')
      .join('')
      .toUpperCase() || 'U';

  if (photoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-2xl overflow-hidden shrink-0 ring-2 ring-[var(--theme-accent-soft)] bg-[var(--theme-muted)]`}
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
      className={`${sizeClass} rounded-2xl shrink-0 ring-2 ring-[var(--theme-accent-soft)] bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-extrabold ${textClass} select-none`}
    >
      {initials}
    </div>
  );
}

function resolveUserPhoto(u?: ShebaTechUser): string | undefined {
  if (!u) return undefined;
  const raw = u as unknown as Record<string, unknown>;
  return (
    u.photoUrl ||
    (typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined) ||
    (typeof raw.photo === 'string' ? raw.photo : undefined)
  );
}

export function SalariesTab({ lang, salaries, users }: SalariesTabProps) {
  const [filterMonth, setFilterMonth] = useState('');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const [modalOpen, setModalOpen] = useState(false);
  const [userId, setUserId] = useState(users[0]?.userId || '');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [base, setBase] = useState<number>(15000);
  const [paid, setPaid] = useState<number>(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const userMap = useMemo(() => {
    const map = new Map<string, ShebaTechUser>();
    users.forEach((u) => {
      if (u.userId) map.set(u.userId, u);
    });
    return map;
  }, [users]);

  const enrichedSalaries = useMemo(() => {
    return salaries
      .map((s) => {
        const worker = userMap.get(s.userId);
        const baseAmt = Number(s.base || 0);
        const paidAmt = Number(s.paid || 0);
        const dueAmt =
          typeof s.due === 'number' ? Math.max(0, s.due) : Math.max(0, baseAmt - paidAmt);
        const pct = baseAmt > 0 ? Math.min(100, Math.round((paidAmt / baseAmt) * 100)) : 0;

        return {
          ...s,
          base: baseAmt,
          paid: paidAmt,
          due: dueAmt,
          pct,
          worker,
          workerName: worker?.name || s.userId,
          workerPhone: worker?.phone || '',
          workerRole: worker?.role || 'technician',
          workerPhoto: resolveUserPhoto(worker),
        };
      })
      .sort((a, b) => (b.month || '').localeCompare(a.month || ''));
  }, [salaries, userMap]);

  const filteredSalaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedSalaries.filter((item) => {
      if (filterMonth && item.month !== filterMonth) return false;
      if (filterStatus === 'due' && item.due <= 0) return false;
      if (filterStatus === 'cleared' && item.due > 0) return false;
      if (q) {
        const hay = `${item.workerName} ${item.workerPhone} ${item.userId} ${item.month}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedSalaries, filterMonth, filterStatus, searchQuery]);

  const counts = useMemo(() => {
    const scoped = enrichedSalaries.filter((item) => {
      if (filterMonth && item.month !== filterMonth) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${item.workerName} ${item.workerPhone} ${item.userId} ${item.month}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return {
      all: scoped.length,
      due: scoped.filter((x) => x.due > 0).length,
      cleared: scoped.filter((x) => x.due === 0).length,
    };
  }, [enrichedSalaries, filterMonth, searchQuery]);

  const stats = useMemo(() => {
    const totalBase = filteredSalaries.reduce((s, x) => s + x.base, 0);
    const totalPaid = filteredSalaries.reduce((s, x) => s + x.paid, 0);
    const totalDue = filteredSalaries.reduce((s, x) => s + x.due, 0);
    const clearedCount = filteredSalaries.filter((x) => x.due === 0).length;
    const dueCount = filteredSalaries.filter((x) => x.due > 0).length;
    const paidRatio = totalBase > 0 ? Math.min(1, totalPaid / totalBase) : 0;

    return {
      totalBase,
      totalPaid,
      totalDue,
      clearedCount,
      dueCount,
      paidRatio,
      paidPercent: Math.round(paidRatio * 100),
    };
  }, [filteredSalaries]);

  const handleOpenAdd = () => {
    const firstWorker = users[0];
    setUserId(firstWorker?.userId || '');
    setMonth(filterMonth || new Date().toISOString().slice(0, 7));
    setBase(firstWorker?.baseSalary || 15000);
    setPaid(0);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: (typeof enrichedSalaries)[number]) => {
    setUserId(item.userId);
    setMonth(item.month);
    setBase(item.base);
    setPaid(item.paid);
    setModalOpen(true);
  };

  const handleSelectWorkerInModal = (uid: string) => {
    setUserId(uid);
    const existing = salaries.find((s) => s.userId === uid && s.month === month);
    if (existing) {
      setBase(Number(existing.base || 0));
      setPaid(Number(existing.paid || 0));
    } else {
      const w = userMap.get(uid);
      if (w?.baseSalary) setBase(Number(w.baseSalary));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !month) return;
    setSavingForm(true);
    try {
      const docId = `${userId}_${month}`;
      await saveSalaryRecord({
        id: docId,
        userId,
        month,
        base: Number(base),
        paid: Number(paid),
        due: Math.max(0, Number(base) - Number(paid)),
      });
      setModalOpen(false);
      setToast({
        text: lang === 'bn' ? 'বেতনের হিসাব সংরক্ষণ করা হয়েছে' : 'Salary record saved',
        tone: 'success',
      });
    } catch {
      setToast({
        text: lang === 'bn' ? 'সংরক্ষণ করতে সমস্যা হয়েছে' : 'Failed to save salary',
        tone: 'danger',
      });
    } finally {
      setSavingForm(false);
    }
  };

  const handleMarkFullPaid = async (item: (typeof enrichedSalaries)[number]) => {
    const docId = item.id || `${item.userId}_${item.month}`;
    setBusyId(docId);
    try {
      await saveSalaryRecord({
        id: docId,
        userId: item.userId,
        month: item.month,
        base: item.base,
        paid: item.base,
        due: 0,
      });
      setToast({
        text:
          lang === 'bn'
            ? `${item.workerName}-এর বেতন সম্পূর্ণ পরিশোধ হয়েছে`
            : `Marked ${item.workerName} fully paid`,
        tone: 'success',
      });
    } catch {
      setToast({
        text: lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে' : 'Failed to update payment',
        tone: 'danger',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirmed = async (id?: string) => {
    if (!id) return;
    setBusyId(id);
    try {
      await deleteSalaryDoc(id);
      setConfirmDeleteId(null);
      setToast({
        text: lang === 'bn' ? 'বেতন রেকর্ড মুছে ফেলা হয়েছে' : 'Salary record deleted',
        tone: 'danger',
      });
    } catch {
      setToast({
        text: lang === 'bn' ? 'মুছে ফেলতে সমস্যা হয়েছে' : 'Failed to delete record',
        tone: 'danger',
      });
    } finally {
      setBusyId(null);
    }
  };

  const selectedModalWorker = userMap.get(userId);
  const modalDuePreview = Math.max(0, Number(base || 0) - Number(paid || 0));
  const hasFilters = Boolean(filterMonth || filterStatus !== 'all' || searchQuery.trim());

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* Top Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center">
              <FloatingIsoCube3D size={36} accent="theme" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
                {lang === 'bn' ? 'মাসিক বেতন ও পে-রোল' : 'Monthly Salaries & Payroll'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'bn'
                  ? 'কর্মীদের মাসিক মূল বেতন, পরিশোধিত টাকা ও বকেয়া হিসাব দ্রুত পরিচালনা করুন।'
                  : 'Manage base payroll, instant disbursements, and remaining staff dues.'}
              </p>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleOpenAdd}
            className="px-5 py-2.5 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'বেতন যোগ / আপডেট' : 'Add / Update Salary'}</span>
          </motion.button>
        </motion.div>

        {/* 4 Animated Payroll KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Total Base Payroll Hero */}
          <Tilt3DCard
            delay={0.03}
            maxTilt={5.5}
            className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-5 flex flex-col justify-between min-h-[154px] group h-full shadow-lg"
          >
            <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none transition-transform duration-500 group-hover:scale-125" />
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold text-white/85">
                {lang === 'bn' ? 'মোট মূল বেতন বাজেট' : 'Total Base Payroll'}
              </span>
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Banknote className="w-4 h-4 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-3">
              <div className="text-3xl font-extrabold tracking-tight leading-none">
                ৳ <AnimatedMoney value={stats.totalBase} />
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: stats.paidRatio }}
                  transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full bg-white rounded-full"
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-white/85 font-mono tabular-nums">
                <span>
                  {filteredSalaries.length} {lang === 'bn' ? 'টি রেকর্ড' : 'records'}
                </span>
                <span>{stats.paidPercent}% {lang === 'bn' ? 'পরিশোধিত' : 'paid'}</span>
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 2: Total Paid */}
          <Tilt3DCard
            delay={0.08}
            maxTilt={5.5}
            className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 flex flex-col justify-between min-h-[154px] h-full"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট পরিশোধিত' : 'Total Disbursed'}
              </span>
              <span className="w-8 h-8 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight leading-none">
                ৳ <AnimatedMoney value={stats.totalPaid} />
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--theme-muted)] overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: stats.paidRatio }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full bg-emerald-500 rounded-full"
                />
              </div>
              <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.paidPercent}% {lang === 'bn' ? 'বেতন প্রদান সম্পন্ন' : 'of base paid'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 3: Total Due */}
          <Tilt3DCard
            delay={0.13}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'due' ? 'all' : 'due')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[154px] h-full transition-colors ${
              filterStatus === 'due'
                ? 'border-rose-500 ring-1 ring-rose-500/30'
                : 'border-[var(--theme-border)] hover:border-rose-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট বকেয়া বেতন' : 'Outstanding Dues'}
              </span>
              <span className="w-8 h-8 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight leading-none">
                ৳ <AnimatedMoney value={stats.totalDue} />
              </div>
              <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.dueCount} {lang === 'bn' ? 'জনের বকেয়া রয়েছে' : 'staff with due balance'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 4: Cleared Count */}
          <Tilt3DCard
            delay={0.18}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'cleared' ? 'all' : 'cleared')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[154px] h-full transition-colors ${
              filterStatus === 'cleared'
                ? 'border-[var(--theme-accent)] ring-1 ring-[var(--theme-accent)]/30'
                : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'Fully Cleared'}
              </span>
              <span className="w-8 h-8 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-none">
                  <AnimatedMoney value={stats.clearedCount} />
                </span>
                <span className="text-xs font-semibold text-[var(--theme-accent-text)]">
                  {lang === 'bn' ? 'জন কর্মী' : 'staff'}
                </span>
              </div>
              <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ফিল্টার করতে ক্লিক করুন' : 'Click to filter cleared'}
              </div>
            </div>
          </Tilt3DCard>
        </div>

        {/* Smart Toolbar */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          {/* Status Filter Tabs with sliding layoutId */}
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)] overflow-x-auto">
            {(
              [
                { id: 'all', bn: 'সবগুলো', en: 'All', count: counts.all },
                { id: 'due', bn: 'বকেয়া আছে', en: 'Has Due', count: counts.due },
                { id: 'cleared', bn: 'পরিশোধিত', en: 'Cleared', count: counts.cleared },
              ] as const
            ).map((tab) => {
              const active = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'text-slate-950 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="salaryStatusTabBg"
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

          {/* Search, Month Filter, View Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'কর্মীর নাম বা মাস খুঁজুন...' : 'Search worker or month...'}
                className="w-full pl-8 pr-7 py-2 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="w-48">
              <AnimatedMonthPicker
                value={filterMonth}
                onChange={setFilterMonth}
                placeholder="Filter month..."
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`relative p-1.5 rounded-lg transition-colors ${
                  viewMode === 'cards' ? 'text-[var(--theme-accent-text)]' : 'text-slate-500'
                }`}
                aria-label="Cards view"
              >
                {viewMode === 'cards' && (
                  <motion.span
                    layoutId="salaryViewToggleBg"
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
                  viewMode === 'table' ? 'text-[var(--theme-accent-text)]' : 'text-slate-500'
                }`}
                aria-label="Table view"
              >
                {viewMode === 'table' && (
                  <motion.span
                    layoutId="salaryViewToggleBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                  />
                )}
                <List className="w-4 h-4 relative z-10" />
              </button>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilterMonth('');
                  setFilterStatus('all');
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Main Content: Animated Payroll Cards OR Compact Table */}
        <AnimatePresence mode="wait">
          {filteredSalaries.length === 0 ? (
            <motion.div
              key="salary-empty"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] py-16 px-6 text-center space-y-3"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <Wallet className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'কোনো বেতন রেকর্ড পাওয়া যায়নি' : 'No Salary Records Found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {lang === 'bn'
                  ? 'নতুন মাসের বেতন নির্ধারণ করতে উপরের "বেতন যোগ / আপডেট" বাটনে ক্লিক করুন।'
                  : 'Click "Add / Update Salary" above to record monthly payroll.'}
              </p>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="mt-2 px-5 py-2 rounded-full bg-[var(--theme-accent)] text-white text-xs font-bold hover:bg-[var(--theme-accent-strong)] transition-colors"
              >
                {lang === 'bn' ? '+ প্রথম বেতন যোগ করুন' : '+ Add Salary Entry'}
              </button>
            </motion.div>
          ) : viewMode === 'cards' ? (
            <motion.div
              key="salary-cards"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-4"
            >
                {filteredSalaries.map((item, idx) => {
                  const docKey = item.id || `${item.userId}_${item.month}`;
                  const isCleared = item.due === 0;
                  const isBusy = busyId === docKey;
                  const isDeleting = confirmDeleteId === docKey;

                  return (
                    <Tilt3DCard
                      key={docKey}
                      delay={Math.min(idx * 0.035, 0.25)}
                      maxTilt={4.5}
                      hoverLift={-4}
                      className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]/60 p-5 flex flex-col justify-between gap-4 transition-colors h-full"
                    >
                      {/* Worker Identity + Month + Status */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <motion.div
                            whileHover={{ scale: 1.07 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                          >
                            <WorkerAvatar
                              name={item.workerName}
                              photoUrl={item.workerPhoto}
                              sizeClass="w-12 h-12"
                              textClass="text-sm"
                            />
                          </motion.div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white truncate">
                              {item.workerName}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {item.workerRole === 'helper'
                                  ? lang === 'bn'
                                    ? 'হেল্পার'
                                    : 'Helper'
                                  : lang === 'bn'
                                    ? 'টেকনিশিয়ান'
                                    : 'Technician'}
                              </span>
                              {item.workerPhone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{item.workerPhone}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--theme-accent-text)] font-semibold">
                                <Calendar className="w-3 h-3" />
                                {item.month}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${
                            isCleared
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25'
                          }`}
                        >
                          {isCleared ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'পরিশোধিত' : 'Cleared'}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'বকেয়া আছে' : 'Due'}</span>
                            </>
                          )}
                        </span>
                      </div>

                      {/* Financial Breakdown + Animated Payout Progress */}
                      <div className="rounded-2xl bg-[var(--theme-muted)]/65 p-4 space-y-3">
                        <div className="grid grid-cols-3 gap-3 text-xs">
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'মূল বেতন' : 'Base Salary'}
                            </div>
                            <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                              ৳{item.base.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'পরিশোধিত' : 'Paid'}
                            </div>
                            <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                              ৳{item.paid.toLocaleString()}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'বকেয়া' : 'Due'}
                            </div>
                            <div
                              className={`text-sm sm:text-base font-extrabold font-mono tabular-nums mt-0.5 ${
                                item.due > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              ৳{item.due.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="h-2 w-full rounded-full bg-[var(--theme-card)] overflow-hidden">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: item.pct / 100 }}
                              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                              style={{ transformOrigin: 'left' }}
                              className={`h-full w-full rounded-full ${
                                isCleared ? 'bg-emerald-500' : 'bg-[var(--theme-accent)]'
                              }`}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            <span>{lang === 'bn' ? 'বেতন পরিশোধের হার' : 'Payout Progress'}</span>
                            <span>{item.pct}%</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Action Footer */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--theme-border)]">
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.due > 0 && (
                            <motion.button
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMarkFullPaid(item)}
                              className="px-3.5 py-1.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'পুরো পরিশোধ' : 'Mark Full Paid'}</span>
                            </motion.button>
                          )}

                          <motion.button
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="px-3.5 py-1.5 rounded-xl bg-[var(--theme-muted)] hover:opacity-85 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                            <span>{lang === 'bn' ? 'টাকা আপডেট' : 'Update Pay'}</span>
                          </motion.button>
                        </div>

                        {isDeleting ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteConfirmed(item.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 whitespace-nowrap"
                            >
                              {lang === 'bn' ? 'হ্যাঁ, মুছুন' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-xl bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300 text-[11px] font-semibold"
                            >
                              {lang === 'bn' ? 'না' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <motion.button
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={() => setConfirmDeleteId(docKey)}
                            className="p-2 rounded-xl border border-rose-500/25 hover:bg-rose-500/12 text-rose-600 dark:text-rose-400 transition-colors shrink-0"
                            aria-label="Delete salary record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </motion.button>
                        )}
                      </div>
                    </Tilt3DCard>
                  );
                })}
            </motion.div>
          ) : (
            /* Table View */
            <motion.div
              key="salary-table"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--theme-muted)] border-b border-[var(--theme-border)] text-slate-500 dark:text-slate-400 font-semibold">
                    <tr>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'কর্মী' : 'Worker'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'মাস' : 'Month'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'মূল বেতন' : 'Base'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'বকেয়া' : 'Due'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {filteredSalaries.map((item, idx) => {
                      const docKey = item.id || `${item.userId}_${item.month}`;
                      const isDeleting = confirmDeleteId === docKey;
                      return (
                        <motion.tr
                          key={docKey}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: Math.min(idx * 0.02, 0.2) }}
                          className="hover:bg-[var(--theme-muted)]/55 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <WorkerAvatar
                                name={item.workerName}
                                photoUrl={item.workerPhoto}
                                sizeClass="w-9 h-9"
                                textClass="text-xs"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-950 dark:text-white truncate max-w-[160px]">
                                  {item.workerName}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {item.workerPhone || item.userId}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {item.month}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold">
                            ৳{item.base.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                            ৳{item.paid.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-extrabold text-rose-600 dark:text-rose-400">
                            ৳{item.due.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] font-semibold"
                              >
                                {lang === 'bn' ? 'আপডেট' : 'Edit'}
                              </button>
                              {isDeleting ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirmed(item.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                                >
                                  {lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(docKey)}
                                  className="p-1.5 rounded-lg border border-rose-500/25 hover:bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                  aria-label="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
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

        {/* Animated Add / Update Salary Modal */}
        <AnimatePresence>
          {modalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
              onClick={() => setModalOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 14 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-md w-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl overflow-hidden"
              >
                <div className="bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white p-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <WorkerAvatar
                      name={selectedModalWorker?.name || 'Worker'}
                      photoUrl={resolveUserPhoto(selectedModalWorker)}
                      sizeClass="w-11 h-11"
                      textClass="text-sm"
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold truncate">
                        {lang === 'bn' ? 'মাসিক বেতন সেট / আপডেট' : 'Set Monthly Salary'}
                      </h3>
                      <p className="text-xs text-white/80 truncate">
                        {selectedModalWorker?.name || (lang === 'bn' ? 'কর্মী নির্বাচন করুন' : 'Select worker')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
                  <div className="space-y-1.5">
                    {(() => {
                      const userOptions: SelectOption[] = users.map((u) => ({
                        value: u.userId,
                        label: u.name,
                        subLabel: u.phone || undefined,
                        avatarUrl: u.photoUrl || undefined,
                        badge: u.role || 'Tech',
                      }));
                      return (
                        <AnimatedSelect
                          label={lang === 'bn' ? 'কর্মী নির্বাচন করুন' : 'Worker'}
                          value={userId}
                          onChange={handleSelectWorkerInModal}
                          options={userOptions}
                          placeholder={lang === 'bn' ? 'কর্মী নির্বাচন করুন' : 'Select worker'}
                          searchable={users.length > 5}
                        />
                      );
                    })()}
                  </div>

                  <div className="space-y-1.5">
                    <AnimatedMonthPicker
                      label={lang === 'bn' ? 'মাস (YYYY-MM)' : 'Month (YYYY-MM)'}
                      value={month}
                      onChange={setMonth}
                      placeholder="Select month..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        {lang === 'bn' ? 'মূল বেতন (৳)' : 'Base Salary (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={base}
                        onChange={(e) => setBase(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-[var(--theme-muted)] border border-[var(--theme-border)] rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--theme-accent)]"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        {lang === 'bn' ? 'পরিশোধিত (৳)' : 'Paid (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={paid}
                        onChange={(e) => setPaid(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-[var(--theme-muted)] border border-[var(--theme-border)] rounded-xl font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--theme-accent)]"
                        required
                      />
                    </div>
                  </div>

                  {/* Live Due Preview */}
                  <div className="p-3.5 rounded-2xl bg-[var(--theme-muted)] flex items-center justify-between">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {lang === 'bn' ? 'হিসাবকৃত বকেয়া:' : 'Calculated Due:'}
                    </span>
                    <span
                      className={`text-base font-extrabold font-mono tabular-nums ${
                        modalDuePreview > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ৳ {modalDuePreview.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--theme-border)]">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-[var(--theme-muted)] text-slate-700 dark:text-slate-200 font-semibold"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingForm}
                      className="px-5 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white font-bold disabled:opacity-50"
                    >
                      {savingForm
                        ? lang === 'bn'
                          ? 'সেভ হচ্ছে...'
                          : 'Saving...'
                        : lang === 'bn'
                          ? 'সংরক্ষণ করুন'
                          : 'Save'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Spring Feedback Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold flex items-center gap-2.5 ${
                toast.tone === 'success'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-rose-600 border-rose-500 text-white'
              }`}
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
