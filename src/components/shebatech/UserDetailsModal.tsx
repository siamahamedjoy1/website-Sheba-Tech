import React, { useState, useMemo, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  X,
  ArrowLeft,
  Calendar as CalendarIcon,
  Clock,
  Briefcase,
  CheckCircle2,
  Activity,
  Wallet,
  TrendingUp,
  TrendingDown,
  Banknote,
  Phone,
  ChevronLeft,
  ChevronRight,
  LogIn,
  LogOut,
  Timer,
  MapPin,
  Plus,
  RotateCcw,
  UserCheck,
  AlertCircle,
  XCircle,
  Radio,
  BarChart3,
  Layers,
} from 'lucide-react';
import {
  ShebaTechUser,
  ShebaTechJob,
  ShebaTechAccount,
  ShebaTechDuty,
  ShebaTechSalary,
  ShebaTechLiveLocation,
} from '../../types/shebatech';
import { isLiveNow, normalizePhone11 } from '../../firebase/shebatechService';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { JobIdBadge } from './JobIdBadge';

interface UserDetailsModalProps {
  user: ShebaTechUser;
  lang: 'bn' | 'en';
  jobs: ShebaTechJob[];
  accounts: ShebaTechAccount[];
  duties: ShebaTechDuty[];
  salaries: ShebaTechSalary[];
  liveLocs: ShebaTechLiveLocation[];
  onClose: () => void;
  onAssignJob?: (userId: string) => void;
}

type DetailSection = 'overview' | 'calendar' | 'jobs' | 'accounts' | 'duty' | 'salaries';

function AnimatedNum({ value, prefix = '', suffix = '' }: { value: number; prefix?: string; suffix?: string }) {
  const spring = useSpring(value, { stiffness: 95, damping: 20, mass: 0.6 });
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

  return (
    <span className="font-mono tabular-nums">
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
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
      const p = Date.parse(ts);
      if (!isNaN(p)) return p;
    }
  } catch {
    return 0;
  }
  return 0;
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveDateKey(dateStr?: string, ts?: any): string {
  if (dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 10);
  }
  const ms = toMs(ts);
  if (ms > 0) return toLocalDateKey(new Date(ms));
  return '';
}

function formatTime12(ms: number, lang: 'bn' | 'en'): string {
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

function formatDurationMinutes(totalMins: number, lang: 'bn' | 'en'): string {
  if (totalMins <= 0) return lang === 'bn' ? '০ মি.' : '0m';
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (lang === 'bn') {
    if (hrs > 0 && mins > 0) return `${hrs} ঘ. ${mins} মি.`;
    if (hrs > 0) return `${hrs} ঘণ্টা`;
    return `${mins} মি.`;
  }
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function UserDetailsModal({
  user,
  lang,
  jobs,
  accounts,
  duties,
  salaries,
  liveLocs,
  onClose,
  onAssignJob,
}: UserDetailsModalProps) {
  const [selectedDate, setSelectedDate] = useState<string>(''); // '' means All Dates for KPIs, calendar still picks a focused day
  const [focusedDay, setFocusedDay] = useState<string>(() => toLocalDateKey(new Date()));
  const [activeSection, setActiveSection] = useState<DetailSection>('overview');
  const [calendarMonthDate, setCalendarMonthDate] = useState<Date>(() => new Date());
  const [imgFailed, setImgFailed] = useState(false);

  // Live time clock in hero
  const [nowTick, setNowTick] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNowTick(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rawUser = user as unknown as Record<string, unknown>;
  const photoUrl =
    user.photoUrl ||
    (typeof rawUser?.avatarUrl === 'string' ? rawUser.avatarUrl : undefined) ||
    (typeof rawUser?.photo === 'string' ? rawUser.photo : undefined);

  const initials =
    (user.name || 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] || '')
      .join('')
      .toUpperCase() || 'U';

  const liveEntry = useMemo(() => {
    const uPhone = normalizePhone11(user.phone) || normalizePhone11(user.userId);
    return liveLocs.find(
      (l) =>
        l.userId === user.userId ||
        (uPhone && (normalizePhone11(l.phone) === uPhone || normalizePhone11(l.userId) === uPhone))
    );
  }, [liveLocs, user.userId, user.phone]);
  const isUserLive = Boolean(liveEntry && isLiveNow(liveEntry));

  // Filter all collections for this specific user
  const userJobs = useMemo(
    () =>
      jobs
        .filter((j) => j.assignedTo === user.userId || j.createdBy === user.userId)
        .sort((a, b) => (toMs(b.createdAt) || Date.parse(b.scheduledDate || '0')) - (toMs(a.createdAt) || Date.parse(a.scheduledDate || '0'))),
    [jobs, user.userId]
  );

  const userAccounts = useMemo(
    () =>
      accounts
        .filter((a) => a.userId === user.userId || (user.name && a.userName?.trim().toLowerCase() === user.name.trim().toLowerCase()))
        .sort((a, b) => (toMs(b.createdAt) || Date.parse(b.date || '0')) - (toMs(a.createdAt) || Date.parse(a.date || '0'))),
    [accounts, user.userId, user.name]
  );

  const userDuties = useMemo(
    () =>
      duties
        .filter((d) => d.userId === user.userId)
        .sort((a, b) => (toMs(b.startAt) || Date.parse(b.date || '0')) - (toMs(a.startAt) || Date.parse(a.date || '0'))),
    [duties, user.userId]
  );

  const userSalaries = useMemo(
    () =>
      salaries
        .filter((s) => s.userId === user.userId)
        .sort((a, b) => (b.month || '').localeCompare(a.month || '')),
    [salaries, user.userId]
  );

  // When a specific date filter is chosen via top AnimatedDatePicker, sync focusedDay & calendarMonth
  const handleDateFilterChange = (dateStr: string) => {
    setSelectedDate(dateStr);
    if (dateStr) {
      setFocusedDay(dateStr);
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) {
        setCalendarMonthDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
    }
  };

  // Scope records by `selectedDate` if active, otherwise all-time
  const scopedJobs = useMemo(() => {
    if (!selectedDate) return userJobs;
    return userJobs.filter((j) => {
      const dKey = resolveDateKey(j.scheduledDate, j.createdAt);
      const compKey = j.completedAt ? resolveDateKey(undefined, j.completedAt) : '';
      return dKey === selectedDate || compKey === selectedDate;
    });
  }, [userJobs, selectedDate]);

  const scopedAccounts = useMemo(() => {
    if (!selectedDate) return userAccounts;
    return userAccounts.filter((a) => resolveDateKey(a.date, a.createdAt) === selectedDate);
  }, [userAccounts, selectedDate]);

  const scopedDuties = useMemo(() => {
    if (!selectedDate) return userDuties;
    return userDuties.filter((d) => resolveDateKey(d.date, d.startAt) === selectedDate);
  }, [userDuties, selectedDate]);

  // Compute complete metrics
  const stats = useMemo(() => {
    const totalJobs = scopedJobs.length;
    const completedJobs = scopedJobs.filter((j) => j.status === 'completed').length;
    const runningJobs = scopedJobs.filter((j) => j.status === 'assigned' || j.status === 'in_progress').length;
    const pendingJobs = scopedJobs.filter((j) => j.status === 'pending_approval').length;
    const completionPct = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0;

    const totalIncome = scopedAccounts
      .filter((a) => a.type === 'income' && a.status !== 'rejected')
      .reduce((s, a) => s + Number(a.amount || 0), 0);
    const approvedIncome = scopedAccounts
      .filter((a) => a.type === 'income' && a.status === 'accepted')
      .reduce((s, a) => s + Number(a.amount || 0), 0);
    const totalExpense = scopedAccounts
      .filter((a) => a.type === 'expense' && a.status !== 'rejected')
      .reduce((s, a) => s + Number(a.amount || 0), 0);
    const approvedExpense = scopedAccounts
      .filter((a) => a.type === 'expense' && a.status === 'accepted')
      .reduce((s, a) => s + Number(a.amount || 0), 0);
    const netBalance = totalIncome - totalExpense;

    const attendanceDays = scopedDuties.length;
    let totalDutyMins = 0;
    let currentlyOnDuty = false;
    scopedDuties.forEach((d) => {
      const sMs = toMs(d.startAt);
      const eMs = toMs(d.endAt);
      if (sMs > 0 && !eMs) {
        currentlyOnDuty = true;
        totalDutyMins += Math.max(0, Math.floor((Date.now() - sMs) / 60000));
      } else if (sMs > 0 && eMs > sMs) {
        totalDutyMins += Math.floor((eMs - sMs) / 60000);
      }
    });

    const totalSalaryPaid = userSalaries.reduce((s, x) => s + Number(x.paid || 0), 0);
    const totalSalaryDue = userSalaries.reduce((s, x) => s + Math.max(0, Number(x.due || 0)), 0);

    return {
      totalJobs,
      completedJobs,
      runningJobs,
      pendingJobs,
      completionPct,
      totalIncome,
      approvedIncome,
      totalExpense,
      approvedExpense,
      netBalance,
      attendanceDays,
      totalDutyMins,
      totalDutyHours: Math.round(totalDutyMins / 60),
      currentlyOnDuty: currentlyOnDuty || isUserLive,
      totalSalaryPaid,
      totalSalaryDue,
    };
  }, [scopedJobs, scopedAccounts, scopedDuties, userSalaries, isUserLive]);

  // Map every YYYY-MM-DD date -> activity summary for the interactive calendar!
  const dailyMap = useMemo(() => {
    const map = new Map<
      string,
      {
        jobs: ShebaTechJob[];
        accounts: ShebaTechAccount[];
        duties: ShebaTechDuty[];
        income: number;
        expense: number;
        completedCount: number;
      }
    >();

    const ensure = (key: string) => {
      if (!map.has(key)) {
        map.set(key, {
          jobs: [],
          accounts: [],
          duties: [],
          income: 0,
          expense: 0,
          completedCount: 0,
        });
      }
      return map.get(key)!;
    };

    userJobs.forEach((j) => {
      const k = resolveDateKey(j.scheduledDate, j.createdAt);
      if (!k) return;
      const entry = ensure(k);
      entry.jobs.push(j);
      if (j.status === 'completed') entry.completedCount += 1;
    });

    userAccounts.forEach((a) => {
      const k = resolveDateKey(a.date, a.createdAt);
      if (!k) return;
      const entry = ensure(k);
      entry.accounts.push(a);
      if (a.status !== 'rejected') {
        if (a.type === 'income') entry.income += Number(a.amount || 0);
        else entry.expense += Number(a.amount || 0);
      }
    });

    userDuties.forEach((d) => {
      const k = resolveDateKey(d.date, d.startAt);
      if (!k) return;
      ensure(k).duties.push(d);
    });

    return map;
  }, [userJobs, userAccounts, userDuties]);

  // Day summary for `focusedDay`
  const focusedDayData = useMemo(() => {
    return (
      dailyMap.get(focusedDay) || {
        jobs: [],
        accounts: [],
        duties: [],
        income: 0,
        expense: 0,
        completedCount: 0,
      }
    );
  }, [dailyMap, focusedDay]);

  // Calendar grid days for `calendarMonthDate`
  const calendarCells = useMemo(() => {
    const year = calendarMonthDate.getFullYear();
    const month = calendarMonthDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, dateKey: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateKey: key });
    }
    return cells;
  }, [calendarMonthDate]);

  // 7-Day Activity Bar Chart for Analytics Panel
  const recentActivityDays = useMemo(() => {
    const baseDate = focusedDay ? new Date(focusedDay) : new Date();
    const validBase = isNaN(baseDate.getTime()) ? new Date() : baseDate;
    const list = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(validBase);
      d.setDate(d.getDate() - (6 - i));
      const key = toLocalDateKey(d);
      const dayEntry = dailyMap.get(key);
      return {
        key,
        dayLabel: d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', { weekday: 'short' }),
        dateNum: d.getDate(),
        jobsCount: dayEntry ? dayEntry.jobs.length : 0,
        moneyTotal: dayEntry ? dayEntry.income + dayEntry.expense : 0,
        income: dayEntry ? dayEntry.income : 0,
        expense: dayEntry ? dayEntry.expense : 0,
        hasDuty: Boolean(dayEntry && dayEntry.duties.length > 0),
      };
    });
    const maxMoney = Math.max(1, ...list.map((x) => x.moneyTotal));
    const maxJobs = Math.max(1, ...list.map((x) => x.jobsCount));
    return { list, maxMoney, maxJobs };
  }, [dailyMap, focusedDay, lang]);

  const monthTitle = calendarMonthDate.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  const weekDayHeaders =
    lang === 'bn'
      ? ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি']
      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  const quickActionTabs: Array<{ id: DetailSection; bn: string; en: string; Icon: React.ElementType }> = [
    { id: 'overview', bn: 'সম্পূর্ণ ড্যাশবোর্ড', en: 'A-Z Overview', Icon: Layers },
    { id: 'calendar', bn: 'দৈনিক ক্যালেন্ডার', en: 'Daily Calendar', Icon: CalendarIcon },
    { id: 'jobs', bn: `জব (${scopedJobs.length})`, en: `Jobs (${scopedJobs.length})`, Icon: Briefcase },
    { id: 'accounts', bn: `আয়-ব্যয় (${scopedAccounts.length})`, en: `Accounts (${scopedAccounts.length})`, Icon: Wallet },
    { id: 'duty', bn: `উপস্থিতি (${scopedDuties.length})`, en: `Attendance (${scopedDuties.length})`, Icon: Clock },
    { id: 'salaries', bn: `বেতন (${userSalaries.length})`, en: `Salaries (${userSalaries.length})`, Icon: Banknote },
  ];

  // 10 KPI cards matching the reference 2x5 grid
  const kpiCards = [
    {
      label: lang === 'bn' ? 'মোট জব' : 'Total Jobs',
      value: stats.totalJobs,
      badge: `${stats.completionPct}%`,
      badgeTone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      iconTone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      Icon: Briefcase,
    },
    {
      label: lang === 'bn' ? 'সম্পন্ন জব' : 'Completed Jobs',
      value: stats.completedJobs,
      badge: `↑ ${stats.completedJobs}`,
      badgeTone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      iconTone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      Icon: CheckCircle2,
    },
    {
      label: lang === 'bn' ? 'চলমান কাজ' : 'Active / Running',
      value: stats.runningJobs,
      badge: stats.runningJobs > 0 ? (lang === 'bn' ? 'চলমান' : 'Active') : '0',
      badgeTone: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      iconTone: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      Icon: Activity,
    },
    {
      label: lang === 'bn' ? 'অপেক্ষমাণ জব' : 'Pending Approval',
      value: stats.pendingJobs,
      badge: stats.pendingJobs > 0 ? `• ${stats.pendingJobs}` : '0',
      badgeTone: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
      iconTone: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
      Icon: AlertCircle,
    },
    {
      label: lang === 'bn' ? 'উপস্থিতি (দিন)' : 'Attendance Days',
      value: stats.attendanceDays,
      badge: stats.currentlyOnDuty ? (lang === 'bn' ? 'অন-ডিউটি' : 'On-Duty') : `${stats.attendanceDays}d`,
      badgeTone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      iconTone: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
      Icon: CalendarIcon,
    },
    {
      label: lang === 'bn' ? 'মোট ডিউটি ঘণ্টা' : 'Total Duty Hours',
      value: stats.totalDutyHours,
      suffix: lang === 'bn' ? ' ঘ.' : 'h',
      badge: formatDurationMinutes(stats.totalDutyMins, lang),
      badgeTone: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
      iconTone: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
      Icon: Timer,
    },
    {
      label: lang === 'bn' ? 'মোট আয় / জমা' : 'Total Income',
      value: stats.totalIncome,
      prefix: '৳',
      badge: `↑ ৳${stats.approvedIncome.toLocaleString()}`,
      badgeTone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      iconTone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      Icon: TrendingUp,
    },
    {
      label: lang === 'bn' ? 'মোট খরচ / ব্যয়' : 'Total Expense',
      value: stats.totalExpense,
      prefix: '৳',
      badge: `↓ ৳${stats.approvedExpense.toLocaleString()}`,
      badgeTone: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      iconTone: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      Icon: TrendingDown,
    },
    {
      label: lang === 'bn' ? 'নিট ব্যালেন্স' : 'Net Balance',
      value: stats.netBalance,
      prefix: '৳',
      badge: stats.netBalance >= 0 ? (lang === 'bn' ? 'উদ্বৃত্ত' : 'Surplus') : (lang === 'bn' ? 'ঘাটতি' : 'Deficit'),
      badgeTone: stats.netBalance >= 0 ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      iconTone: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]',
      Icon: Wallet,
    },
    {
      label: lang === 'bn' ? 'বেতন বকেয়া' : 'Salary Due',
      value: stats.totalSalaryDue,
      prefix: '৳',
      badge: `${lang === 'bn' ? 'পরিশোধ:' : 'Paid:'} ৳${stats.totalSalaryPaid.toLocaleString()}`,
      badgeTone: stats.totalSalaryDue > 0 ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400' : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      iconTone: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      Icon: Banknote,
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm overflow-y-auto"
        onClick={onClose}
      >
        <div className="min-h-screen w-full p-3 sm:p-5 lg:p-7 flex justify-center items-start">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1380px] rounded-3xl bg-[var(--theme-canvas)] border border-[var(--theme-border)] shadow-2xl overflow-hidden"
          >
            {/* Sticky Top Bar inside User 360 Dashboard */}
            <div className="sticky top-0 z-30 bg-[var(--theme-card)]/95 backdrop-blur-xl border-b border-[var(--theme-border)] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <motion.button
                  whileHover={{ x: -2 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl bg-[var(--theme-muted)] hover:bg-[var(--theme-accent-soft)] text-slate-800 dark:text-slate-100 hover:text-[var(--theme-accent-text)] text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
                </motion.button>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {user.name} · {lang === 'bn' ? 'সম্পূর্ণ প্রোফাইল (A–Z)' : 'Complete Profile (A–Z)'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {selectedDate
                      ? `${lang === 'bn' ? 'নির্বাচিত তারিখ:' : 'Filtered Date:'} ${selectedDate}`
                      : lang === 'bn'
                        ? 'সব তারিখের সামগ্রিক হিসাব ও কাজ'
                        : 'All-time operations, jobs & ledger summary'}
                  </div>
                </div>
              </div>

              {/* Animated Popup Calendar Filter + Reset + Close */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-48">
                  <AnimatedDatePicker
                    value={selectedDate}
                    onChange={handleDateFilterChange}
                    placeholder={lang === 'bn' ? 'তারিখ ফিল্টার (সব দিন)' : 'Filter date (All)'}
                  />
                </div>
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate('')}
                    className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'সব দিন' : 'All Dates'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-xl bg-[var(--theme-muted)] hover:opacity-80 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                  aria-label="Close user details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5 perspective-stage">
              {/* SECTION 1: Hero Profile Card (Inspired by reference top dashboard card) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32 }}
                className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 sm:p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)] space-y-5"
              >
                {/* Top Row: Photo, Name, Metadata + Live Clock/Duty Status */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <div className="relative shrink-0">
                      {photoUrl && !imgFailed ? (
                        <img
                          src={photoUrl}
                          alt={user.name}
                          referrerPolicy="no-referrer"
                          onError={() => setImgFailed(true)}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover ring-2 ring-[var(--theme-accent-soft)] shadow-md"
                        />
                      ) : (
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center text-xl font-extrabold ring-2 ring-[var(--theme-accent-soft)] shadow-md">
                          {initials}
                        </div>
                      )}
                      {stats.currentlyOnDuty && (
                        <span
                          title={lang === 'bn' ? 'বর্তমানে ডিউটিতে আছেন' : 'Currently On-Duty'}
                          className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[var(--theme-card)] flex items-center justify-center"
                        >
                          <Radio className="w-2.5 h-2.5 text-white" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--theme-accent-text)]">
                        {user.role === 'helper'
                          ? lang === 'bn'
                            ? 'ফিল্ড হেল্পার প্রোফাইল'
                            : 'Field Helper Profile'
                          : lang === 'bn'
                            ? 'ফিল্ড টেকনিশিয়ান প্রোফাইল'
                            : 'Field Technician Profile'}
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight truncate">
                        {user.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-mono">{user.userId}</span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3 text-[var(--theme-accent-text)]" />
                          {user.phone}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono font-semibold">
                          {lang === 'bn' ? 'মূল বেতন:' : 'Base:'} ৳{Number(user.baseSalary || 0).toLocaleString()}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className={user.active ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'}>
                          {user.active ? (lang === 'bn' ? 'সক্রিয় কর্মী' : 'Active Account') : (lang === 'bn' ? 'স্থগিত' : 'Suspended')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Big Clock & Date + On-Duty Pill */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[var(--theme-border)]">
                    <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-950 dark:text-white tracking-tight">
                      {formatTime12(nowTick.getTime(), lang)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      {selectedDate || nowTick.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                    <div
                      className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                        stats.currentlyOnDuty
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                          : 'bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300 border-[var(--theme-border)]'
                      }`}
                    >
                      {stats.currentlyOnDuty ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {stats.currentlyOnDuty
                          ? lang === 'bn'
                            ? 'আজ ডিউটিতে উপস্থিত'
                            : 'Present / On-Duty'
                          : lang === 'bn'
                            ? 'অফ-ডিউটি'
                            : 'Off-Duty'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle Row: 6 Mini Highlight Cards (matching Janet Daniel reference!) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    {
                      title: lang === 'bn' ? 'উপস্থিতি' : 'Attendance',
                      val: `${stats.attendanceDays} ${lang === 'bn' ? 'দিন' : 'Days'}`,
                      Icon: CalendarIcon,
                      tint: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      title: lang === 'bn' ? 'মোট / সম্পন্ন জব' : 'Jobs Done',
                      val: `${stats.completedJobs}/${stats.totalJobs}`,
                      Icon: CheckCircle2,
                      tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
                    },
                    {
                      title: lang === 'bn' ? 'চলমান কাজ' : 'Active Jobs',
                      val: `${stats.runningJobs}`,
                      Icon: Activity,
                      tint: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      title: lang === 'bn' ? 'মোট আয়' : 'Total Income',
                      val: `৳${stats.totalIncome.toLocaleString()}`,
                      Icon: TrendingUp,
                      tint: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
                    },
                    {
                      title: lang === 'bn' ? 'মোট ব্যয়' : 'Total Expense',
                      val: `৳${stats.totalExpense.toLocaleString()}`,
                      Icon: TrendingDown,
                      tint: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                    },
                    {
                      title: lang === 'bn' ? 'বেতন বকেয়া' : 'Salary Due',
                      val: `৳${stats.totalSalaryDue.toLocaleString()}`,
                      Icon: Banknote,
                      tint: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
                    },
                  ].map((item, i) => {
                    const MIcon = item.Icon;
                    return (
                      <motion.div
                        key={item.title}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03 }}
                        whileHover={{ y: -2 }}
                        className="rounded-2xl bg-[var(--theme-muted)]/60 border border-[var(--theme-border)] p-3 flex items-center gap-3"
                      >
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.tint}`}>
                          <MIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold font-mono tabular-nums text-slate-950 dark:text-white truncate">
                            {item.val}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.title}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Bottom Row: Quick Actions Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--theme-border)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                      {lang === 'bn' ? 'কুইক ভিউ:' : 'Quick view:'}
                    </span>
                    {quickActionTabs.map((t) => {
                      const QIcon = t.Icon;
                      const active = activeSection === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveSection(t.id)}
                          className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white shadow-sm'
                              : 'bg-[var(--theme-muted)] hover:bg-[var(--theme-accent-soft)] text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <QIcon className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? t.bn : t.en}</span>
                        </button>
                      );
                    })}
                  </div>

                  {onAssignJob && (
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => {
                        onClose();
                        onAssignJob(user.userId);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'নতুন জব অ্যাসাইন করুন' : 'Assign New Job'}</span>
                    </motion.button>
                  )}
                </div>
              </motion.div>

              {/* SECTION 2: 2x5 Animated KPI Cards Grid (Shown in Overview) */}
              {activeSection === 'overview' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
                  {kpiCards.map((kpi, idx) => {
                    const KIcon = kpi.Icon;
                    return (
                      <motion.div
                        key={kpi.label}
                        initial={{ opacity: 0, y: 14, rotateX: 5 }}
                        animate={{ opacity: 1, y: 0, rotateX: 0 }}
                        whileHover={{
                          y: -4,
                          rotateX: 2,
                          rotateY: -1.5,
                          transition: { type: 'spring', stiffness: 320, damping: 22 },
                        }}
                        transition={{ duration: 0.3, delay: idx * 0.03 }}
                        className="preserve-3d rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4.5 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.12),0_3px_0_0_var(--theme-border)] dark:shadow-[0_12px_24px_-12px_rgba(0,0,0,0.45)] flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.iconTone}`}>
                            <KIcon className="w-4 h-4" />
                          </div>
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono tabular-nums truncate max-w-[115px] ${kpi.badgeTone}`}>
                            {kpi.badge}
                          </span>
                        </div>
                        <div>
                          <div className="text-2xl font-extrabold text-slate-950 dark:text-white tracking-tight">
                            <AnimatedNum value={kpi.value} prefix={kpi.prefix} suffix={kpi.suffix} />
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                            {kpi.label}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* SECTION 3: Interactive Animated Calendar + Selected Day Deep Dive */}
              {(activeSection === 'overview' || activeSection === 'calendar') && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Interactive Animated Monthly Calendar + Selected Day Schedule */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.1 }}
                    className="lg:col-span-7 rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.12)] space-y-5"
                  >
                    {/* Calendar Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--theme-border)]">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                          <CalendarIcon className="w-4 h-4 text-[var(--theme-accent-text)]" />
                          <span>
                            {lang === 'bn'
                              ? 'ইন্টারেক্টিভ অ্যানিমেটেড কাজের ক্যালেন্ডার'
                              : 'Interactive Work & Activity Calendar'}
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {lang === 'bn'
                            ? 'যেকোনো তারিখে ক্লিক করলে ওই দিনের জব, হাজিরা ও আয়-ব্যয় দেখতে পাবেন।'
                            : 'Click any date to inspect jobs, attendance & income/expenses for that exact day.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCalendarMonthDate(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                            )
                          }
                          className="p-2 rounded-xl bg-[var(--theme-muted)] hover:bg-[var(--theme-accent-soft)] text-slate-700 dark:text-slate-200 transition-colors"
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="px-3 py-1.5 rounded-xl bg-[var(--theme-muted)] text-xs font-bold text-slate-900 dark:text-white min-w-[130px] text-center">
                          {monthTitle}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCalendarMonthDate(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                            )
                          }
                          className="p-2 rounded-xl bg-[var(--theme-muted)] hover:bg-[var(--theme-accent-soft)] text-slate-700 dark:text-slate-200 transition-colors"
                          aria-label="Next month"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Calendar Grid */}
                    <div>
                      <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
                        {weekDayHeaders.map((wd) => (
                          <div
                            key={wd}
                            className="text-[11px] font-bold text-slate-500 dark:text-slate-400 py-1"
                          >
                            {wd}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1.5">
                        {calendarCells.map((cell, idx) => {
                          if (!cell.day || !cell.dateKey) {
                            return <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-2xl" />;
                          }
                          const dayData = dailyMap.get(cell.dateKey);
                          const isFocused = focusedDay === cell.dateKey;
                          const isFiltered = selectedDate === cell.dateKey;
                          const jobsCount = dayData?.jobs.length || 0;
                          const hasDuty = (dayData?.duties.length || 0) > 0;
                          const hasMoney = (dayData?.accounts.length || 0) > 0;

                          return (
                            <motion.button
                              key={cell.dateKey}
                              type="button"
                              whileHover={{ scale: 1.05, y: -2 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => {
                                setFocusedDay(cell.dateKey!);
                              }}
                              className={`relative h-14 sm:h-16 rounded-2xl p-1.5 flex flex-col items-center justify-between border transition-colors ${
                                isFocused
                                  ? 'bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white border-transparent shadow-md'
                                  : dayData
                                    ? 'bg-[var(--theme-muted)]/90 hover:border-[var(--theme-accent)] border-[var(--theme-border)] text-slate-900 dark:text-white'
                                    : 'bg-transparent hover:bg-[var(--theme-muted)]/50 border-[var(--theme-border)]/50 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <div className="w-full flex items-center justify-between px-1">
                                <span className="text-xs font-extrabold font-mono tabular-nums">
                                  {cell.day}
                                </span>
                                {isFiltered && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                                )}
                              </div>

                              {/* Micro indicators of jobs, duty, money on that day */}
                              <div className="flex items-center gap-1">
                                {jobsCount > 0 && (
                                  <span
                                    className={`px-1 rounded text-[9px] font-mono font-bold ${
                                      isFocused
                                        ? 'bg-white/25 text-white'
                                        : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                    }`}
                                    title={`${jobsCount} Jobs`}
                                  >
                                    {jobsCount}J
                                  </span>
                                )}
                                {hasDuty && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isFocused ? 'bg-emerald-300' : 'bg-emerald-500'
                                    }`}
                                    title={lang === 'bn' ? 'উপস্থিত ছিল' : 'Present'}
                                  />
                                )}
                                {hasMoney && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isFocused ? 'bg-amber-300' : 'bg-amber-500'
                                    }`}
                                    title={lang === 'bn' ? 'হিসাব এন্ট্রি' : 'Ledger entry'}
                                  />
                                )}
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected Day Detailed Schedule / Breakdown */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={focusedDay}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22 }}
                        className="rounded-2xl bg-[var(--theme-muted)]/65 border border-[var(--theme-border)] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--theme-border)]">
                          <div className="text-xs font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[var(--theme-accent-text)]" />
                            <span>
                              {lang === 'bn' ? `তারিখের বিবরণ: ${focusedDay}` : `Day Inspector: ${focusedDay}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                            <span className="text-sky-600 dark:text-sky-400 font-bold">
                              {focusedDayData.jobs.length} {lang === 'bn' ? 'জব' : 'Jobs'}
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              +৳{focusedDayData.income.toLocaleString()}
                            </span>
                            <span className="text-rose-600 dark:text-rose-400 font-bold">
                              -৳{focusedDayData.expense.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Day Duties */}
                        {focusedDayData.duties.length > 0 && (
                          <div className="space-y-1.5">
                            {focusedDayData.duties.map((d, i) => {
                              const sMs = toMs(d.startAt);
                              const eMs = toMs(d.endAt);
                              return (
                                <div
                                  key={d.id || i}
                                  className="px-3 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                                    <LogIn className="w-3.5 h-3.5" />
                                    {lang === 'bn' ? 'চেক-ইন:' : 'In:'} {formatTime12(sMs, lang)}
                                  </span>
                                  <span className="font-mono text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                    <LogOut className="w-3.5 h-3.5 text-rose-500" />
                                    {lang === 'bn' ? 'চেক-আউট:' : 'Out:'}{' '}
                                    {eMs ? formatTime12(eMs, lang) : lang === 'bn' ? 'চলমান' : 'Active'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Day Jobs */}
                        {focusedDayData.jobs.length > 0 && (
                          <div className="space-y-1.5">
                            {focusedDayData.jobs.map((j) => (
                              <div
                                key={j.id}
                                className="px-3 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-slate-900 dark:text-white truncate">
                                      {j.customerName} · {j.serviceType.toUpperCase()}
                                    </span>
                                    <JobIdBadge jobId={j.jobId} lang={lang} variant="compact" />
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    {j.address}
                                  </div>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                                    j.status === 'completed'
                                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                      : j.status === 'rejected' || j.status === 'cancelled'
                                        ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                                        : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {j.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Day Accounts */}
                        {focusedDayData.accounts.length > 0 && (
                          <div className="space-y-1.5">
                            {focusedDayData.accounts.map((a) => (
                              <div
                                key={a.id}
                                className="px-3 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                                    {a.category} {a.note ? `· ${a.note}` : ''}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {formatTime12(toMs(a.createdAt), lang)} · {a.status}
                                  </div>
                                </div>
                                <span
                                  className={`font-extrabold font-mono tabular-nums shrink-0 ${
                                    a.type === 'income'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {a.type === 'income' ? '+' : '-'}৳{Number(a.amount || 0).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {focusedDayData.jobs.length === 0 &&
                          focusedDayData.accounts.length === 0 &&
                          focusedDayData.duties.length === 0 && (
                            <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                              {lang === 'bn'
                                ? `${focusedDay} তারিখে কোনো জব, হাজিরা বা হিসাব রেকর্ড পাওয়া যায়নি।`
                                : `No jobs, attendance or ledger entries recorded on ${focusedDay}.`}
                            </div>
                          )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>

                  {/* Right: Smart 7-Day Trend + A-to-Z Summary Insights */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.16 }}
                    className="lg:col-span-5 space-y-4"
                  >
                    {/* 7-Day Jobs & Cashflow Bar Chart */}
                    <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.12)] space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-[var(--theme-accent-text)]" />
                          <span>
                            {lang === 'bn' ? '৭ দিনের কাজের ও হিসাব চিত্র' : '7-Day Work & Cashflow'}
                          </span>
                        </h3>
                        <span className="text-[11px] font-mono text-slate-500">
                          {focusedDay}
                        </span>
                      </div>

                      <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
                        {recentActivityDays.list.map((d) => {
                          const hPct =
                            d.moneyTotal > 0
                              ? Math.max(14, Math.round((d.moneyTotal / recentActivityDays.maxMoney) * 100))
                              : d.jobsCount > 0
                                ? Math.max(18, Math.round((d.jobsCount / recentActivityDays.maxJobs) * 80))
                                : 8;
                          const isSelected = d.key === focusedDay;

                          return (
                            <button
                              key={d.key}
                              type="button"
                              onClick={() => setFocusedDay(d.key)}
                              className="h-full flex flex-col items-center justify-end gap-1.5 group focus:outline-none"
                            >
                              <div className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                                {d.jobsCount > 0 ? `${d.jobsCount}J` : '·'}
                              </div>
                              <div className="w-full flex-1 flex items-end justify-center">
                                <motion.div
                                  initial={{ height: 0 }}
                                  animate={{ height: `${hPct}%` }}
                                  transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                                  className={`w-full max-w-[30px] rounded-xl transition-opacity ${
                                    isSelected
                                      ? 'bg-[linear-gradient(180deg,var(--theme-hero-to),var(--theme-hero-from))] shadow-md'
                                      : d.jobsCount > 0 || d.moneyTotal > 0
                                        ? 'bg-[var(--theme-accent)]/70 group-hover:bg-[var(--theme-accent)]'
                                        : 'bg-[var(--theme-muted)]'
                                  }`}
                                />
                              </div>
                              <div
                                className={`text-[10px] font-bold ${
                                  isSelected
                                    ? 'text-[var(--theme-accent-text)]'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {d.dayLabel}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Financial & Salary Summary Panel */}
                    <div className="rounded-3xl bg-[linear-gradient(135deg,var(--theme-panel-from),var(--theme-panel-via),var(--theme-panel-to))] text-white p-5 space-y-4 shadow-xl">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-white/85 flex items-center gap-2">
                          <Wallet className="w-4 h-4" />
                          <span>{lang === 'bn' ? 'আর্থিক ও জব সারাংশ' : 'Financial & Job Summary'}</span>
                        </div>
                        <span className="text-[11px] font-mono text-white/75">
                          {selectedDate || (lang === 'bn' ? 'সর্বমোট' : 'All Time')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-2xl bg-white/10">
                          <div className="text-[11px] text-white/75">
                            {lang === 'bn' ? 'মোট আয়' : 'Income'}
                          </div>
                          <div className="text-lg font-extrabold font-mono tabular-nums mt-0.5 text-emerald-300">
                            +৳{stats.totalIncome.toLocaleString()}
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-white/10">
                          <div className="text-[11px] text-white/75">
                            {lang === 'bn' ? 'মোট ব্যয়' : 'Expense'}
                          </div>
                          <div className="text-lg font-extrabold font-mono tabular-nums mt-0.5 text-rose-300">
                            -৳{stats.totalExpense.toLocaleString()}
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-white/10">
                          <div className="text-[11px] text-white/75">
                            {lang === 'bn' ? 'জব সম্পন্ন হার' : 'Completion Rate'}
                          </div>
                          <div className="text-lg font-extrabold font-mono tabular-nums mt-0.5">
                            {stats.completionPct}% ({stats.completedJobs}/{stats.totalJobs})
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-white/10">
                          <div className="text-[11px] text-white/75">
                            {lang === 'bn' ? 'বেতন পরিশোধিত / বকেয়া' : 'Paid / Due Salary'}
                          </div>
                          <div className="text-sm font-extrabold font-mono tabular-nums mt-1">
                            ৳{stats.totalSalaryPaid.toLocaleString()} / ৳{stats.totalSalaryDue.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              {/* SECTION 4: Detailed Tabs (Jobs, Accounts, Duty, Salaries) */}
              {(activeSection === 'jobs' || activeSection === 'overview') && (
                <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--theme-border)]">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[var(--theme-accent-text)]" />
                      <span>
                        {lang === 'bn'
                          ? `কাজের / জব ইতিহাস (${scopedJobs.length})`
                          : `Job History (${scopedJobs.length})`}
                      </span>
                    </h3>
                  </div>

                  {scopedJobs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      {lang === 'bn' ? 'কোনো জব পাওয়া যায়নি।' : 'No jobs found.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {scopedJobs.map((j) => (
                        <div
                          key={j.id}
                          className="p-3.5 rounded-2xl bg-[var(--theme-muted)]/60 border border-[var(--theme-border)] flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="font-bold text-slate-950 dark:text-white truncate">
                              {j.customerName} · {j.serviceType.toUpperCase()}
                            </div>
                            <div>
                              <JobIdBadge jobId={j.jobId} lang={lang} variant="compact" />
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              {j.address}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {j.scheduledDate || resolveDateKey(undefined, j.createdAt)} · {j.customerPhone}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                              j.status === 'completed'
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : j.status === 'rejected' || j.status === 'cancelled'
                                  ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {j.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(activeSection === 'accounts' || activeSection === 'overview') && (
                <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--theme-border)]">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-[var(--theme-accent-text)]" />
                      <span>
                        {lang === 'bn'
                          ? `আয় ও ব্যয়ের সম্পূর্ণ হিসাব (${scopedAccounts.length})`
                          : `Income & Expense Ledger (${scopedAccounts.length})`}
                      </span>
                    </h3>
                  </div>

                  {scopedAccounts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      {lang === 'bn' ? 'কোনো হিসাব এন্ট্রি পাওয়া যায়নি।' : 'No account entries found.'}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-slate-500 dark:text-slate-400 border-b border-[var(--theme-border)]">
                          <tr>
                            <th className="py-2.5 pr-3">{lang === 'bn' ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                            <th className="py-2.5 px-3">{lang === 'bn' ? 'ধরন / খাত' : 'Type / Category'}</th>
                            <th className="py-2.5 px-3">{lang === 'bn' ? 'নোট' : 'Note'}</th>
                            <th className="py-2.5 px-3 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                            <th className="py-2.5 pl-3 text-right">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--theme-border)]">
                          {scopedAccounts.map((a) => (
                            <tr key={a.id}>
                              <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">
                                <div className="font-semibold text-slate-900 dark:text-white">{a.date}</div>
                                <div className="text-[11px] text-amber-600 dark:text-amber-400">
                                  {formatTime12(toMs(a.createdAt), lang)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-semibold text-slate-900 dark:text-white">{a.category}</span>
                                <span className="text-[11px] text-slate-500 ml-1">({a.type})</span>
                              </td>
                              <td className="py-2.5 px-3 max-w-[240px] truncate text-slate-600 dark:text-slate-300">
                                {a.note || '—'}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                  a.type === 'income'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {a.type === 'income' ? '+' : '-'}৳{Number(a.amount || 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    a.status === 'accepted'
                                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                      : a.status === 'rejected'
                                        ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {a.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {(activeSection === 'duty' || activeSection === 'salaries') && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Duty Attendance Table */}
                  <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2 pb-2 border-b border-[var(--theme-border)]">
                      <Clock className="w-4 h-4 text-[var(--theme-accent-text)]" />
                      <span>{lang === 'bn' ? `উপস্থিতি লগ (${scopedDuties.length})` : `Attendance Logs (${scopedDuties.length})`}</span>
                    </h3>
                    {scopedDuties.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {lang === 'bn' ? 'কোনো উপস্থিতি লগ নেই।' : 'No attendance records found.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {scopedDuties.map((d, i) => {
                          const sMs = toMs(d.startAt);
                          const eMs = toMs(d.endAt);
                          const mins =
                            sMs > 0
                              ? Math.max(0, Math.floor(((eMs > sMs ? eMs : Date.now()) - sMs) / 60000))
                              : 0;
                          return (
                            <div
                              key={d.id || i}
                              className="p-3 rounded-2xl bg-[var(--theme-muted)]/60 border border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-mono font-bold text-slate-900 dark:text-white">{d.date}</div>
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                  {formatTime12(sMs, lang)} → {eMs ? formatTime12(eMs, lang) : lang === 'bn' ? 'চলমান' : 'Active'}
                                </div>
                              </div>
                              <span className="font-mono font-bold text-[var(--theme-accent-text)]">
                                {formatDurationMinutes(mins, lang)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Monthly Salaries Table */}
                  <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white flex items-center gap-2 pb-2 border-b border-[var(--theme-border)]">
                      <Banknote className="w-4 h-4 text-[var(--theme-accent-text)]" />
                      <span>{lang === 'bn' ? `মাসিক বেতন হিসাব (${userSalaries.length})` : `Monthly Salaries (${userSalaries.length})`}</span>
                    </h3>
                    {userSalaries.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {lang === 'bn' ? 'কোনো বেতন রেকর্ড নেই।' : 'No salary records found.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {userSalaries.map((s) => (
                          <div
                            key={s.id || s.month}
                            className="p-3 rounded-2xl bg-[var(--theme-muted)]/60 border border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <div className="font-mono font-bold text-slate-900 dark:text-white">{s.month}</div>
                              <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                {lang === 'bn' ? 'মূল:' : 'Base:'} ৳{Number(s.base || 0).toLocaleString()} ·{' '}
                                {lang === 'bn' ? 'পরিশোধ:' : 'Paid:'} ৳{Number(s.paid || 0).toLocaleString()}
                              </div>
                            </div>
                            <span
                              className={`font-mono font-extrabold ${
                                Number(s.due || 0) > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {Number(s.due || 0) > 0
                                ? `${lang === 'bn' ? 'বকেয়া:' : 'Due:'} ৳${Number(s.due).toLocaleString()}`
                                : lang === 'bn'
                                  ? 'পরিশোধিত'
                                  : 'Cleared'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </motion.div>
    </MotionConfig>
  );
}
