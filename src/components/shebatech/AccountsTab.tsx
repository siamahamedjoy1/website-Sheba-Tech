import React, { useState, useMemo, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  Wallet,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  TrendingDown,
  Car,
  Utensils,
  Package,
  Layers,
  LayoutGrid,
  List,
  Download,
  Phone,
  Calendar,
  UserCheck,
  X,
  Check,
  ChevronRight,
  RotateCcw,
  FileText,
  Users,
} from 'lucide-react';
import { AnimatedMonthPicker } from '../AnimatedMonthPicker';
import { AnimatedSelect } from '../AnimatedSelect';
import {
  ShebaTechAccount,
  ShebaTechUser,
  AccountStatus,
  AccountCategory,
} from '../../types/shebatech';
import { updateAccount, deleteAccountDoc } from '../../firebase/shebatechService';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface AccountsTabProps {
  lang: 'bn' | 'en';
  accounts: ShebaTechAccount[];
  users: ShebaTechUser[];
  onInspectUser?: (userId: string) => void;
}

type ViewMode = 'cards' | 'table';
type TypeFilter = 'all' | 'income' | 'expense';
type StatusFilter = 'all' | 'pending' | 'accepted' | 'rejected';

function AnimatedTaka({ value }: { value: number }) {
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

function toBanglaDigits(str: string): string {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return str.replace(/[0-9]/g, (d) => bn[parseInt(d, 10)]);
}

function getTimeMillis(ts: any): number {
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
      const num = Number(ts);
      if (!isNaN(num) && num > 0) return num < 10000000000 ? num * 1000 : num;
    }
  } catch {
    return 0;
  }
  return 0;
}

interface AccountTimeInfo {
  timeStr: string;
  dateStr: string;
  hasTime: boolean;
  fullDateLabel: string;
}

function formatAccountTime(acc: ShebaTechAccount, lang: 'bn' | 'en'): AccountTimeInfo {
  const rawTs = (acc as any).createdAt || (acc as any).timestamp || (acc as any).requestedAt;
  const ms = getTimeMillis(rawTs);

  let timeStr = '';
  let hasTime = false;

  if (ms > 0) {
    try {
      const d = new Date(ms);
      timeStr = d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      hasTime = true;
    } catch {
      // ignore
    }
  }

  if (!timeStr && acc.time && typeof acc.time === 'string') {
    const raw = acc.time.trim();
    if (raw) {
      const match24 = raw.match(/^([01]?[0-9]|2[0-3]):([0-5][0-9])(:[0-5][0-9])?$/);
      if (match24) {
        let h = parseInt(match24[1], 10);
        const m = match24[2];
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        const hStr = h < 10 ? `0${h}` : `${h}`;
        const formatted12 = `${hStr}:${m} ${ampm}`;
        timeStr = lang === 'bn' ? toBanglaDigits(formatted12) : formatted12;
      } else {
        timeStr = lang === 'bn' ? toBanglaDigits(raw) : raw;
      }
      hasTime = true;
    }
  }

  const dateStr = acc.date || (ms > 0 ? new Date(ms).toISOString().slice(0, 10) : '');
  const fullDateLabel = hasTime
    ? `${dateStr ? `${dateStr} · ` : ''}${timeStr}`
    : dateStr;

  return { timeStr, dateStr, hasTime, fullDateLabel };
}

function getCategoryMeta(cat: AccountCategory | string, lang: 'bn' | 'en') {
  switch (cat) {
    case 'transport':
      return {
        label: lang === 'bn' ? 'যাতায়াত' : 'Transport',
        Icon: Car,
        tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
        barColor: 'bg-sky-500',
      };
    case 'snacks':
      return {
        label: lang === 'bn' ? 'নাস্তা / খাবার' : 'Snacks & Meals',
        Icon: Utensils,
        tint: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
        barColor: 'bg-amber-500',
      };
    case 'material':
      return {
        label: lang === 'bn' ? 'মালামাল / যন্ত্রাংশ' : 'Materials',
        Icon: Package,
        tint: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
        barColor: 'bg-indigo-500',
      };
    default:
      return {
        label: lang === 'bn' ? 'অন্যান্য' : 'Other',
        Icon: Layers,
        tint: 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]',
        barColor: 'bg-[var(--theme-accent)]',
      };
  }
}

function getStatusMeta(status: AccountStatus, lang: 'bn' | 'en') {
  if (status === 'accepted') {
    return {
      label: lang === 'bn' ? 'অনুমোদিত' : 'Accepted',
      Icon: CheckCircle2,
      tone: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    };
  }
  if (status === 'rejected') {
    return {
      label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected',
      Icon: XCircle,
      tone: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
    };
  }
  return {
    label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending',
    Icon: Clock,
    tone: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  };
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

  const initials = (name || 'U')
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

export function AccountsTab({ lang, accounts, users, onInspectUser }: AccountsTabProps) {
  const [filterMonth, setFilterMonth] = useState('');
  const [filterWorker, setFilterWorker] = useState('');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [filterType, setFilterType] = useState<TypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const [selectedAccount, setSelectedAccount] = useState<ShebaTechAccount | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  const showToast = (text: string, tone: 'success' | 'danger' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Fast user lookup map by userId and fallback normalized name
  const userLookup = useMemo(() => {
    const byId = new Map<string, ShebaTechUser>();
    const byName = new Map<string, ShebaTechUser>();
    users.forEach((u) => {
      if (u.userId) byId.set(u.userId, u);
      if (u.name) byName.set(u.name.trim().toLowerCase(), u);
    });
    return { byId, byName };
  }, [users]);

  const resolveWorker = (acc: ShebaTechAccount) => {
    const byId = acc.userId ? userLookup.byId.get(acc.userId) : undefined;
    const byName =
      !byId && acc.userName
        ? userLookup.byName.get(acc.userName.trim().toLowerCase())
        : undefined;
    const matched = byId || byName;
    const rawUser = matched as unknown as Record<string, unknown> | undefined;
    const rawExtra = acc as unknown as Record<string, unknown>;
    const resolvedPhoto =
      matched?.photoUrl ||
      (typeof rawUser?.avatarUrl === 'string' ? rawUser.avatarUrl : undefined) ||
      (typeof rawUser?.photo === 'string' ? rawUser.photo : undefined) ||
      (typeof rawExtra.photoUrl === 'string'
        ? rawExtra.photoUrl
        : typeof rawExtra.userPhoto === 'string'
          ? rawExtra.userPhoto
          : undefined);

    return {
      user: matched,
      name: matched?.name || acc.userName || (lang === 'bn' ? 'অজানা কর্মী' : 'Unknown Worker'),
      photoUrl: resolvedPhoto,
      phone: matched?.phone || '',
      role: matched?.role || 'technician',
      active: matched?.active ?? true,
    };
  };

  // Sort accounts newest first
  const sortedAccounts = useMemo(() => {
    return [...accounts].sort((a, b) => {
      const msB =
        getTimeMillis(b.createdAt) ||
        (b.date ? new Date(b.time ? `${b.date} ${b.time}` : b.date).getTime() : 0);
      const msA =
        getTimeMillis(a.createdAt) ||
        (a.date ? new Date(a.time ? `${a.date} ${a.time}` : a.date).getTime() : 0);
      return msB - msA;
    });
  }, [accounts]);

  // Contributor profiles derived from accounts + users
  const contributorSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        userId: string;
        name: string;
        photoUrl?: string;
        role: string;
        phone: string;
        count: number;
        pendingCount: number;
        totalIncome: number;
        totalExpense: number;
      }
    >();

    sortedAccounts.forEach((acc) => {
      if (filterMonth && acc.month !== filterMonth) return;
      const resolved = resolveWorker(acc);
      const key = acc.userId || resolved.name;
      const existing = map.get(key) || {
        key,
        userId: acc.userId || key,
        name: resolved.name,
        photoUrl: resolved.photoUrl,
        role: resolved.role,
        phone: resolved.phone,
        count: 0,
        pendingCount: 0,
        totalIncome: 0,
        totalExpense: 0,
      };
      existing.count += 1;
      if (acc.status === 'pending') existing.pendingCount += 1;
      const amt = Number(acc.amount || 0);
      if (acc.type === 'income') existing.totalIncome += amt;
      else existing.totalExpense += amt;
      map.set(key, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [sortedAccounts, filterMonth, userLookup, lang]);

  // Filtered list
  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedAccounts.filter((a) => {
      if (filterMonth && a.month !== filterMonth) return false;
      if (filterWorker && a.userId !== filterWorker && a.userName !== filterWorker) return false;
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (filterType !== 'all' && a.type !== filterType) return false;
      if (q) {
        const w = resolveWorker(a);
        const hay = `${w.name} ${w.phone} ${a.note || ''} ${a.category || ''} ${a.toAdminName || ''} ${a.date || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedAccounts, filterMonth, filterWorker, filterStatus, filterType, searchQuery, userLookup, lang]);

  // Counts for status tabs (scoped by month, worker, type, search)
  const statusCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = sortedAccounts.filter((a) => {
      if (filterMonth && a.month !== filterMonth) return false;
      if (filterWorker && a.userId !== filterWorker && a.userName !== filterWorker) return false;
      if (filterType !== 'all' && a.type !== filterType) return false;
      if (q) {
        const w = resolveWorker(a);
        const hay = `${w.name} ${w.phone} ${a.note || ''} ${a.category || ''} ${a.toAdminName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return {
      all: base.length,
      pending: base.filter((x) => x.status === 'pending').length,
      accepted: base.filter((x) => x.status === 'accepted').length,
      rejected: base.filter((x) => x.status === 'rejected').length,
    };
  }, [sortedAccounts, filterMonth, filterWorker, filterType, searchQuery, userLookup, lang]);

  // Financial aggregates
  const metrics = useMemo(() => {
    const acceptedIncome = filteredAccounts
      .filter((a) => a.type === 'income' && a.status === 'accepted')
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const acceptedExpense = filteredAccounts
      .filter((a) => a.type === 'expense' && a.status === 'accepted')
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const pendingTotal = filteredAccounts
      .filter((a) => a.status === 'pending')
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const pendingItems = filteredAccounts.filter((a) => a.status === 'pending').length;

    const categoryTotals: Record<string, number> = {
      transport: 0,
      snacks: 0,
      material: 0,
      other: 0,
    };
    filteredAccounts
      .filter((a) => a.type === 'expense' && a.status !== 'rejected')
      .forEach((a) => {
        const key = a.category in categoryTotals ? a.category : 'other';
        categoryTotals[key] += Number(a.amount || 0);
      });

    const totalCatExpense = Object.values(categoryTotals).reduce((s, v) => s + v, 0) || 1;

    return {
      acceptedIncome,
      acceptedExpense,
      netBalance: acceptedIncome - acceptedExpense,
      pendingTotal,
      pendingItems,
      categoryTotals,
      totalCatExpense,
    };
  }, [filteredAccounts]);

  const handleStatusChange = async (
    acc: ShebaTechAccount,
    status: AccountStatus,
    rejectionReason?: string
  ) => {
    if (!acc.id) return;
    setBusyId(acc.id);
    try {
      const patch: Partial<ShebaTechAccount> = { status };
      if (status === 'rejected') {
        patch.rejectionReason = rejectionReason?.trim() || (lang === 'bn' ? 'অ্যাডমিন কর্তৃক বাতিল' : 'Rejected by admin');
      } else {
        patch.rejectionReason = '';
      }
      await updateAccount(acc.id, patch);
      if (selectedAccount?.id === acc.id) {
        setSelectedAccount({ ...acc, ...patch });
      }
      setRejectingId(null);
      setRejectReasonText('');
      showToast(
        status === 'accepted'
          ? lang === 'bn'
            ? 'হিসাবটি অনুমোদন করা হয়েছে'
            : 'Ledger entry accepted'
          : status === 'rejected'
            ? lang === 'bn'
              ? 'হিসাবটি প্রত্যাখ্যান করা হয়েছে'
              : 'Ledger entry rejected'
            : lang === 'bn'
              ? 'অবস্থা পেন্ডিং করা হয়েছে'
              : 'Moved back to pending',
        status === 'rejected' ? 'danger' : 'success'
      );
    } catch {
      showToast(
        lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে' : 'Failed to update entry',
        'danger'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirmed = async (id?: string) => {
    if (!id) return;
    setBusyId(id);
    try {
      await deleteAccountDoc(id);
      if (selectedAccount?.id === id) setSelectedAccount(null);
      setConfirmDeleteId(null);
      showToast(lang === 'bn' ? 'হিসাব এন্ট্রি মুছে ফেলা হয়েছে' : 'Entry deleted', 'danger');
    } catch {
      showToast(lang === 'bn' ? 'মুছে ফেলতে সমস্যা হয়েছে' : 'Failed to delete', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Worker',
      'Phone',
      'Date',
      'Request Time',
      'Month',
      'Type',
      'Category',
      'Amount',
      'Status',
      'Note',
    ];
    const rows = filteredAccounts.map((acc) => {
      const w = resolveWorker(acc);
      const timeInfo = formatAccountTime(acc, lang);
      return [
        w.name,
        w.phone,
        acc.date,
        timeInfo.timeStr || '',
        acc.month,
        acc.type,
        acc.category,
        String(acc.amount || 0),
        acc.status,
        (acc.note || '').replace(/"/g, '""'),
      ]
        .map((cell) => `"${cell}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `accounts-ledger-${filterMonth || 'all'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(lang === 'bn' ? 'CSV ফাইল ডাউনলোড হয়েছে' : 'CSV exported');
  };

  const selectedWorkerInfo = selectedAccount ? resolveWorker(selectedAccount) : null;
  const selectedWorkerStats = useMemo(() => {
    if (!selectedAccount) return null;
    const entries = accounts.filter(
      (a) =>
        (selectedAccount.userId && a.userId === selectedAccount.userId) ||
        a.userName === selectedAccount.userName
    );
    return {
      totalCount: entries.length,
      income: entries
        .filter((e) => e.type === 'income' && e.status === 'accepted')
        .reduce((s, e) => s + Number(e.amount || 0), 0),
      expense: entries
        .filter((e) => e.type === 'expense' && e.status === 'accepted')
        .reduce((s, e) => s + Number(e.amount || 0), 0),
    };
  }, [selectedAccount, accounts]);

  const hasActiveFilters = Boolean(
    filterMonth || filterWorker || filterStatus !== 'all' || filterType !== 'all' || searchQuery.trim()
  );

  const resetAllFilters = () => {
    setFilterMonth('');
    setFilterWorker('');
    setFilterStatus('all');
    setFilterType('all');
    setSearchQuery('');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* Header Row */}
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
                {lang === 'bn' ? 'হিসাব ও অর্থ লেজার' : 'Accounts & Expense Ledger'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'bn'
                  ? 'কর্মীদের দাখিলকৃত প্রতিটি আয়-ব্যয়, নাম ও প্রোফাইল ছবিসহ রিয়েল-টাইম যাচাই ও অনুমোদন করুন।'
                  : 'Inspect and approve field worker income & expenses with contributor profiles in real time.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {metrics.pendingItems > 0 && filterStatus !== 'pending' && (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => setFilterStatus('pending')}
                className="px-4 py-2 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-500/20"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {lang === 'bn'
                    ? `${metrics.pendingItems}টি অপেক্ষমাণ দেখুন`
                    : `Review ${metrics.pendingItems} Pending`}
                </span>
              </motion.button>
            )}

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-full bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Animated FinTech Bento KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Primary Hero Net Balance */}
          <Tilt3DCard
            delay={0.03}
            maxTilt={5.5}
            className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-5 flex flex-col justify-between min-h-[156px] group h-full shadow-lg"
          >
            <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none transition-transform duration-500 group-hover:scale-125" />
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold text-white/85">
                {lang === 'bn' ? 'নিট অনুমোদিত ব্যালেন্স' : 'Net Approved Balance'}
              </span>
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Wallet className="w-4 h-4 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-3">
              <div className="text-3xl font-extrabold tracking-tight leading-none">
                {metrics.netBalance < 0 ? '-' : ''}৳ <AnimatedTaka value={Math.abs(metrics.netBalance)} />
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-[11px] text-white/80 font-mono tabular-nums">
                <span>
                  {filteredAccounts.length} {lang === 'bn' ? 'টি হিসাব' : 'entries'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {contributorSummaries.length} {lang === 'bn' ? 'জন কর্মী' : 'staff'}
                </span>
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 2: Total Accepted Income */}
          <Tilt3DCard
            delay={0.08}
            maxTilt={5.5}
            onClick={() => setFilterType(filterType === 'income' ? 'all' : 'income')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[156px] h-full transition-colors ${
              filterType === 'income'
                ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                : 'border-[var(--theme-border)] hover:border-emerald-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট আয় / জমা' : 'Approved Income'}
              </span>
              <span className="w-8 h-8 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight leading-none">
                +৳ <AnimatedTaka value={metrics.acceptedIncome} />
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-[var(--theme-muted)] overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX:
                      metrics.acceptedIncome + metrics.acceptedExpense > 0
                        ? metrics.acceptedIncome / (metrics.acceptedIncome + metrics.acceptedExpense)
                        : 0,
                  }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full bg-emerald-500 rounded-full"
                />
              </div>
              <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ফিল্টার করতে ক্লিক করুন' : 'Click to filter income'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 3: Total Accepted Expense + Category Bars */}
          <Tilt3DCard
            delay={0.13}
            maxTilt={5.5}
            onClick={() => setFilterType(filterType === 'expense' ? 'all' : 'expense')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[156px] h-full transition-colors ${
              filterType === 'expense'
                ? 'border-rose-500 ring-1 ring-rose-500/30'
                : 'border-[var(--theme-border)] hover:border-rose-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট অনুমোদিত খরচ' : 'Approved Expense'}
              </span>
              <span className="w-8 h-8 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight leading-none">
                -৳ <AnimatedTaka value={metrics.acceptedExpense} />
              </div>
              {/* Multi-segment animated category bar */}
              <div className="mt-3 flex h-1.5 w-full rounded-full overflow-hidden bg-[var(--theme-muted)] gap-0.5">
                {(['transport', 'snacks', 'material', 'other'] as const).map((catKey) => {
                  const ratio = metrics.categoryTotals[catKey] / metrics.totalCatExpense;
                  const meta = getCategoryMeta(catKey, lang);
                  if (ratio <= 0.01) return null;
                  return (
                    <motion.div
                      key={catKey}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.6 }}
                      style={{ width: `${Math.round(ratio * 100)}%`, transformOrigin: 'left' }}
                      className={`h-full ${meta.barColor}`}
                      title={`${meta.label}: ৳${metrics.categoryTotals[catKey].toLocaleString()}`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'খরচ ফিল্টার করতে ক্লিক করুন' : 'Click to filter expense'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 4: Pending Review Queue */}
          <Tilt3DCard
            delay={0.18}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'pending' ? 'all' : 'pending')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[156px] h-full transition-colors ${
              filterStatus === 'pending'
                ? 'border-amber-500 ring-1 ring-amber-500/30'
                : 'border-[var(--theme-border)] hover:border-amber-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'অপেক্ষমাণ অনুমোদন' : 'Pending Review'}
              </span>
              <span className="w-8 h-8 rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-none">
                  <AnimatedTaka value={metrics.pendingItems} />
                </span>
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {lang === 'bn' ? 'টি রিকোয়েস্ট' : 'pending'}
                </span>
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ৳ {metrics.pendingTotal.toLocaleString()} {lang === 'bn' ? 'যাচাই বাকি' : 'awaiting review'}
              </div>
            </div>
          </Tilt3DCard>
        </div>

        {/* Interactive Worker Contributors Strip (Shows User Name + Photo!) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                {lang === 'bn'
                  ? 'হিসাব প্রদানকারী কর্মীবৃন্দ (ছবি ও নাম)'
                  : 'Submitting Staff Members'}
              </h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {contributorSummaries.length} {lang === 'bn' ? 'জন হিসাব দিয়েছেন' : 'contributors'}
            </span>
          </div>

          <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 pt-0.5">
            {/* All Contributors Button */}
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => setFilterWorker('')}
              className={`relative shrink-0 min-w-[140px] rounded-2xl p-3 text-left transition-colors border ${
                filterWorker === ''
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                  : 'border-[var(--theme-border)] bg-[var(--theme-muted)] hover:border-[var(--theme-accent)]/50'
              }`}
            >
              {filterWorker === '' && (
                <motion.div
                  layoutId="activeContributorRing"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-2xl ring-2 ring-[var(--theme-accent)] pointer-events-none"
                />
              )}
              <div className="relative z-10 flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-950 dark:text-white whitespace-nowrap">
                    {lang === 'bn' ? 'সব কর্মী' : 'All Staff'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {accounts.length} {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'}
                  </div>
                </div>
              </div>
            </motion.button>

            {contributorSummaries.map((c) => {
              const isSelected = filterWorker === c.userId || filterWorker === c.name;
              return (
                <motion.button
                  key={c.key}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={() => setFilterWorker(isSelected ? '' : c.userId)}
                  className={`relative shrink-0 min-w-[200px] max-w-[240px] rounded-2xl p-3 text-left transition-colors border ${
                    isSelected
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-muted)]/70 hover:border-[var(--theme-accent)]/50'
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="activeContributorRing"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-2xl ring-2 ring-[var(--theme-accent)] pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    <WorkerAvatar
                      name={c.name}
                      photoUrl={c.photoUrl}
                      sizeClass="w-10 h-10"
                      textClass="text-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1">
                        <span>
                          {c.role === 'helper'
                            ? lang === 'bn'
                              ? 'হেল্পার'
                              : 'Helper'
                            : lang === 'bn'
                              ? 'টেকনিশিয়ান'
                              : 'Tech'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{c.count}</span>
                        {c.pendingCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-600 dark:text-amber-400 font-semibold font-mono tabular-nums">
                              {c.pendingCount} {lang === 'bn' ? 'বাকি' : 'pend'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>

        {/* Smart Toolbar: Animated Status Tabs + Type Tabs + Search + Month + View Toggle */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.24 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 space-y-3"
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Status Filter Segmented Bar with sliding layoutId */}
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)] overflow-x-auto">
              {(
                [
                  { id: 'all', bn: 'সবগুলো', en: 'All', count: statusCounts.all },
                  { id: 'pending', bn: 'অপেক্ষমাণ', en: 'Pending', count: statusCounts.pending },
                  { id: 'accepted', bn: 'অনুমোদিত', en: 'Accepted', count: statusCounts.accepted },
                  { id: 'rejected', bn: 'প্রত্যাখ্যাত', en: 'Rejected', count: statusCounts.rejected },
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
                        layoutId="accountsStatusTabBg"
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

            {/* Right Controls: Search + Month + Type + View Toggle */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Live Search */}
              <div className="relative flex-1 sm:flex-initial min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'bn' ? 'নাম, ফোন বা নোট খুঁজুন...' : 'Search name, phone, note...'}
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

              {/* Type Segmented */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
                {(
                  [
                    { id: 'all', bn: 'সব', en: 'All' },
                    { id: 'income', bn: 'আয়', en: 'Income' },
                    { id: 'expense', bn: 'খরচ', en: 'Expense' },
                  ] as const
                ).map((t) => {
                  const active = filterType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilterType(t.id)}
                      className={`relative px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="accountsTypeTabBg"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{lang === 'bn' ? t.bn : t.en}</span>
                    </button>
                  );
                })}
              </div>

              {/* Month Picker */}
              <div className="w-48">
                <AnimatedMonthPicker
                  value={filterMonth}
                  onChange={setFilterMonth}
                  placeholder="Filter month..."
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
                  aria-label="Smart card view"
                >
                  {viewMode === 'cards' && (
                    <motion.span
                      layoutId="accountsViewToggleBg"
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
                      layoutId="accountsViewToggleBg"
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
                  onClick={resetAllFilters}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
                </motion.button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Main Animated Feed: Smart Cards View OR Compact Table View */}
        <AnimatePresence mode="wait">
          {filteredAccounts.length === 0 ? (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] py-16 px-6 text-center space-y-3"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <Wallet className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'কোনো হিসাব পাওয়া যায়নি' : 'No Ledger Entries Found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {hasActiveFilters
                  ? lang === 'bn'
                    ? 'আপনার দেওয়া ফিল্টার অনুযায়ী কোনো হিসাব মিলেনি। ফিল্টার রিসেট করে সব হিসাব দেখুন।'
                    : 'No transactions matched your active filters. Reset filters to inspect all entries.'
                  : lang === 'bn'
                    ? 'কর্মীরা ফিল্ড অ্যাপ থেকে হিসাব জমা দিলে এখানে ছবিসহ রিয়েল-টাইমে দেখা যাবে।'
                    : 'Submitted worker accounts will appear here in real time with worker profiles.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-2 px-4 py-2 rounded-full bg-[var(--theme-accent)] text-white text-xs font-semibold hover:bg-[var(--theme-accent-strong)] transition-colors"
                >
                  {lang === 'bn' ? 'সব ফিল্টার মুছুন' : 'Reset All Filters'}
                </button>
              )}
            </motion.div>
          ) : viewMode === 'cards' ? (
            <motion.div
              key="cards-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-4"
            >
                {filteredAccounts.map((acc, idx) => {
                  const worker = resolveWorker(acc);
                  const cat = getCategoryMeta(acc.category, lang);
                  const statusMeta = getStatusMeta(acc.status, lang);
                  const CatIcon = cat.Icon;
                  const StatusIcon = statusMeta.Icon;
                  const isIncome = acc.type === 'income';
                  const timeInfo = formatAccountTime(acc, lang);
                  const isBusy = busyId === acc.id;
                  const isRejectingThis = rejectingId === acc.id;
                  const isDeletingThis = confirmDeleteId === acc.id;

                  return (
                    <Tilt3DCard
                      key={acc.id || `${acc.userId}-${idx}`}
                      delay={Math.min(idx * 0.035, 0.28)}
                      maxTilt={4}
                      hoverLift={-4}
                      className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]/60 p-5 flex flex-col justify-between gap-3.5 transition-colors group h-full"
                    >
                      {/* Top: Submitter Avatar + Name + Role + Phone + Status */}
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedAccount(acc)}
                          className="flex items-center gap-3.5 min-w-0 text-left group/user focus:outline-none"
                        >
                          <motion.div whileHover={{ scale: 1.07 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }}>
                            <WorkerAvatar
                              name={worker.name}
                              photoUrl={worker.photoUrl}
                              sizeClass="w-12 h-12"
                              textClass="text-sm"
                            />
                          </motion.div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white truncate group-hover/user:text-[var(--theme-accent-text)] transition-colors flex items-center gap-1.5">
                              <span className="truncate">{worker.name}</span>
                              <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover/user:opacity-100 group-hover/user:translate-x-0 transition-all shrink-0" />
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
                        </button>

                        {/* Status Tag (with explicit icon + text, never hue-only) */}
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap ${statusMeta.tone}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          <span>{statusMeta.label}</span>
                        </span>
                      </div>

                      {/* Request Date & Exact Submission Time Badges */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--theme-muted)] text-slate-800 dark:text-slate-200 font-mono text-[11px] font-semibold border border-[var(--theme-border)]">
                          <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                          <span>{timeInfo.dateStr || acc.date}</span>
                        </div>
                        {timeInfo.hasTime ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-bold border border-amber-500/30">
                            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                              {lang === 'bn' ? `পাঠানোর সময়: ${timeInfo.timeStr}` : `Sent at: ${timeInfo.timeStr}`}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--theme-muted)]/60 text-slate-500 dark:text-slate-400 font-mono text-[11px] border border-[var(--theme-border)]">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{lang === 'bn' ? 'সময় রেকর্ড নেই' : 'Time not recorded'}</span>
                          </div>
                        )}
                        <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 ml-auto">
                          {acc.month}
                        </span>
                      </div>

                      {/* Middle: Category, Note & Big Tabular Amount */}
                      <div
                        onClick={() => setSelectedAccount(acc)}
                        className="cursor-pointer rounded-2xl bg-[var(--theme-muted)]/65 hover:bg-[var(--theme-muted)] p-3.5 flex items-center justify-between gap-4 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cat.tint}`}
                          >
                            <CatIcon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                              <span>{cat.label}</span>
                              <span aria-hidden="true" className="text-slate-400">
                                ·
                              </span>
                              <span
                                className={
                                  isIncome
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }
                              >
                                {isIncome
                                  ? lang === 'bn'
                                    ? 'আয় / জমা'
                                    : 'Income'
                                  : lang === 'bn'
                                    ? 'খরচ'
                                    : 'Expense'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                              {acc.note || (lang === 'bn' ? 'কোনো নোট যুক্ত করা হয়নি' : 'No note attached')}
                            </p>
                            {acc.toAdminName && (
                              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                <UserCheck className="w-3 h-3 text-[var(--theme-accent-text)]" />
                                <span>
                                  {lang === 'bn' ? 'প্রাপক:' : 'Submitted to:'} {acc.toAdminName}
                                </span>
                              </div>
                            )}
                            {acc.status === 'rejected' && acc.rejectionReason && (
                              <div className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                                {lang === 'bn' ? 'কারণ:' : 'Reason:'} {acc.rejectionReason}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight ${
                              isIncome
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isIncome ? '+' : '-'}৳{Number(acc.amount || 0).toLocaleString()}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                            {acc.month}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Rejection Reason Composer */}
                      <AnimatePresence>
                        {isRejectingThis && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="p-3 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2.5">
                              <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                                {lang === 'bn'
                                  ? 'প্রত্যাখ্যানের কারণ লিখুন (ঐচ্ছিক):'
                                  : 'Rejection reason (optional):'}
                              </div>
                              <input
                                type="text"
                                value={rejectReasonText}
                                onChange={(e) => setRejectReasonText(e.target.value)}
                                placeholder={
                                  lang === 'bn'
                                    ? 'যেমন: ভাউচার বা বিবরণ সঠিক নয়...'
                                    : 'e.g. Receipt mismatch...'
                                }
                                className="w-full px-3 py-2 rounded-xl bg-[var(--theme-card)] border border-rose-500/30 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingId(null);
                                    setRejectReasonText('');
                                  }}
                                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)]"
                                >
                                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStatusChange(acc, 'rejected', rejectReasonText)}
                                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                                >
                                  {lang === 'bn' ? 'নিশ্চিত প্রত্যাখ্যান' : 'Confirm Reject'}
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Bottom Action Controls */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--theme-border)]">
                        <div className="flex items-center gap-2 flex-wrap">
                          {acc.status !== 'accepted' && (
                            <motion.button
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(acc, 'accepted')}
                              className="px-3.5 py-1.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'অনুমোদন' : 'Approve'}</span>
                            </motion.button>
                          )}

                          {acc.status !== 'rejected' && (
                            <motion.button
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingId(isRejectingThis ? null : acc.id || null);
                                setRejectReasonText(acc.rejectionReason || '');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                            </motion.button>
                          )}

                          {acc.status !== 'pending' && (
                            <motion.button
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.95 }}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(acc, 'pending')}
                              className="px-3 py-1.5 rounded-xl bg-[var(--theme-muted)] hover:opacity-85 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'পেন্ডিং' : 'Pending'}</span>
                            </motion.button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={() => setSelectedAccount(acc)}
                            className="px-3 py-1.5 rounded-xl border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                            <span>{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
                          </motion.button>

                          {isDeletingThis ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteConfirmed(acc.id)}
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
                              onClick={() => setConfirmDeleteId(acc.id || null)}
                              className="p-2 rounded-xl border border-rose-500/25 hover:bg-rose-500/12 text-rose-600 dark:text-rose-400 transition-colors"
                              aria-label="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </motion.button>
                          )}
                        </div>
                      </div>
                    </Tilt3DCard>
                  );
                })}
            </motion.div>
          ) : (
            /* Smart Animated Compact Table View */
            <motion.div
              key="table-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--theme-muted)] border-b border-[var(--theme-border)] text-slate-500 dark:text-slate-400 font-semibold">
                    <tr>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'কর্মী (ছবি ও নাম)' : 'Worker Profile'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'তারিখ ও রিকোয়েস্ট সময়' : 'Date & Request Time'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'খাত ও ধরন' : 'Type & Category'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'বিবরণ / নোট' : 'Note'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {filteredAccounts.map((acc, idx) => {
                      const worker = resolveWorker(acc);
                      const cat = getCategoryMeta(acc.category, lang);
                      const statusMeta = getStatusMeta(acc.status, lang);
                      const isIncome = acc.type === 'income';
                      const isDeletingThis = confirmDeleteId === acc.id;
                      const timeInfo = formatAccountTime(acc, lang);

                      return (
                        <motion.tr
                          key={acc.id || idx}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: Math.min(idx * 0.02, 0.2) }}
                          className="hover:bg-[var(--theme-muted)]/55 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setSelectedAccount(acc)}
                              className="flex items-center gap-3 text-left group"
                            >
                              <WorkerAvatar
                                name={worker.name}
                                photoUrl={worker.photoUrl}
                                sizeClass="w-9 h-9"
                                textClass="text-xs"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-950 dark:text-white group-hover:text-[var(--theme-accent-text)] transition-colors truncate max-w-[160px]">
                                  {worker.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                  {worker.phone || (worker.role === 'helper' ? 'Helper' : 'Tech')}
                                </div>
                              </div>
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                              <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                              <span>{timeInfo.dateStr || acc.date}</span>
                            </div>
                            {timeInfo.hasTime ? (
                              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-1">
                                <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                                <span>{timeInfo.timeStr}</span>
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-400 mt-0.5">{acc.month}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {cat.label}
                            </div>
                            <div
                              className={`text-[11px] font-semibold ${
                                isIncome
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {isIncome ? (lang === 'bn' ? 'আয় / জমা' : 'Income') : lang === 'bn' ? 'খরচ' : 'Expense'}
                            </div>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono tabular-nums font-extrabold whitespace-nowrap ${
                              isIncome
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isIncome ? '+' : '-'}৳{Number(acc.amount || 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 max-w-[220px] truncate text-slate-600 dark:text-slate-300">
                            {acc.note || '—'}
                          </td>
                          <td className="px-4 py-3 w-40">
                            <AnimatedSelect
                              value={acc.status}
                              onChange={(v) => handleStatusChange(acc, v as AccountStatus)}
                              options={[
                                { value: 'pending', label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending', badge: 'Pending' },
                                { value: 'accepted', label: lang === 'bn' ? 'অনুমোদিত' : 'Accepted', badge: 'Accepted' },
                                { value: 'rejected', label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected', badge: 'Rejected' },
                              ]}
                            />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedAccount(acc)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 font-semibold"
                              >
                                {lang === 'bn' ? 'দেখুন' : 'View'}
                              </button>
                              {isDeletingThis ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirmed(acc.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                                >
                                  {lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(acc.id || null)}
                                  className="p-1.5 rounded-lg border border-rose-500/25 hover:bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                  aria-label="Delete entry"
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

        {/* Animated Receipt & Submitter Detail Modal */}
        <AnimatePresence>
          {selectedAccount && selectedWorkerInfo && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
              onClick={() => setSelectedAccount(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 14 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-lg w-full rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl overflow-hidden"
              >
                {/* Modal Top Banner with Worker Photo + Name */}
                <div className="bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-6 relative">
                  <button
                    type="button"
                    onClick={() => setSelectedAccount(null)}
                    className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                    aria-label="Close modal"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>

                  <div className="flex items-center gap-4">
                    <WorkerAvatar
                      name={selectedWorkerInfo.name}
                      photoUrl={selectedWorkerInfo.photoUrl}
                      sizeClass="w-16 h-16"
                      textClass="text-lg"
                      ringClass="ring-2 ring-white/40"
                    />
                    <div className="min-w-0 pr-6">
                      <div className="text-lg font-extrabold truncate">
                        {selectedWorkerInfo.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/85">
                        <span>
                          {selectedWorkerInfo.role === 'helper'
                            ? lang === 'bn'
                              ? 'হেল্পার'
                              : 'Helper'
                            : lang === 'bn'
                              ? 'টেকনিশিয়ান'
                              : 'Technician'}
                        </span>
                        {selectedWorkerInfo.phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              {selectedWorkerInfo.phone}
                            </span>
                          </>
                        )}
                      </div>
                      {selectedWorkerStats && (
                        <div className="mt-2 text-[11px] font-mono tabular-nums text-white/80">
                          {lang === 'bn' ? 'মোট এন্ট্রি:' : 'Total entries:'}{' '}
                          {selectedWorkerStats.totalCount} ·{' '}
                          {lang === 'bn' ? 'আয়:' : 'In:'} ৳
                          {selectedWorkerStats.income.toLocaleString()} ·{' '}
                          {lang === 'bn' ? 'খরচ:' : 'Out:'} ৳
                          {selectedWorkerStats.expense.toLocaleString()}
                        </div>
                      )}
                      {(() => {
                        const modalTime = formatAccountTime(selectedAccount, lang);
                        return (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-black/20 text-white/95 text-[11px] font-mono">
                              <Calendar className="w-3 h-3 text-white/80" />
                              <span>{selectedAccount.date}</span>
                            </span>
                            {modalTime.hasTime && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-400/20 text-amber-200 text-[11px] font-mono font-bold border border-amber-300/30">
                                <Clock className="w-3 h-3 text-amber-300" />
                                <span>{lang === 'bn' ? `পাঠানোর সময়: ${modalTime.timeStr}` : `Sent at: ${modalTime.timeStr}`}</span>
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Modal Transaction Body */}
                <div className="p-6 space-y-5">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedAccount.type === 'income'
                          ? lang === 'bn'
                            ? 'জমা / আয় পরিমাণ'
                            : 'Income Amount'
                          : lang === 'bn'
                            ? 'খরচের পরিমাণ'
                            : 'Expense Amount'}
                      </div>
                      <div
                        className={`text-3xl font-extrabold font-mono tabular-nums mt-0.5 ${
                          selectedAccount.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {selectedAccount.type === 'income' ? '+' : '-'}৳{' '}
                        {Number(selectedAccount.amount || 0).toLocaleString()}
                      </div>
                    </div>

                    {(() => {
                      const sm = getStatusMeta(selectedAccount.status, lang);
                      const SIcon = sm.Icon;
                      return (
                        <span
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${sm.tone}`}
                        >
                          <SIcon className="w-3.5 h-3.5" />
                          <span>{sm.label}</span>
                        </span>
                      );
                    })()}
                  </div>

                  {(() => {
                    const modalTimeInfo = formatAccountTime(selectedAccount, lang);
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className="p-3 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'খাত' : 'Category'}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white mt-1">
                            {getCategoryMeta(selectedAccount.category, lang).label}
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-[var(--theme-muted)] border border-[var(--theme-border)]">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'তারিখ ও মাস' : 'Date & Month'}
                          </div>
                          <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                            <span>
                              {selectedAccount.date} ({selectedAccount.month})
                            </span>
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-[var(--theme-muted)] border border-amber-500/30 bg-amber-500/5">
                          <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span>{lang === 'bn' ? 'রিকোয়েস্ট পাঠানোর সময়' : 'Request Sent Time'}</span>
                          </div>
                          <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                            {modalTimeInfo.hasTime ? (
                              <span className="text-amber-600 dark:text-amber-400 font-bold">
                                {modalTimeInfo.timeStr}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">
                                {lang === 'bn' ? 'ডাটাবেসে সময় রেকর্ড নেই' : 'Time not recorded'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="p-3.5 rounded-2xl bg-[var(--theme-muted)] space-y-1">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'bn' ? 'হিসাবের বিবরণ / নোট' : 'Transaction Note'}
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                      {selectedAccount.note ||
                        (lang === 'bn' ? 'কোনো নোট প্রদান করা হয়নি।' : 'No note provided.')}
                    </p>
                  </div>

                  {selectedAccount.toAdminName && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[var(--theme-accent-text)]" />
                      <span>
                        {lang === 'bn' ? 'প্রাপক অ্যাডমিন:' : 'Submitted to Admin:'}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {selectedAccount.toAdminName}
                        </strong>
                      </span>
                    </div>
                  )}

                  {selectedAccount.rejectionReason && (
                    <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
                      <strong>{lang === 'bn' ? 'প্রত্যাখ্যানের কারণ:' : 'Rejection Reason:'}</strong>{' '}
                      {selectedAccount.rejectionReason}
                    </div>
                  )}

                  {/* Modal Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--theme-border)]">
                    <div className="flex items-center gap-2">
                      {selectedAccount.status !== 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedAccount, 'accepted')}
                          className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'অনুমোদন করুন' : 'Approve'}</span>
                        </button>
                      )}
                      {selectedAccount.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedAccount, 'rejected')}
                          className="px-4 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {onInspectUser && selectedAccount.userId && (
                        <button
                          type="button"
                          onClick={() => {
                            const uid = selectedAccount.userId;
                            setSelectedAccount(null);
                            onInspectUser(uid);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[var(--theme-accent-soft)] hover:opacity-85 text-[var(--theme-accent-text)] text-xs font-bold flex items-center gap-1.5 transition-opacity"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'প্রোফাইল (A–Z)' : 'Profile (A–Z)'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedAccount(null)}
                        className="px-4 py-2 rounded-xl bg-[var(--theme-muted)] hover:opacity-85 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                      </button>
                    </div>
                  </div>
                </div>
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
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
