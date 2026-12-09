import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { Tilt3DCard, FloatingIsoCube3D, AnimatedCounter3D } from './Motion3DPrimitives';
import {
  Users,
  Clock,
  Wallet,
  Radio,
  X,
  Search,
  ArrowUpRight,
  Plus,
  MapPin,
  Shield,
  Calendar,
  Briefcase,
  Trophy,
  Award,
  CheckCircle2,
  RotateCcw,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import {
  ShebaTechUser,
  ShebaTechJob,
  ShebaTechAccount,
  ShebaTechLiveLocation,
  ShebaTechSalary,
  ShebaTechDuty,
  ShebaTechUserAdmin,
} from '../../types/shebatech';
import { isLiveNow, formatTimeAgo, normalizePhone11 } from '../../firebase/shebatechService';
import type { ShebaTab } from '../../App';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { AnimatedMonthPicker } from '../AnimatedMonthPicker';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { JobIdBadge } from './JobIdBadge';

interface OverviewTabProps {
  lang: 'bn' | 'en';
  users: ShebaTechUser[];
  liveLocs: ShebaTechLiveLocation[];
  jobs: ShebaTechJob[];
  accounts: ShebaTechAccount[];
  salaries?: ShebaTechSalary[];
  duties?: ShebaTechDuty[];
  userAdmins?: ShebaTechUserAdmin[];
  currentAdmin?: ShebaTechUserAdmin | null;
  onNavigateTab?: (tab: ShebaTab, workerId?: string) => void;
  onInspectUser?: (userId: string) => void;
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function timestampToDateKey(ts: any): string | null {
  if (!ts) return null;
  try {
    const ms = ts?.toMillis
      ? ts.toMillis()
      : typeof ts?.toDate === 'function'
        ? ts.toDate().getTime()
        : ts instanceof Date
          ? ts.getTime()
          : typeof ts === 'number'
            ? ts < 10000000000
              ? ts * 1000
              : ts
            : typeof ts?.seconds === 'number'
              ? ts.seconds * 1000
              : null;
    if (!ms) return null;
    return toLocalDateKey(new Date(ms));
  } catch {
    return null;
  }
}

type PeriodMode = 'all' | 'day' | 'month' | 'year';

function matchesPeriod(
  dateKey: string | null | undefined,
  mode: PeriodMode,
  selectedDay: string,
  selectedMonth: string,
  selectedYear: string
): boolean {
  if (mode === 'all') return true;
  if (!dateKey) return false;
  if (mode === 'day') return dateKey === selectedDay;
  if (mode === 'month') return dateKey.slice(0, 7) === selectedMonth;
  if (mode === 'year') return dateKey.slice(0, 4) === selectedYear;
  return true;
}

export function OverviewTab({
  lang,
  users,
  liveLocs,
  jobs,
  accounts,
  salaries = [],
  duties = [],
  userAdmins = [],
  currentAdmin,
  onNavigateTab,
  onInspectUser,
}: OverviewTabProps) {
  const [modalType, setModalType] = useState<'none' | 'total' | 'active'>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [chartMetric, setChartMetric] = useState<'jobs' | 'accounts'>('jobs');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6);

  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateKey(d);
  }, []);
  const currentMonthKey = useMemo(() => todayKey.slice(0, 7), [todayKey]);
  const currentYearKey = useMemo(() => todayKey.slice(0, 4), [todayKey]);

  // Main Dashboard Period Filter
  const [periodMode, setPeriodMode] = useState<PeriodMode>('all');
  const [filterDay, setFilterDay] = useState<string>(() => toLocalDateKey(new Date()));
  const [filterMonth, setFilterMonth] = useState<string>(() => toLocalDateKey(new Date()).slice(0, 7));
  const [filterYear, setFilterYear] = useState<string>(() => toLocalDateKey(new Date()).slice(0, 4));

  // Technician Leaderboard Period Filter (independent + quick presets)
  const [lbMode, setLbMode] = useState<PeriodMode>('all');
  const [lbDay, setLbDay] = useState<string>(() => toLocalDateKey(new Date()));
  const [lbMonth, setLbMonth] = useState<string>(() => toLocalDateKey(new Date()).slice(0, 7));
  const [lbYear, setLbYear] = useState<string>(() => toLocalDateKey(new Date()).slice(0, 4));

  // Available Years from data + current year
  const yearOptions: SelectOption[] = useMemo(() => {
    const set = new Set<string>([currentYearKey, String(Number(currentYearKey) - 1)]);
    jobs.forEach((j) => {
      const k = j.scheduledDate || timestampToDateKey(j.createdAt);
      if (k && k.length >= 4) set.add(k.slice(0, 4));
    });
    accounts.forEach((a) => {
      const k = a.date || timestampToDateKey(a.createdAt);
      if (k && k.length >= 4) set.add(k.slice(0, 4));
    });
    duties.forEach((d) => {
      if (d.date && d.date.length >= 4) set.add(d.date.slice(0, 4));
    });
    return Array.from(set)
      .sort((a, b) => b.localeCompare(a))
      .map((yr) => ({ value: yr, label: yr }));
  }, [jobs, accounts, duties, currentYearKey]);

  const totalWorkers = users.length;
  const activeWorkersCount = useMemo(() => users.filter((u) => u.active).length, [users]);
  const liveNowList = useMemo(() => liveLocs.filter(isLiveNow), [liveLocs]);
  const onDutyLiveCount = liveNowList.length;

  // Period-filtered Jobs, Accounts, and Duties
  const filteredJobs = useMemo(() => {
    if (periodMode === 'all') return jobs;
    return jobs.filter((j) => {
      const primaryDate =
        j.status === 'completed'
          ? timestampToDateKey(j.completedAt) || j.scheduledDate || timestampToDateKey(j.createdAt)
          : j.scheduledDate || timestampToDateKey(j.createdAt);
      return matchesPeriod(primaryDate, periodMode, filterDay, filterMonth, filterYear);
    });
  }, [jobs, periodMode, filterDay, filterMonth, filterYear]);

  const filteredAccounts = useMemo(() => {
    if (periodMode === 'all') return accounts;
    return accounts.filter((a) => {
      const k = a.date || timestampToDateKey(a.createdAt);
      return matchesPeriod(k, periodMode, filterDay, filterMonth, filterYear);
    });
  }, [accounts, periodMode, filterDay, filterMonth, filterYear]);

  const filteredDuties = useMemo(() => {
    if (periodMode === 'all') return duties;
    return duties.filter((d) => {
      const k = d.date || timestampToDateKey(d.startAt);
      return matchesPeriod(k, periodMode, filterDay, filterMonth, filterYear);
    });
  }, [duties, periodMode, filterDay, filterMonth, filterYear]);

  const periodPresentWorkersCount = useMemo(() => {
    const uniqueUsers = new Set(filteredDuties.map((d) => d.userId));
    return uniqueUsers.size;
  }, [filteredDuties]);

  const completedJobs = useMemo(
    () => filteredJobs.filter((j) => j.status === 'completed'),
    [filteredJobs]
  );
  const runningJobs = useMemo(
    () => filteredJobs.filter((j) => j.status === 'assigned' || j.status === 'in_progress'),
    [filteredJobs]
  );
  const pendingJobsList = useMemo(
    () => filteredJobs.filter((j) => j.status === 'pending_approval'),
    [filteredJobs]
  );

  const totalJobsCount = filteredJobs.length;
  const completionPct =
    totalJobsCount > 0 ? Math.round((completedJobs.length / totalJobsCount) * 100) : 0;

  const pendingAccountsCount = useMemo(
    () => filteredAccounts.filter((a) => a.status === 'pending').length,
    [filteredAccounts]
  );

  const totalExpense = useMemo(
    () =>
      filteredAccounts
        .filter((a) => a.type === 'expense' && a.status === 'accepted')
        .reduce((sum, curr) => sum + Number(curr.amount || 0), 0),
    [filteredAccounts]
  );

  const totalIncome = useMemo(
    () =>
      filteredAccounts
        .filter((a) => a.type === 'income' && a.status === 'accepted')
        .reduce((sum, curr) => sum + Number(curr.amount || 0), 0),
    [filteredAccounts]
  );

  const totalSalaryDue = useMemo(() => {
    if (periodMode === 'month') {
      return salaries
        .filter((s) => s.month === filterMonth)
        .reduce((sum, s) => sum + Math.max(0, Number(s.due || 0)), 0);
    }
    if (periodMode === 'year') {
      return salaries
        .filter((s) => (s.month || '').startsWith(filterYear))
        .reduce((sum, s) => sum + Math.max(0, Number(s.due || 0)), 0);
    }
    return salaries.reduce((sum, s) => sum + Math.max(0, Number(s.due || 0)), 0);
  }, [salaries, periodMode, filterMonth, filterYear]);

  const todayDutyCount = useMemo(
    () => duties.filter((d) => d.date === (periodMode === 'day' ? filterDay : todayKey)).length,
    [duties, todayKey, periodMode, filterDay]
  );

  // Ranked Technician Leaderboard (TECHNICIANS ONLY - NO HELPERS!)
  const technicianLeaderboard = useMemo(() => {
    const technicians = users.filter((u) => u.role === 'technician');

    const lbJobs =
      lbMode === 'all'
        ? jobs
        : jobs.filter((j) => {
            const k =
              j.status === 'completed'
                ? timestampToDateKey(j.completedAt) || j.scheduledDate || timestampToDateKey(j.createdAt)
                : j.scheduledDate || timestampToDateKey(j.createdAt);
            return matchesPeriod(k, lbMode, lbDay, lbMonth, lbYear);
          });

    const ranked = technicians.map((tech) => {
      const techJobs = lbJobs.filter((j) => j.assignedTo === tech.userId);
      const completedCount = techJobs.filter((j) => j.status === 'completed').length;
      const activeCount = techJobs.filter(
        (j) => j.status === 'assigned' || j.status === 'in_progress'
      ).length;
      const totalAssigned = techJobs.length;
      const rawUser = tech as unknown as Record<string, unknown>;
      const photoUrl =
        tech.photoUrl ||
        (typeof rawUser?.avatarUrl === 'string' ? rawUser.avatarUrl : undefined) ||
        (typeof rawUser?.photo === 'string' ? rawUser.photo : undefined);

      const techPhone = normalizePhone11(tech.phone) || normalizePhone11(tech.userId);
      const liveEntry = liveLocs.find(
        (l) =>
          l.userId === tech.userId ||
          (techPhone && (normalizePhone11(l.phone) === techPhone || normalizePhone11(l.userId) === techPhone))
      );
      const isOnline = Boolean(liveEntry && isLiveNow(liveEntry));

      return {
        tech,
        photoUrl,
        completedCount,
        activeCount,
        totalAssigned,
        isOnline,
      };
    });

    // Sort highest completed jobs first -> active jobs -> name
    ranked.sort((a, b) => {
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      if (b.totalAssigned !== a.totalAssigned) return b.totalAssigned - a.totalAssigned;
      return (a.tech.name || '').localeCompare(b.tech.name || '');
    });

    const maxCompleted = Math.max(1, ranked[0]?.completedCount || 0);
    return { list: ranked, maxCompleted, totalCompletedInPeriod: ranked.reduce((s, x) => s + x.completedCount, 0) };
  }, [users, jobs, liveLocs, lbMode, lbDay, lbMonth, lbYear]);

  // Build rolling 7-day analytics anchored to filterDay (if day mode) or today
  const weeklyAnalytics = useMemo(() => {
    const enDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const bnDays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];

    const anchor = periodMode === 'day' && filterDay ? new Date(filterDay) : new Date();
    const validAnchor = isNaN(anchor.getTime()) ? new Date() : anchor;

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(validAnchor);
      d.setDate(d.getDate() - (6 - i));
      const key = toLocalDateKey(d);
      const dayOfWeek = d.getDay();

      const dayJobs = jobs.filter((j) => {
        const jDate = j.scheduledDate || timestampToDateKey(j.createdAt);
        return jDate === key;
      });

      const dayAmount = accounts
        .filter((a) => {
          if (a.status !== 'accepted') return false;
          const aDate = a.date || timestampToDateKey(a.createdAt);
          return aDate === key;
        })
        .reduce((sum, a) => sum + Number(a.amount || 0), 0);

      return {
        key,
        shortLabel: lang === 'bn' ? bnDays[dayOfWeek] : enDays[dayOfWeek],
        jobCount: dayJobs.length,
        completedCount: dayJobs.filter((j) => j.status === 'completed').length,
        amount: dayAmount,
        isToday: key === todayKey,
      };
    });

    const maxVal = Math.max(
      1,
      ...days.map((d) => (chartMetric === 'jobs' ? d.jobCount : d.amount))
    );

    const totalWeeklyJobs = days.reduce((s, d) => s + d.jobCount, 0);
    const totalWeeklyAmount = days.reduce((s, d) => s + d.amount, 0);

    return { days, maxVal, totalWeeklyJobs, totalWeeklyAmount };
  }, [jobs, accounts, chartMetric, lang, todayKey, periodMode, filterDay]);

  // Priority reminder item from real Firestore `jobs`
  const priorityReminderJob = useMemo(() => {
    const pendingFirst = pendingJobsList[0];
    if (pendingFirst) return pendingFirst;
    const todayRunning = runningJobs.find((j) => j.scheduledDate === todayKey);
    if (todayRunning) return todayRunning;
    return runningJobs[0] || filteredJobs[0] || jobs[0] || null;
  }, [pendingJobsList, runningJobs, filteredJobs, jobs, todayKey]);

  // Team Collaboration rows merging Firestore `users`, `liveLocs`, and `jobs`
  const teamCollaborationRows = useMemo(() => {
    return users.slice(0, 5).map((u) => {
      const uPhone = normalizePhone11(u.phone) || normalizePhone11(u.userId);
      const liveEntry = liveLocs.find(
        (l) =>
          l.userId === u.userId ||
          (uPhone && (normalizePhone11(l.phone) === uPhone || normalizePhone11(l.userId) === uPhone))
      );
      const isOnline = liveEntry ? isLiveNow(liveEntry) : false;
      const activeJob = jobs.find(
        (j) =>
          j.assignedTo === u.userId &&
          (j.status === 'in_progress' || j.status === 'assigned')
      );
      const latestCompleted = jobs.find(
        (j) => j.assignedTo === u.userId && j.status === 'completed'
      );

      let taskSummary =
        lang === 'bn'
          ? u.role === 'technician'
            ? 'ফিল্ড টেকনিশিয়ান · প্রস্তুত'
            : 'সহকারী (হেল্পার) · প্রস্তুত'
          : `${u.role} · Available`;

      if (activeJob) {
        taskSummary = `${activeJob.customerName} (${activeJob.serviceType.toUpperCase()})`;
      } else if (latestCompleted) {
        taskSummary =
          lang === 'bn'
            ? `শেষ কাজ: ${latestCompleted.customerName}`
            : `Last: ${latestCompleted.customerName}`;
      }

      const statusLabel = isOnline
        ? lang === 'bn'
          ? 'লাইভ'
          : 'Live Now'
        : activeJob?.status === 'in_progress'
          ? lang === 'bn'
            ? 'চলমান'
            : 'In Progress'
          : activeJob
            ? lang === 'bn'
              ? 'অ্যাসাইনড'
              : 'Assigned'
            : u.active
              ? lang === 'bn'
                ? 'সক্রিয়'
                : 'Active'
              : lang === 'bn'
                ? 'অফলাইন'
                : 'Offline';

      const statusTone = isOnline
        ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
        : activeJob
          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
          : 'bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300';

      return {
        user: u,
        isOnline,
        battery: liveEntry?.bat,
        taskSummary,
        currentJob: activeJob || latestCompleted || null,
        statusLabel,
        statusTone,
      };
    });
  }, [users, liveLocs, jobs, lang]);

  // Semi-circle SVG arc math (180deg arc: radius = 78, length = pi * 78 ≈ 245.04)
  const arcMath = useMemo(() => {
    const arcLen = Math.PI * 78;
    if (totalJobsCount === 0) {
      return { arcLen, completedDash: 0, runningDash: 0 };
    }
    const completedDash = (completedJobs.length / totalJobsCount) * arcLen;
    const runningDash = (runningJobs.length / totalJobsCount) * arcLen;
    return { arcLen, completedDash, runningDash };
  }, [totalJobsCount, completedJobs.length, runningJobs.length]);

  const filteredUsersModal = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.phone.includes(searchQuery) ||
      u.userId.includes(searchQuery)
  );

  const filteredActiveModal = liveNowList.filter(
    (l) =>
      l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.phone.includes(searchQuery) ||
      l.userId.includes(searchQuery)
  );

  const navigate = (tab: ShebaTab) => {
    if (onNavigateTab) {
      onNavigateTab(tab);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-5">
      {/* Page Title & Action Row */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:flex items-center justify-center shrink-0">
            <FloatingIsoCube3D size={34} accent="theme" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'bn'
                ? 'জয় এজেন্ট থেকে রিয়েল-টাইম জব, কর্মী উপস্থিতি ও হিসাব পরিচালনা করুন।'
                : 'Plan, prioritize, and monitor field operations synced with Joy Agent.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => navigate('jobs')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] hover:opacity-95 text-white text-xs font-semibold shadow-md transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন জব তৈরি' : 'Add Job'}</span>
          </motion.button>

          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => navigate('liveMap')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-[var(--theme-accent-text)] text-xs font-semibold transition-colors whitespace-nowrap shadow-xs"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'লাইভ ম্যাপ' : 'Live Map'}</span>
          </motion.button>
        </div>
      </motion.div>

      {/* Smart Dashboard Calendar & Period Filter Control Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 space-y-3 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 mr-1">
              <Calendar className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'সময়কাল নির্বাচন:' : 'Period Filter:'}</span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)] overflow-x-auto">
              {(
                [
                  { id: 'all', bn: 'সবসময়', en: 'All Time' },
                  { id: 'day', bn: 'তারিখ (দিন)', en: 'Day' },
                  { id: 'month', bn: 'মাস', en: 'Month' },
                  { id: 'year', bn: 'বছর', en: 'Year' },
                ] as const
              ).map((m) => {
                const active = periodMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setPeriodMode(m.id);
                      if (m.id === 'day' && !filterDay) setFilterDay(todayKey);
                      if (m.id === 'month' && !filterMonth) setFilterMonth(currentMonthKey);
                      if (m.id === 'year' && !filterYear) setFilterYear(currentYearKey);
                    }}
                    className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="overviewPeriodBg"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[var(--theme-card)] shadow-xs border border-[var(--theme-border)]"
                      />
                    )}
                    <span className="relative z-10">{lang === 'bn' ? m.bn : m.en}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Day Presets: Today & Yesterday */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPeriodMode('day');
                  setFilterDay(todayKey);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                  periodMode === 'day' && filterDay === todayKey
                    ? 'bg-[var(--theme-accent)] text-white border-transparent'
                    : 'bg-[var(--theme-muted)] border-[var(--theme-border)] text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)]'
                }`}
              >
                {lang === 'bn' ? 'আজকের হিসাব' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeriodMode('day');
                  setFilterDay(yesterdayKey);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                  periodMode === 'day' && filterDay === yesterdayKey
                    ? 'bg-[var(--theme-accent)] text-white border-transparent'
                    : 'bg-[var(--theme-muted)] border-[var(--theme-border)] text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)]'
                }`}
              >
                {lang === 'bn' ? 'গতকাল' : 'Yesterday'}
              </button>
            </div>
          </div>

          {/* Interactive Calendar / Month / Year Picker */}
          <div className="flex flex-wrap items-center gap-2.5">
            {periodMode === 'day' && (
              <div className="w-52">
                <AnimatedDatePicker
                  value={filterDay}
                  onChange={(d) => setFilterDay(d || todayKey)}
                  placeholder={lang === 'bn' ? 'তারিখ বাছাই করুন...' : 'Pick date...'}
                />
              </div>
            )}

            {periodMode === 'month' && (
              <div className="w-48">
                <AnimatedMonthPicker
                  value={filterMonth}
                  onChange={(m) => setFilterMonth(m || currentMonthKey)}
                  placeholder={lang === 'bn' ? 'মাস বাছাই করুন...' : 'Pick month...'}
                />
              </div>
            )}

            {periodMode === 'year' && (
              <div className="w-36">
                <AnimatedSelect
                  value={filterYear}
                  onChange={(y) => setFilterYear(y || currentYearKey)}
                  options={yearOptions}
                  placeholder={lang === 'bn' ? 'বছর...' : 'Year...'}
                />
              </div>
            )}

            {periodMode !== 'all' && (
              <button
                type="button"
                onClick={() => setPeriodMode('all')}
                className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সবসময় দেখুন' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Period Summary Bar when filtering by Day / Month / Year */}
        {periodMode !== 'all' && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="pt-2.5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>
                {periodMode === 'day'
                  ? lang === 'bn'
                    ? `${filterDay} তারিখে উপস্থিত ছিলেন: ${periodPresentWorkersCount} জন কর্মী`
                    : `${periodPresentWorkersCount} workers attended on ${filterDay}`
                  : periodMode === 'month'
                    ? lang === 'bn'
                      ? `${filterMonth} মাসে মোট উপস্থিতি রেকর্ড: ${filteredDuties.length}টি (${periodPresentWorkersCount} জন)`
                      : `${filteredDuties.length} duty shifts in ${filterMonth}`
                    : lang === 'bn'
                      ? `${filterYear} বছরে মোট উপস্থিতি রেকর্ড: ${filteredDuties.length}টি (${periodPresentWorkersCount} জন)`
                      : `${filteredDuties.length} duty shifts in ${filterYear}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                {lang === 'bn' ? 'সম্পন্ন জব:' : 'Completed:'} {completedJobs.length}
              </span>
              <span className="text-sky-600 dark:text-sky-400 font-bold">
                {lang === 'bn' ? 'আয়:' : 'In:'} ৳{totalIncome.toLocaleString()}
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-bold">
                {lang === 'bn' ? 'খরচ:' : 'Out:'} ৳{totalExpense.toLocaleString()}
              </span>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Row 1: 4 Smart 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Featured Hero Accent 3D Card (Total Jobs) */}
        <Tilt3DCard
          delay={0.05}
          maxTilt={5.5}
          onClick={() => navigate('jobs')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') navigate('jobs');
          }}
          className="group cursor-pointer rounded-3xl p-5 bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white flex flex-col justify-between min-h-[156px] shadow-[0_18px_36px_-18px_rgba(15,23,42,0.35)]"
        >
          <div className="flex items-center justify-between gap-2" style={{ transform: 'translateZ(12px)' }}>
            <span className="text-sm font-semibold text-white/90">
              {lang === 'bn' ? 'মোট জব' : 'Total Jobs'}
            </span>
            <span className="w-9 h-9 rounded-full bg-white text-slate-900 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-12 shadow-sm">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="my-2 text-4xl font-extrabold tracking-tight" style={{ transform: 'translateZ(18px)' }}>
            <AnimatedCounter3D value={totalJobsCount} />
          </div>

          <div className="text-[11px] text-white/85 flex items-center gap-1.5 font-medium" style={{ transform: 'translateZ(10px)' }}>
            <span className="font-mono tabular-nums">
              {periodMode === 'all' ? totalWorkers : periodPresentWorkersCount}{' '}
              {periodMode === 'all'
                ? lang === 'bn'
                  ? 'জন কর্মী'
                  : 'staff'
                : lang === 'bn'
                  ? 'জন উপস্থিত'
                  : 'attended'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeWorkersCount} {lang === 'bn' ? 'সক্রিয়' : 'active'}
            </span>
          </div>
        </Tilt3DCard>

        {/* Card 2: Completed Jobs */}
        <Tilt3DCard
          delay={0.09}
          maxTilt={5.5}
          onClick={() => navigate('jobs')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') navigate('jobs');
          }}
          className="group cursor-pointer rounded-3xl p-5 bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] flex flex-col justify-between min-h-[156px] shadow-[0_14px_28px_-16px_rgba(15,23,42,0.12)] transition-colors"
        >
          <div className="flex items-center justify-between gap-2" style={{ transform: 'translateZ(12px)' }}>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {lang === 'bn' ? 'সম্পন্ন জব' : 'Completed Jobs'}
            </span>
            <span className="w-9 h-9 rounded-full border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 group-hover:border-[var(--theme-accent)] group-hover:text-[var(--theme-accent-text)] group-hover:rotate-12 transition-all">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="my-2 text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight" style={{ transform: 'translateZ(18px)' }}>
            <AnimatedCounter3D value={completedJobs.length} />
          </div>

          <div className="text-[11px] text-[var(--theme-accent-text)] font-medium font-mono tabular-nums" style={{ transform: 'translateZ(10px)' }}>
            {completionPct}% {lang === 'bn' ? 'কাজ সফলভাবে সম্পন্ন' : 'overall completion rate'}
          </div>
        </Tilt3DCard>

        {/* Card 3: Running Jobs & Live Workers (Opens Live Workers Modal) */}
        <Tilt3DCard
          delay={0.13}
          maxTilt={5.5}
          onClick={() => {
            setSearchQuery('');
            setModalType('active');
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setSearchQuery('');
              setModalType('active');
            }
          }}
          className="group cursor-pointer rounded-3xl p-5 bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] flex flex-col justify-between min-h-[156px] shadow-[0_14px_28px_-16px_rgba(15,23,42,0.12)] transition-colors"
        >
          <div className="flex items-center justify-between gap-2" style={{ transform: 'translateZ(12px)' }}>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {lang === 'bn' ? 'চলমান কাজ' : 'Running Jobs'}
            </span>
            <span className="w-9 h-9 rounded-full border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 group-hover:border-[var(--theme-accent)] group-hover:text-[var(--theme-accent-text)] group-hover:rotate-12 transition-all">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="my-2 text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight" style={{ transform: 'translateZ(18px)' }}>
            <AnimatedCounter3D value={runningJobs.length} />
          </div>

          <div className="text-[11px] text-[var(--theme-accent-text)] font-medium flex items-center gap-1.5" style={{ transform: 'translateZ(10px)' }}>
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono tabular-nums">
              {onDutyLiveCount} {lang === 'bn' ? 'জন এখন লাইভ (দেখুন)' : 'staff live now'}
            </span>
          </div>
        </Tilt3DCard>

        {/* Card 4: Pending Approvals */}
        <Tilt3DCard
          delay={0.17}
          maxTilt={5.5}
          onClick={() => navigate('jobs')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') navigate('jobs');
          }}
          className="group cursor-pointer rounded-3xl p-5 bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] flex flex-col justify-between min-h-[156px] shadow-[0_14px_28px_-16px_rgba(15,23,42,0.12)] transition-colors"
        >
          <div className="flex items-center justify-between gap-2" style={{ transform: 'translateZ(12px)' }}>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {lang === 'bn' ? 'অপেক্ষমাণ জব' : 'Pending Requests'}
            </span>
            <span className="w-9 h-9 rounded-full border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 group-hover:border-[var(--theme-accent)] group-hover:text-[var(--theme-accent-text)] group-hover:rotate-12 transition-all">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="my-2 text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight" style={{ transform: 'translateZ(18px)' }}>
            <AnimatedCounter3D value={pendingJobsList.length} />
          </div>

          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium font-mono tabular-nums" style={{ transform: 'translateZ(10px)' }}>
            {pendingAccountsCount} {lang === 'bn' ? 'টি হিসাব অনুমোদন বাকি' : 'pending accounts'}
          </div>
        </Tilt3DCard>
      </div>

      {/* Dedicated Ranked Technician Leaderboard (Technicians Only — No Helpers) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.14 }}
        className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3.5 border-b border-[var(--theme-border)]">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-white flex flex-wrap items-center gap-2">
                <span>
                  {lang === 'bn'
                    ? 'সর্বোচ্চ জব সম্পন্নকারী টেকনিশিয়ান র‍্যাংকিং'
                    : 'Top Technicians Leaderboard'}
                </span>
                <span className="text-xs font-mono font-bold text-[var(--theme-accent-text)]">
                  · {technicianLeaderboard.list.length}{' '}
                  {lang === 'bn' ? 'জন টেকনিশিয়ান' : 'Technicians'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'bn'
                  ? 'শুধুমাত্র টেকনিশিয়ানদের সম্পন্ন করা জবের সংখ্যা অনুযায়ী সিরিয়াল (হেল্পার অন্তর্ভুক্ত নয়) — ক্লিক করে বিস্তারিত দেখুন।'
                  : 'Ranked highest to lowest by completed jobs (Technicians only). Click any technician for A–Z profile.'}
              </p>
            </div>
          </div>

          {/* Leaderboard Independent Calendar / Date / Month / Year Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
              {(
                [
                  { id: 'all', bn: 'সবসময়', en: 'All' },
                  { id: 'day', bn: 'তারিখ', en: 'Day' },
                  { id: 'month', bn: 'মাস', en: 'Month' },
                  { id: 'year', bn: 'বছর', en: 'Year' },
                ] as const
              ).map((m) => {
                const active = lbMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setLbMode(m.id)}
                    className={`relative px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="lbPeriodBg"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs border border-[var(--theme-border)]"
                      />
                    )}
                    <span className="relative z-10">{lang === 'bn' ? m.bn : m.en}</span>
                  </button>
                );
              })}
            </div>

            {lbMode === 'day' && (
              <>
                <button
                  type="button"
                  onClick={() => setLbDay(todayKey)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                    lbDay === todayKey
                      ? 'bg-[var(--theme-accent)] text-white border-transparent'
                      : 'bg-[var(--theme-muted)] border-[var(--theme-border)] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {lang === 'bn' ? 'আজ' : 'Today'}
                </button>
                <div className="w-44">
                  <AnimatedDatePicker
                    value={lbDay}
                    onChange={(d) => setLbDay(d || todayKey)}
                    placeholder={lang === 'bn' ? 'তারিখ...' : 'Pick date...'}
                  />
                </div>
              </>
            )}

            {lbMode === 'month' && (
              <div className="w-44">
                <AnimatedMonthPicker
                  value={lbMonth}
                  onChange={(m) => setLbMonth(m || currentMonthKey)}
                  placeholder={lang === 'bn' ? 'মাস...' : 'Pick month...'}
                />
              </div>
            )}

            {lbMode === 'year' && (
              <div className="w-32">
                <AnimatedSelect
                  value={lbYear}
                  onChange={(y) => setLbYear(y || currentYearKey)}
                  options={yearOptions}
                  placeholder={lang === 'bn' ? 'বছর...' : 'Year...'}
                />
              </div>
            )}
          </div>
        </div>

        {/* Technician Ranked Cards List */}
        {technicianLeaderboard.list.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {lang === 'bn'
              ? 'কোনো নিবন্ধিত টেকনিশিয়ান পাওয়া যায়নি।'
              : 'No registered technicians found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <AnimatePresence mode="popLayout">
              {technicianLeaderboard.list.map((entry, idx) => {
                const rank = idx + 1;
                const progressPct =
                  entry.completedCount > 0
                    ? Math.max(10, Math.round((entry.completedCount / technicianLeaderboard.maxCompleted) * 100))
                    : 0;

                const rankBadgeStyle =
                  rank === 1
                    ? 'bg-amber-500 text-white shadow-sm'
                    : rank === 2
                      ? 'bg-slate-400 text-white shadow-sm'
                      : rank === 3
                        ? 'bg-amber-700 text-white shadow-sm'
                        : 'bg-[var(--theme-muted)] text-slate-700 dark:text-slate-200 border border-[var(--theme-border)]';

                return (
                  <motion.div
                    key={entry.tech.userId}
                    layout
                    initial={{ opacity: 0, y: 12, rotateX: 6 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3, delay: Math.min(idx * 0.04, 0.28) }}
                    whileHover={{ y: -3, scale: 1.008 }}
                    onClick={() => onInspectUser?.(entry.tech.userId)}
                    style={{ transformPerspective: 900 }}
                    className={`cursor-pointer rounded-2xl p-4 border transition-all shadow-xs hover:shadow-md flex items-center justify-between gap-4 group ${
                      rank === 1 && entry.completedCount > 0
                        ? 'bg-[var(--theme-accent-soft)]/55 border-[var(--theme-accent)]/40 hover:border-[var(--theme-accent)]'
                        : 'bg-[var(--theme-muted)]/55 border-[var(--theme-border)] hover:border-[var(--theme-accent)]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {/* Rank Number */}
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold font-mono tabular-nums text-sm shrink-0 ${rankBadgeStyle}`}
                      >
                        {rank === 1 ? <Award className="w-4.5 h-4.5" /> : `#${rank}`}
                      </div>

                      {/* Large Technician Photo / Fallback Avatar */}
                      <div className="relative shrink-0">
                        {entry.photoUrl ? (
                          <img
                            src={entry.photoUrl}
                            alt={entry.tech.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-2xl object-cover ring-2 ring-[var(--theme-card)] shadow-sm"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-2xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center text-base font-extrabold ring-2 ring-[var(--theme-card)] shadow-sm">
                            {entry.tech.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>

                      {/* Large Name + Progress Bar + Metadata */}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm sm:text-base font-extrabold text-slate-950 dark:text-white truncate group-hover:text-[var(--theme-accent-text)] transition-colors">
                            {entry.tech.name}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0 text-[var(--theme-accent-text)]" />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          <span>
                            {lang === 'bn' ? `সিরিয়াল #${rank}` : `Rank #${rank}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.tech.phone}</span>
                          {entry.activeCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                {entry.activeCount} {lang === 'bn' ? 'চলমান' : 'active'}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Visual Progress Bar */}
                        <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progressPct}%` }}
                            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full rounded-full bg-[linear-gradient(90deg,var(--theme-hero-from),var(--theme-accent))]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Completed Jobs Score */}
                    <div className="text-right shrink-0 pl-2">
                      <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-[var(--theme-accent-text)] leading-none">
                        {entry.completedCount}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        <span>{lang === 'bn' ? 'টি সম্পন্ন' : 'Completed'}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      {/* Row 2: 7-Day Operations Analytics Chart + Reminders/Priority Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Operations Analytics */}
        <div className="lg:col-span-8">
          <Tilt3DCard
            delay={0.18}
            maxTilt={2.5}
            hoverLift={-2}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 flex flex-col justify-between shadow-xs"
          >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'bn' ? 'সাপ্তাহিক কাজের বিশ্লেষণ' : 'Operations Analytics'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {chartMetric === 'jobs'
                  ? lang === 'bn'
                    ? `গত ৭ দিনে মোট ${weeklyAnalytics.totalWeeklyJobs}টি জব`
                    : `${weeklyAnalytics.totalWeeklyJobs} jobs in last 7 days`
                  : lang === 'bn'
                    ? `গত ৭ দিনে অনুমোদিত ৳ ${weeklyAnalytics.totalWeeklyAmount.toLocaleString()}`
                    : `৳ ${weeklyAnalytics.totalWeeklyAmount.toLocaleString()} approved in last 7 days`}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--theme-muted)] text-xs">
              <button
                type="button"
                onClick={() => setChartMetric('jobs')}
                className={`px-3 py-1.5 rounded-full font-semibold transition-colors whitespace-nowrap ${
                  chartMetric === 'jobs'
                    ? 'bg-[var(--theme-card)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? 'জব' : 'Jobs'}
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('accounts')}
                className={`px-3 py-1.5 rounded-full font-semibold transition-colors whitespace-nowrap ${
                  chartMetric === 'accounts'
                    ? 'bg-[var(--theme-card)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? 'হিসাব (৳)' : 'Ledger (৳)'}
              </button>
            </div>
          </div>

          {/* 7 Capsule Bars */}
          <div className="mt-8 grid grid-cols-7 gap-3 sm:gap-5 items-end h-48 pt-6">
            {weeklyAnalytics.days.map((day, idx) => {
              const val = chartMetric === 'jobs' ? day.jobCount : day.amount;
              const isSelected = selectedDayIdx === idx;
              const heightPct =
                val > 0 ? Math.max(24, Math.round((val / weeklyAnalytics.maxVal) * 100)) : 32;
              const isPeak = val > 0 && val === weeklyAnalytics.maxVal;

              const barFillClass =
                val === 0
                  ? 'striped-emerald-bar border border-[var(--theme-border)]'
                  : isPeak
                    ? 'bg-[var(--theme-accent-strong)]'
                    : isSelected
                      ? 'bg-[var(--theme-accent)]'
                      : 'bg-[var(--theme-accent-bright)] opacity-90';

              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDayIdx(idx)}
                  className="h-full flex flex-col items-center justify-end gap-2 group focus:outline-none"
                >
                  <div className="relative w-full flex-1 flex items-end justify-center">
                    <AnimatePresence>
                      {isSelected && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                          style={{ bottom: `calc(${heightPct}% + 10px)` }}
                          className="absolute z-10 px-2 py-0.5 rounded-lg bg-[var(--theme-card)] border border-[var(--theme-border)] text-[10px] font-mono tabular-nums font-bold text-[var(--theme-accent-text)] whitespace-nowrap shadow-sm"
                        >
                          {chartMetric === 'jobs' ? `${val}` : `৳${val.toLocaleString()}`}
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <motion.div
                      initial={{ scaleY: 0, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      whileHover={{ scaleY: 1.05 }}
                      transition={{ duration: 0.48, delay: idx * 0.045, ease: [0.16, 1, 0.3, 1] }}
                      style={{ height: `${heightPct}%`, transformOrigin: 'bottom center' }}
                      className={`w-full max-w-[44px] rounded-full transition-colors duration-300 ${barFillClass} ${
                        isSelected
                          ? 'ring-2 ring-[var(--theme-accent)] ring-offset-2 ring-offset-[var(--theme-card)] shadow-md'
                          : 'group-hover:opacity-95'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      isSelected
                        ? 'text-[var(--theme-accent-text)]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
          </Tilt3DCard>
        </div>

        {/* Right: Priority Dispatch / Reminders Card */}
        <div className="lg:col-span-4">
          <Tilt3DCard
            delay={0.22}
            maxTilt={4}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 flex flex-col justify-between gap-5 shadow-xs"
          >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'bn' ? 'রিমাইন্ডার ও অগ্রাধিকার' : 'Reminders'}
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {todayDutyCount} {lang === 'bn' ? 'জন আজ ডিউটিতে' : 'on duty today'}
              </span>
            </div>

            {priorityReminderJob ? (
              <div className="mt-4 space-y-2">
                <div>
                  <JobIdBadge jobId={priorityReminderJob.jobId} lang={lang} variant="compact" />
                </div>
                <div className="text-lg font-extrabold text-[var(--theme-accent-text)] leading-snug">
                  {priorityReminderJob.customerName} —{' '}
                  {priorityReminderJob.serviceType.toUpperCase()}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {priorityReminderJob.address}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                    {priorityReminderJob.scheduledDate || todayKey}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {priorityReminderJob.assignedToName ||
                      (lang === 'bn' ? 'অ্যাসাইন বাকি' : 'Unassigned')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-1.5">
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'আজ সব কাজ আপডেটেড' : 'Schedule is Clear'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'নতুন গ্রাহক জব তৈরি করে টেকনিশিয়ানকে অ্যাসাইন করুন।'
                    : 'Assign new field service jobs to your technicians.'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(pendingJobsList.length > 0 ? 'jobs' : 'liveMap')}
            className="w-full py-3 px-4 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] hover:opacity-95 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap"
          >
            <Briefcase className="w-4 h-4" />
            <span>
              {pendingJobsList.length > 0
                ? lang === 'bn'
                  ? `পেন্ডিং জব দেখুন (${pendingJobsList.length})`
                  : `Review Pending (${pendingJobsList.length})`
                : lang === 'bn'
                  ? 'লাইভ ফ্লিট ম্যাপ খুলুন'
                  : 'Open Live Fleet Map'}
            </span>
          </button>
          </Tilt3DCard>
        </div>
      </div>

      {/* Row 3: Team Collaboration | Jobs Progress Arc | Finance & Field Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Team Collaboration */}
        <div className="lg:col-span-5">
          <Tilt3DCard
            delay={0.24}
            maxTilt={3}
            hoverLift={-2}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 space-y-4 shadow-xs"
          >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {lang === 'bn' ? 'টিম ও ফিল্ড কর্মী' : 'Team Collaboration'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setModalType('total');
                }}
                className="px-3 py-1.5 rounded-full border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
              >
                {lang === 'bn' ? `সব (${totalWorkers})` : `All (${totalWorkers})`}
              </button>
              <button
                type="button"
                onClick={() => navigate('workers')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent-soft)] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কর্মী' : 'Add'}</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--theme-border)]">
            {teamCollaborationRows.map(({ user, battery, taskSummary, currentJob, statusLabel, statusTone }) => (
              <div
                key={user.userId}
                onClick={() => onInspectUser?.(user.userId)}
                className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--theme-muted)]/50 px-2 -mx-2 rounded-xl transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-[var(--theme-border)]"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {user.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[var(--theme-accent-text)] transition-colors truncate">
                      {user.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {taskSummary}
                      {typeof battery === 'number' && (
                        <span className="font-mono"> · Bat {battery}%</span>
                      )}
                    </div>
                    {currentJob && (
                      <div className="mt-1">
                        <JobIdBadge jobId={currentJob.jobId} lang={lang} variant="compact" />
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 whitespace-nowrap ${statusTone}`}
                >
                  {statusLabel}
                </span>
              </div>
            ))}
            {teamCollaborationRows.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">
                {lang === 'bn'
                  ? 'জয় এজেন্টে এখনো কোনো কর্মী যুক্ত নেই।'
                  : 'No team members registered in Joy Agent yet.'}
              </div>
            )}
          </div>
          </Tilt3DCard>
        </div>

        {/* Middle: Jobs Progress Semi-Circle Donut */}
        <div className="lg:col-span-4">
          <Tilt3DCard
            delay={0.28}
            maxTilt={4}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 flex flex-col justify-between shadow-xs"
          >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              {lang === 'bn' ? 'কাজের অগ্রগতি' : 'Jobs Progress'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {totalJobsCount} {lang === 'bn' ? 'মোট' : 'total'}
            </span>
          </div>

          <div className="my-3 flex flex-col items-center justify-center">
            <div className="relative w-52 h-28 flex items-end justify-center">
              <svg viewBox="0 0 200 115" className="w-full h-full overflow-visible">
                <defs>
                  <pattern
                    id="pendingHatchPattern"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="#94A3B8"
                      strokeWidth="3.5"
                      strokeOpacity="0.4"
                    />
                  </pattern>
                </defs>
                <path
                  d="M 22 105 A 78 78 0 0 1 178 105"
                  fill="none"
                  stroke="url(#pendingHatchPattern)"
                  strokeWidth="24"
                  strokeLinecap="round"
                />
                {arcMath.runningDash > 0 && (
                  <motion.path
                    d="M 22 105 A 78 78 0 0 1 178 105"
                    fill="none"
                    stroke="var(--theme-accent-bright)"
                    strokeWidth="24"
                    strokeLinecap="round"
                    initial={{ strokeDasharray: `0 ${arcMath.arcLen}` }}
                    animate={{
                      strokeDasharray: `${arcMath.completedDash + arcMath.runningDash} ${arcMath.arcLen}`,
                    }}
                    transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
                {arcMath.completedDash > 0 && (
                  <motion.path
                    d="M 22 105 A 78 78 0 0 1 178 105"
                    fill="none"
                    stroke="var(--theme-accent-strong)"
                    strokeWidth="24"
                    strokeLinecap="round"
                    initial={{ strokeDasharray: `0 ${arcMath.arcLen}` }}
                    animate={{ strokeDasharray: `${arcMath.completedDash} ${arcMath.arcLen}` }}
                    transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </svg>

              <div className="absolute bottom-1 text-center">
                <div className="text-3xl font-extrabold text-slate-950 dark:text-white leading-none">
                  <AnimatedCounter3D value={completionPct} suffix="%" />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'bn' ? 'জব সম্পন্ন' : 'Jobs Ended'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--theme-border)] text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--theme-accent-strong)] shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {lang === 'bn' ? 'সম্পন্ন' : 'Completed'} ({completedJobs.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--theme-accent-bright)] shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {lang === 'bn' ? 'চলমান' : 'Running'} ({runningJobs.length})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400/70 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {lang === 'bn' ? 'বাকি' : 'Pending'} ({pendingJobsList.length})
              </span>
            </div>
          </div>
          </Tilt3DCard>
        </div>

        {/* Right: Dark Theme-Synced Finance & Field Summary 3D Widget */}
        <div className="lg:col-span-3">
          <Tilt3DCard
            delay={0.32}
            maxTilt={5.5}
            className="h-full relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-panel-from),var(--theme-panel-via),var(--theme-panel-to))] text-white p-6 flex flex-col justify-between gap-4 shadow-[0_20px_40px_-20px_rgba(15,23,42,0.45)]"
          >
          <div className="absolute -right-2 -bottom-2 pointer-events-none opacity-85">
            <FloatingIsoCube3D size={42} accent="theme" />
          </div>
          <div className="relative z-10 space-y-1" style={{ transform: 'translateZ(14px)' }}>
            <div className="text-xs font-semibold text-white/80">
              {lang === 'bn' ? 'অনুমোদিত খরচ (লেজার)' : 'Approved Expenses'}
            </div>
            <div className="text-3xl font-extrabold tracking-tight">
              <AnimatedCounter3D value={totalExpense} prefix="৳ " />
            </div>
            <div className="text-[11px] text-white/75 font-mono tabular-nums pt-1">
              {lang === 'bn' ? 'মোট আয়:' : 'Income:'} ৳ {totalIncome.toLocaleString()}
              {totalSalaryDue > 0 && ` · Due ৳${totalSalaryDue.toLocaleString()}`}
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 pt-2" style={{ transform: 'translateZ(16px)' }}>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => navigate('accounts')}
              className="flex-1 py-2.5 px-3 rounded-full bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'হিসাব দেখুন' : 'Ledger'}</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => navigate('salaries')}
              className="py-2.5 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {lang === 'bn' ? 'বেতন' : 'Salary'}
            </motion.button>
          </div>
          </Tilt3DCard>
        </div>
      </div>

      {/* Row 4: Recent Jobs & Admin Users Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Job Requests */}
        <div className="lg:col-span-6">
          <Tilt3DCard
            delay={0.34}
            maxTilt={2.5}
            hoverLift={-2}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 space-y-4 shadow-xs"
          >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'সাম্প্রতিক জব তালিকা' : 'Recent Job Requests'}</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate('jobs')}
              className="text-xs font-semibold text-[var(--theme-accent-text)] hover:underline whitespace-nowrap"
            >
              {lang === 'bn' ? `সব দেখুন (${filteredJobs.length})` : `View All (${filteredJobs.length})`}
            </button>
          </div>

          <div className="divide-y divide-[var(--theme-border)]">
            {filteredJobs.slice(0, 5).map((job) => (
              <div
                key={job.id}
                className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {job.customerName}
                    </span>
                    <JobIdBadge jobId={job.jobId} lang={lang} variant="compact" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {job.address} ·{' '}
                    <span className="font-semibold text-[var(--theme-accent-text)] uppercase">
                      {job.serviceType}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                    job.status === 'completed'
                      ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                      : job.status === 'pending_approval'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-[var(--theme-muted)] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {job.status}
                </span>
              </div>
            ))}
            {filteredJobs.length === 0 && (
              <div className="text-xs text-slate-400 py-8 text-center">
                {lang === 'bn' ? 'কোনো জব পাওয়া যায়নি।' : 'No job requests found.'}
              </div>
            )}
          </div>
          </Tilt3DCard>
        </div>

        {/* Admin Directory from Joy Agent */}
        <div className="lg:col-span-6">
          <Tilt3DCard
            delay={0.38}
            maxTilt={2.5}
            hoverLift={-2}
            className="h-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 space-y-4 shadow-xs"
          >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
            <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>
                {lang === 'bn' ? 'অ্যাডমিন অ্যাকাউন্ট তালিকা' : 'Admin Access Directory'}
              </span>
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {userAdmins.length} {lang === 'bn' ? 'জন' : 'admins'}
            </span>
          </div>

          <div className="divide-y divide-[var(--theme-border)]">
            {userAdmins.slice(0, 5).map((adm) => {
              const isSelf = currentAdmin?.userNumber === adm.userNumber;
              return (
                <div
                  key={adm.id || adm.userNumber}
                  className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[var(--theme-muted)] text-slate-800 dark:text-slate-100 flex items-center justify-center text-xs font-bold shrink-0">
                      {adm.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {adm.name}
                        {isSelf && (
                          <span className="text-[var(--theme-accent-text)] font-semibold">
                            {' '}
                            ({lang === 'bn' ? 'আপনি' : 'You'})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {adm.userNumber} · {adm.loginCount || 0}x login
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                        adm.isApproved
                          ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {adm.isApproved
                        ? lang === 'bn'
                          ? 'অনুমোদিত'
                          : 'Approved'
                        : lang === 'bn'
                          ? 'অপেক্ষমাণ'
                          : 'Pending'}
                    </span>
                  </div>
                </div>
              );
            })}
            {userAdmins.length === 0 && (
              <div className="text-xs text-slate-400 py-8 text-center">
                {lang === 'bn'
                  ? 'এখনো কোনো অ্যাডমিন রেকর্ড নেই।'
                  : 'No admin accounts recorded yet.'}
              </div>
            )}
          </div>
          </Tilt3DCard>
        </div>
      </div>

      {/* Interactive Drill-down Modal for Total / Live Workers */}
      <AnimatePresence>
        {modalType !== 'none' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalType('none')}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, rotateX: 8, y: 12 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformPerspective: 1000 }}
              className="relative z-10 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            >
            <div className="px-6 py-4 border-b border-[var(--theme-border)] flex items-center justify-between bg-[var(--theme-sidebar)]">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]">
                  {modalType === 'total' ? (
                    <Users className="w-5 h-5" />
                  ) : (
                    <Radio className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {modalType === 'total'
                      ? lang === 'bn'
                        ? `মোট নিবন্ধিত কর্মী (${totalWorkers})`
                        : `Total Registered Workers (${totalWorkers})`
                      : lang === 'bn'
                        ? `বর্তমানে লাইভ কর্মী (${onDutyLiveCount})`
                        : `Currently Live Workers (${onDutyLiveCount})`}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {modalType === 'total'
                      ? lang === 'bn'
                        ? 'জয় এজেন্টে সংরক্ষিত সকল ফিল্ড টেকনিশিয়ান ও হেল্পার'
                        : 'All field technicians & helpers in Joy Agent'
                      : lang === 'bn'
                        ? 'গত ৩ মিনিটে লাইভ জিপিএস আপডেট পাঠানো কর্মী'
                        : 'Transmitting live GPS updates within last 3 minutes'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalType('none')}
                className="p-2 rounded-full hover:bg-[var(--theme-muted)] text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-[var(--theme-border)]">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    lang === 'bn' ? 'কর্মী খুঁজুন (নাম বা ফোন)...' : 'Search worker by name or phone...'
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-muted)] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 divide-y divide-[var(--theme-border)]">
              {modalType === 'total' &&
                filteredUsersModal.map((u) => (
                  <div
                    key={u.userId}
                    onClick={() => {
                      setModalType('none');
                      onInspectUser?.(u.userId);
                    }}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--theme-muted)]/50 px-2 -mx-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {u.photoUrl ? (
                        <img src={u.photoUrl} alt={u.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[var(--theme-muted)] text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-xs shrink-0">
                          {u.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {u.name}
                          <span className="text-xs font-normal text-slate-500">
                            {' '}
                            · {u.role} · {u.active ? 'Active' : 'Suspended'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">
                          {u.phone} · Salary: ৳ {u.baseSalary?.toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-[var(--theme-accent-text)] shrink-0">
                      {lang === 'bn' ? 'প্রোফাইল →' : 'Details →'}
                    </div>
                  </div>
                ))}

              {modalType === 'active' &&
                filteredActiveModal.map((l) => {
                  const timeAgo = formatTimeAgo(l.ts);
                  return (
                    <div
                      key={l.userId}
                      onClick={() => {
                        setModalType('none');
                        onInspectUser?.(l.userId);
                      }}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--theme-muted)]/50 px-2 -mx-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--theme-accent)] text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {l.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {l.name} ·{' '}
                            <span className="text-xs font-mono text-[var(--theme-accent-text)]">
                              {timeAgo}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono">
                            {l.phone} · Bat: {l.bat ?? 100}%
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs text-slate-700 dark:text-slate-300 shrink-0">
                        <div>
                          {Number(l.lat).toFixed(4)}, {Number(l.lng).toFixed(4)}
                        </div>
                      </div>
                    </div>
                  );
                })}

              {modalType === 'total' && filteredUsersModal.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400">
                  {lang === 'bn' ? 'কোনো কর্মী পাওয়া যায়নি।' : 'No workers found.'}
                </div>
              )}

              {modalType === 'active' && filteredActiveModal.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'এই মুহূর্তে কোনো কর্মী লাইভ সিগন্যাল পাঠাচ্ছেন না।'
                    : 'No active workers transmitting live telemetry right now.'}
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[var(--theme-border)] bg-[var(--theme-sidebar)] flex justify-end gap-2">
              {modalType === 'active' && (
                <button
                  type="button"
                  onClick={() => {
                    setModalType('none');
                    navigate('liveMap');
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--theme-accent)] text-white text-xs font-semibold"
                >
                  {lang === 'bn' ? 'লাইভ ম্যাপ দেখুন' : 'Open Live Map'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setModalType('none')}
                className="px-4 py-2 rounded-full border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
