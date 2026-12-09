import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutGrid,
  MapPin,
  Users,
  Briefcase,
  Wallet,
  Calendar,
  Clock,
  Package,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Search,
  Bell,
  BellRing,
  ArrowUpRight,
  Banknote,
  Palette,
  Check,
  ChevronDown,
} from 'lucide-react';
import { AdminLogin } from './components/shebatech/AdminLogin';
import { OverviewTab } from './components/shebatech/OverviewTab';
import { LiveMapTab } from './components/shebatech/LiveMapTab';
import { WorkersTab } from './components/shebatech/WorkersTab';
import { JobsTab } from './components/shebatech/JobsTab';
import { AccountsTab } from './components/shebatech/AccountsTab';
import { HelperPairsTab } from './components/shebatech/HelperPairsTab';
import { SalariesTab } from './components/shebatech/SalariesTab';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Tilt3DCard, FloatingIsoCube3D } from './components/shebatech/Motion3DPrimitives';
import { DutyTab } from './components/shebatech/DutyTab';
import { ProductDetailsTab } from './components/shebatech/ProductDetailsTab';
import { NeedJobTab } from './components/shebatech/NeedJobTab';
import { UserDetailsModal } from './components/shebatech/UserDetailsModal';
import { JobIdBadge } from './components/shebatech/JobIdBadge';
import { ErrorBoundary } from './components/ErrorBoundary';

import { testConnection } from './firebase/client';
import {
  subscribeUsers,
  subscribeLiveLocations,
  fetchStrTechLiveLocationsOnce,
  subscribeJobs,
  subscribeAccounts,
  subscribeSalaries,
  subscribeDuty,
  subscribeUserAdmins,
  subscribeProductDetails,
  subscribeNeedJobRequests,
  isLiveNow,
  restoreAdminSession,
  logoutAdminSession,
} from './firebase/shebatechService';

import {
  ShebaTechUser,
  ShebaTechLiveLocation,
  StrTechSyncStatus,
  ShebaTechJob,
  ShebaTechAccount,
  ShebaTechSalary,
  ShebaTechDuty,
  ShebaTechUserAdmin,
  ShebaTechProductDetail,
  ShebaTechNeedJobRequest,
} from './types/shebatech';
import { st } from './i18n/shebatechTranslations';

export type ShebaTab =
  | 'overview'
  | 'liveMap'
  | 'workers'
  | 'jobs'
  | 'needAJob'
  | 'accounts'
  | 'pairs'
  | 'salaries'
  | 'duty'
  | 'productDetails';

export type AppThemeId =
  | 'light-emerald'
  | 'light-sapphire'
  | 'dark-slate'
  | 'black-oled'
  | 'dark-ocean';

interface ThemeOption {
  id: AppThemeId;
  labelBn: string;
  labelEn: string;
  isDark: boolean;
  swatches: [string, string, string];
}

const THEME_STORAGE_KEY = 'crewsync_theme_v1';

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'light-emerald',
    labelBn: 'এমারেল্ড লাইট',
    labelEn: 'Emerald Light',
    isDark: false,
    swatches: ['#F4F5F7', '#FFFFFF', '#15803D'],
  },
  {
    id: 'light-sapphire',
    labelBn: 'সাফায়ার লাইট',
    labelEn: 'Sapphire Light',
    isDark: false,
    swatches: ['#F3F6FB', '#FFFFFF', '#1D4ED8'],
  },
  {
    id: 'dark-slate',
    labelBn: 'ডার্ক থিম',
    labelEn: 'Dark Slate',
    isDark: true,
    swatches: ['#0B1120', '#131C31', '#10B981'],
  },
  {
    id: 'black-oled',
    labelBn: 'ব্ল্যাক থিম',
    labelEn: 'Pure Black',
    isDark: true,
    swatches: ['#030406', '#0C0E14', '#34D399'],
  },
  {
    id: 'dark-ocean',
    labelBn: 'ওশান ডার্ক',
    labelEn: 'Ocean Dark',
    isDark: true,
    swatches: ['#060B16', '#0F192D', '#3B82F6'],
  },
];

function getInitialTheme(): AppThemeId {
  if (typeof window === 'undefined') return 'light-emerald';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY) as AppThemeId | null;
    if (saved && THEME_OPTIONS.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'light-emerald';
}

export default function App() {
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<ShebaTechUserAdmin | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [themeId, setThemeId] = useState<AppThemeId>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<ShebaTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Header search, alerts & theme dropdown state
  const [headerSearch, setHeaderSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const alertsBoxRef = useRef<HTMLDivElement | null>(null);
  const themeBoxRef = useRef<HTMLDivElement | null>(null);

  // Firestore live subscriptions state
  const [users, setUsers] = useState<ShebaTechUser[]>([]);
  const [liveLocs, setLiveLocs] = useState<ShebaTechLiveLocation[]>([]);
  const [strTechSyncStatus, setStrTechSyncStatus] = useState<StrTechSyncStatus>({
    loading: true,
    connected: false,
    error: null,
    lastSyncedAt: null,
  });
  const [liveTick, setLiveTick] = useState(() => Date.now());
  const [jobs, setJobs] = useState<ShebaTechJob[]>([]);
  const [accounts, setAccounts] = useState<ShebaTechAccount[]>([]);
  const [salaries, setSalaries] = useState<ShebaTechSalary[]>([]);
  const [duties, setDuties] = useState<ShebaTechDuty[]>([]);
  const [userAdmins, setUserAdmins] = useState<ShebaTechUserAdmin[]>([]);
  const [products, setProducts] = useState<ShebaTechProductDetail[]>([]);
  const [activeProductCols, setActiveProductCols] = useState<string[]>(['product_details']);
  const [customProductCol, setCustomProductCol] = useState<string>(() => {
    try {
      return window.localStorage.getItem('crewsync_product_col_v1') || '';
    } catch {
      return '';
    }
  });
  const [needJobRequests, setNeedJobRequests] = useState<ShebaTechNeedJobRequest[]>([]);
  const [needJobLoading, setNeedJobLoading] = useState<boolean>(true);
  const [needJobError, setNeedJobError] = useState<string | null>(null);
  const [needJobRefreshKey, setNeedJobRefreshKey] = useState<number>(0);
  const [activeNeedJobCols, setActiveNeedJobCols] = useState<string[]>(['job_needed']);
  const [customNeedJobCol, setCustomNeedJobCol] = useState<string>(() => {
    try {
      return window.localStorage.getItem('crewsync_need_job_col_v1') || '';
    } catch {
      return '';
    }
  });
  const [preselectedWorkerForJob, setPreselectedWorkerForJob] = useState<string | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);

  const inspectedUser = useMemo(
    () => (inspectedUserId ? users.find((u) => u.userId === inspectedUserId) || null : null),
    [inspectedUserId, users]
  );

  const activeTheme = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0],
    [themeId]
  );

  const handleNavigateToTab = (tab: ShebaTab, workerId?: string) => {
    if (workerId) {
      setPreselectedWorkerForJob(workerId);
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setAlertsOpen(false);
    setSearchFocused(false);
    setThemeMenuOpen(false);
  };

  const handleNavigateToJobs = (workerId?: string) => {
    handleNavigateToTab('jobs', workerId);
  };

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = await restoreAdminSession();
        if (!cancelled && restored && restored.admin.isApproved && restored.sessionToken) {
          setCurrentAdmin(restored.admin);
          setSessionToken(restored.sessionToken);
          setIsAdminLoggedIn(true);
        }
      } finally {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', activeTheme.isDark);
    document.documentElement.setAttribute('data-theme', activeTheme.id);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, activeTheme.id);
    } catch {
      // ignore storage errors
    }
  }, [activeTheme]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (alertsBoxRef.current && !alertsBoxRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
      if (themeBoxRef.current && !themeBoxRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const hasVerifiedSession = Boolean(
    isAdminLoggedIn && currentAdmin?.isApproved === true && sessionToken
  );

  // Set up live subscriptions strictly when verified & approved admin logs in
  useEffect(() => {
    if (!hasVerifiedSession) return;

    const uUnsub = subscribeUsers(setUsers);
    const lUnsub = subscribeLiveLocations(setLiveLocs, setStrTechSyncStatus);
    const jUnsub = subscribeJobs(setJobs);
    const aUnsub = subscribeAccounts(setAccounts);
    const sUnsub = subscribeSalaries(setSalaries);
    const dUnsub = subscribeDuty(setDuties);
    const uaUnsub = subscribeUserAdmins(setUserAdmins);

    return () => {
      uUnsub();
      lUnsub();
      jUnsub();
      aUnsub();
      sUnsub();
      dUnsub();
      uaUnsub();
    };
  }, [hasVerifiedSession]);

  // Dedicated subscription for Product Details (re-subscribes if custom collection overrides)
  useEffect(() => {
    if (!hasVerifiedSession) return;
    const pUnsub = subscribeProductDetails((items, cols) => {
      setProducts(items);
      setActiveProductCols(cols);
    }, customProductCol);
    return () => pUnsub();
  }, [hasVerifiedSession, customProductCol]);

  // Dedicated subscription for Need a Job / Job Needed notifications
  useEffect(() => {
    if (!hasVerifiedSession) return;
    const njUnsub = subscribeNeedJobRequests(
      (items, cols) => {
        setNeedJobRequests(items);
        setActiveNeedJobCols(cols);
      },
      customNeedJobCol,
      ({ loading, error }) => {
        setNeedJobLoading(loading);
        setNeedJobError(error);
      }
    );
    return () => njUnsub();
  }, [hasVerifiedSession, customNeedJobCol, needJobRefreshKey]);

  const handleChangeCustomProductCol = (nextCol: string) => {
    setCustomProductCol(nextCol);
    try {
      if (nextCol) {
        window.localStorage.setItem('crewsync_product_col_v1', nextCol);
      } else {
        window.localStorage.removeItem('crewsync_product_col_v1');
      }
    } catch {
      // ignore storage error
    }
  };

  const handleChangeCustomNeedJobCol = (nextCol: string) => {
    setCustomNeedJobCol(nextCol);
    try {
      if (nextCol) {
        window.localStorage.setItem('crewsync_need_job_col_v1', nextCol);
      } else {
        window.localStorage.removeItem('crewsync_need_job_col_v1');
      }
    } catch {
      // ignore storage error
    }
  };

  const handleRefreshStrTech = async () => {
    setStrTechSyncStatus((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const fresh = await fetchStrTechLiveLocationsOnce();
      setLiveLocs(fresh);
      setStrTechSyncStatus({
        loading: false,
        connected: true,
        error: null,
        lastSyncedAt: Date.now(),
      });
    } catch (err) {
      setStrTechSyncStatus((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : 'Str Tech refresh failed.',
      }));
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setLiveTick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const liveNowCount = useMemo(() => {
    void liveTick;
    return liveLocs.filter(isLiveNow).length;
  }, [liveLocs, liveTick]);
  const pendingJobsList = useMemo(
    () => jobs.filter((j) => j.status === 'pending_approval'),
    [jobs]
  );
  const pendingAccountsList = useMemo(
    () => accounts.filter((a) => a.status === 'pending'),
    [accounts]
  );
  const pendingProductsList = useMemo(
    () => products.filter((p) => p.status === 'pending'),
    [products]
  );
  const pendingNeedJobsList = useMemo(
    () => needJobRequests.filter((r) => r.status === 'pending'),
    [needJobRequests]
  );
  const totalAlertCount =
    pendingJobsList.length +
    pendingAccountsList.length +
    pendingProductsList.length +
    pendingNeedJobsList.length;

  const quickSearchResults = useMemo(() => {
    const q = headerSearch.trim().toLowerCase();
    if (!q) return { matchedWorkers: [] as ShebaTechUser[], matchedJobs: [] as ShebaTechJob[] };

    const matchedWorkers = users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.phone.includes(q) ||
          u.userId.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchedJobs = jobs
      .filter(
        (j) =>
          (j.jobId || '').toLowerCase().includes(q) ||
          j.customerName.toLowerCase().includes(q) ||
          j.address.toLowerCase().includes(q) ||
          (j.customerPhone || '').includes(q) ||
          j.assignedToName.toLowerCase().includes(q)
      )
      .slice(0, 4);

    return { matchedWorkers, matchedJobs };
  }, [headerSearch, users, jobs]);

  const handleAdminLogout = () => {
    void logoutAdminSession();
    setIsAdminLoggedIn(false);
    setCurrentAdmin(null);
    setSessionToken(null);
    setActiveTab('overview');
  };

  if (isRestoringSession) {
    return (
      <div className="min-h-screen bg-[var(--theme-canvas)] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-2xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-extrabold text-sm animate-pulse">
            ST
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'অ্যাডমিন সেশন যাচাই করা হচ্ছে...' : 'Restoring your admin session...'}
          </div>
        </div>
      </div>
    );
  }

  if (!hasVerifiedSession) {
    return (
      <AdminLogin
        lang={lang}
        onToggleLang={setLang}
        onLogin={(admin, token) => {
          if (!admin.isApproved || !token) return;
          setCurrentAdmin(admin);
          setSessionToken(token);
          setIsAdminLoggedIn(true);
        }}
      />
    );
  }

  const menuNavItems: Array<{
    id: ShebaTab;
    labelKey: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'overview',
      labelKey: 'navOverview',
      icon: <LayoutGrid className="w-[18px] h-[18px]" />,
    },
    {
      id: 'liveMap',
      labelKey: 'navLiveMap',
      icon: <MapPin className="w-[18px] h-[18px]" />,
      badge: liveNowCount > 0 ? liveNowCount : undefined,
    },
    {
      id: 'jobs',
      labelKey: 'navJobs',
      icon: <Briefcase className="w-[18px] h-[18px]" />,
      badge: pendingJobsList.length > 0 ? pendingJobsList.length : undefined,
    },
    {
      id: 'needAJob',
      labelKey: 'navNeedJob',
      icon: <BellRing className="w-[18px] h-[18px]" />,
      badge: pendingNeedJobsList.length > 0 ? pendingNeedJobsList.length : undefined,
    },
    {
      id: 'duty',
      labelKey: 'navDuty',
      icon: <Clock className="w-[18px] h-[18px]" />,
    },
    {
      id: 'accounts',
      labelKey: 'navAccounts',
      icon: <Wallet className="w-[18px] h-[18px]" />,
      badge: pendingAccountsList.length > 0 ? pendingAccountsList.length : undefined,
    },
  ];

  const opsNavItems: Array<{
    id: ShebaTab;
    labelKey: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'workers', labelKey: 'navWorkers', icon: <Users className="w-[18px] h-[18px]" /> },
    { id: 'pairs', labelKey: 'navPairs', icon: <Calendar className="w-[18px] h-[18px]" /> },
    { id: 'salaries', labelKey: 'navSalaries', icon: <Banknote className="w-[18px] h-[18px]" /> },
    {
      id: 'productDetails',
      labelKey: 'navProductDetails',
      icon: <Package className="w-[18px] h-[18px]" />,
      badge: pendingProductsList.length > 0 ? pendingProductsList.length : undefined,
    },
  ];

  const allNavItems = [...menuNavItems, ...opsNavItems];
  const activeTitle = st(
    lang,
    (allNavItems.find((n) => n.id === activeTab)?.labelKey as any) || 'navOverview'
  );

  const renderSidebarNavList = () => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
      <div>
        <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
          {lang === 'bn' ? 'মেনু' : 'MENU'}
        </div>
        <div className="space-y-1">
          {menuNavItems.map((item) => {
            const active = activeTab === item.id;
            const label = st(lang, item.labelKey as any);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => handleNavigateToTab(item.id)}
                className={`relative w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-colors whitespace-nowrap ${
                  active
                    ? 'text-slate-950 dark:text-white font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-[var(--theme-muted)]/70 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActiveNavBg"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/20"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebarActiveNavBar"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--theme-accent)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-[var(--theme-accent-text)]' : ''}>
                    {item.icon}
                  </span>
                  <span className="truncate">{label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className="relative z-10 text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md bg-[var(--theme-accent)] text-white">
                    {item.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
          {lang === 'bn' ? 'টিম ও পরিচালনা' : 'OPERATIONS'}
        </div>
        <div className="space-y-1">
          {opsNavItems.map((item) => {
            const active = activeTab === item.id;
            const label = st(lang, item.labelKey as any);
            return (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => handleNavigateToTab(item.id)}
                className={`relative w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] transition-colors whitespace-nowrap ${
                  active
                    ? 'text-slate-950 dark:text-white font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-[var(--theme-muted)]/70 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActiveNavBg"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/20"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebarActiveNavBar"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--theme-accent)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-[var(--theme-accent-text)]' : ''}>
                    {item.icon}
                  </span>
                  <span className="truncate">{label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className="relative z-10 text-[11px] font-mono tabular-nums font-bold px-2 py-0.5 rounded-md bg-[var(--theme-accent)] text-white">
                    {item.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
          {lang === 'bn' ? 'সেটিংস' : 'GENERAL'}
        </div>
        <div className="px-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-[var(--theme-muted)] rounded-xl">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  lang === 'bn'
                    ? 'bg-[var(--theme-card)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  lang === 'en'
                    ? 'bg-[var(--theme-card)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setThemeId((prev) => (prev.startsWith('light') ? 'dark-slate' : 'light-emerald'))
              }
              aria-label="Toggle light/dark mode"
              className="p-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)] transition-colors"
            >
              {activeTheme.isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>{st(lang, 'logout')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderSidebarBottomCard = () => (
    <div className="p-3.5">
      <Tilt3DCard
        maxTilt={6}
        hoverLift={-2}
        disableEntrance
        className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,var(--theme-panel-from),var(--theme-panel-via),var(--theme-panel-to))] p-4 text-white shadow-lg"
      >
        <div className="absolute -right-4 -top-4 pointer-events-none opacity-80">
          <FloatingIsoCube3D size={32} accent="theme" />
        </div>
        <div className="relative z-10 space-y-2.5">
          <div className="text-xs font-bold leading-snug">
            {lang === 'bn' ? 'লাইভ ফিল্ড ট্র্যাকিং' : 'Live Field Dispatch'}
          </div>
          <p className="text-[11px] text-white/80 leading-relaxed">
            {lang === 'bn'
              ? `${liveNowCount} জন কর্মী লাইভ · ${pendingJobsList.length}টি জব অপেক্ষমাণ`
              : `${liveNowCount} staff live · ${pendingJobsList.length} pending review`}
          </p>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => handleNavigateToTab('liveMap')}
            className="w-full py-2 px-3 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-sm"
          >
            <span>{lang === 'bn' ? 'ম্যাপ ওপেন করুন' : 'Open Live Map'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </Tilt3DCard>
    </div>
  );

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--theme-canvas)] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-[var(--theme-sidebar)] border-r border-[var(--theme-border)] shrink-0 transition-colors duration-200">
          <div className="h-[72px] px-5 flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-full bg-[var(--theme-accent)] text-white flex items-center justify-center font-extrabold text-sm tracking-tight shrink-0">
              ST
            </div>
            <span className="text-[17px] font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
              {st(lang, 'brand')}
            </span>
          </div>

          {renderSidebarNavList()}
          {renderSidebarBottomCard()}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                className="relative w-72 max-w-[85vw] bg-[var(--theme-sidebar)] h-full flex flex-col border-r border-[var(--theme-border)] z-10 shadow-2xl"
              >
                <div className="h-16 px-4 border-b border-[var(--theme-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[var(--theme-accent)] text-white flex items-center justify-center font-extrabold text-xs">
                      ST
                    </div>
                    <span className="text-base font-bold">{st(lang, 'brand')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-[var(--theme-muted)]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {renderSidebarNavList()}
                {renderSidebarBottomCard()}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar with Live Search, Theme Picker, Alerts & Profile */}
          <header className="h-[72px] px-4 lg:px-7 bg-[var(--theme-card)] border-b border-[var(--theme-border)] flex items-center justify-between gap-3 shrink-0 transition-colors duration-200">
            <div className="flex items-center gap-3 flex-1 min-w-0 max-w-lg">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)] shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Functional Live Search across Firebase Workers & Jobs */}
              <div ref={searchBoxRef} className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={headerSearch}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setHeaderSearch(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder={
                    lang === 'bn'
                      ? 'কর্মী, গ্রাহক বা ঠিকানা খুঁজুন...'
                      : 'Search worker, customer, or address...'
                  }
                  className="w-full pl-10 pr-8 py-2.5 rounded-full bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
                />
                {headerSearch && (
                  <button
                    type="button"
                    onClick={() => setHeaderSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <AnimatePresence>
                  {searchFocused && headerSearch.trim().length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18 }}
                      className="absolute left-0 right-0 top-full mt-2 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl shadow-xl z-40 overflow-hidden p-2 space-y-1"
                    >
                      {quickSearchResults.matchedWorkers.map((w) => (
                        <button
                          key={w.userId}
                          type="button"
                          onClick={() => {
                            setHeaderSearch('');
                            setSearchFocused(false);
                            setInspectedUserId(w.userId);
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--theme-muted)] flex items-center justify-between gap-2 text-xs transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {w.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono truncate">
                              {w.phone} · {w.role}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[var(--theme-accent-text)] shrink-0">
                            {lang === 'bn' ? 'কর্মী' : 'Worker'}
                          </span>
                        </button>
                      ))}
                      {quickSearchResults.matchedJobs.map((j) => (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => {
                            setHeaderSearch('');
                            handleNavigateToTab('jobs');
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--theme-muted)] flex items-center justify-between gap-2 text-xs transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {j.customerName}
                              </span>
                              <JobIdBadge jobId={j.jobId} lang={lang} variant="compact" />
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{j.address}</div>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 shrink-0">
                            {j.status}
                          </span>
                        </button>
                      ))}
                      {quickSearchResults.matchedWorkers.length === 0 &&
                        quickSearchResults.matchedJobs.length === 0 && (
                          <div className="px-3 py-4 text-center text-xs text-slate-400">
                            {lang === 'bn' ? 'কোনো ফলাফল পাওয়া যায়নি।' : 'No matching records found.'}
                          </div>
                        )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {activeTab !== 'overview' && (
                <span className="hidden xl:inline-block text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  / {activeTitle}
                </span>
              )}
            </div>

            {/* Right Zone: Top-Bar Theme Selector + Alerts + Admin Profile */}
            <div className="flex items-center gap-2.5 shrink-0">
              {/* Theme Switcher Dropdown */}
              <div ref={themeBoxRef} className="relative">
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((o) => !o)}
                  className="h-10 px-3 sm:px-3.5 rounded-full bg-[var(--theme-muted)] hover:opacity-90 border border-[var(--theme-border)] text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap"
                  aria-label="Select website color theme"
                >
                  <Palette className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" />
                  <span className="hidden md:inline">
                    {lang === 'bn' ? activeTheme.labelBn : activeTheme.labelEn}
                  </span>
                  <span
                    className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: activeTheme.swatches[2] }}
                  />
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                <AnimatePresence>
                  {themeMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-full mt-2 w-64 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl shadow-2xl z-50 p-2 space-y-1"
                    >
                      <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 border-b border-[var(--theme-border)]">
                        {lang === 'bn' ? 'ওয়েবসাইট থিম নির্বাচন করুন' : 'Choose Website Theme'}
                      </div>
                      {THEME_OPTIONS.map((opt) => {
                        const isCurrent = opt.id === activeTheme.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setThemeId(opt.id);
                              setThemeMenuOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 text-xs transition-colors ${
                              isCurrent
                                ? 'bg-[var(--theme-accent-soft)] text-slate-950 dark:text-white font-bold'
                                : 'hover:bg-[var(--theme-muted)] text-slate-700 dark:text-slate-200 font-medium'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="flex items-center -space-x-1 shrink-0">
                                {opt.swatches.map((hex, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="w-3.5 h-3.5 rounded-full border border-slate-300/60 dark:border-slate-700"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                              <span className="truncate">
                                {lang === 'bn' ? opt.labelBn : opt.labelEn}
                              </span>
                            </div>
                            {isCurrent && (
                              <Check className="w-3.5 h-3.5 text-[var(--theme-accent-text)] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Alerts Popover */}
              <div ref={alertsBoxRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen((o) => !o)}
                  className="relative w-10 h-10 rounded-full bg-[var(--theme-muted)] hover:opacity-90 border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                  aria-label="Pending notifications"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {totalAlertCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--theme-accent)] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                      {totalAlertCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {alertsOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-full mt-2 w-80 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl shadow-xl z-40 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between px-1 pb-1 border-b border-[var(--theme-border)]">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {lang === 'bn' ? 'অপেক্ষমাণ নোটিফিকেশন' : 'Pending Approvals'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {totalAlertCount}
                        </span>
                      </div>
                      <div className="max-h-60 overflow-y-auto space-y-1">
                        {pendingJobsList.slice(0, 4).map((job) => (
                          <button
                            key={job.id}
                            type="button"
                            onClick={() => handleNavigateToTab('jobs')}
                            className="w-full text-left p-2 rounded-xl hover:bg-[var(--theme-muted)] text-xs transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {job.customerName} · {job.serviceType.toUpperCase()}
                              </span>
                              <JobIdBadge jobId={job.jobId} lang={lang} variant="compact" />
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{job.address}</div>
                          </button>
                        ))}
                        {pendingAccountsList.slice(0, 3).map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => handleNavigateToTab('accounts')}
                            className="w-full text-left p-2 rounded-xl hover:bg-[var(--theme-muted)] text-xs transition-colors"
                          >
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {acc.userName} · ৳{Number(acc.amount).toLocaleString()}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {lang === 'bn' ? 'হিসাব অনুমোদনের অপেক্ষায়' : 'Account entry pending review'}
                            </div>
                          </button>
                        ))}
                        {pendingProductsList.slice(0, 3).map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => handleNavigateToTab('productDetails')}
                            className="w-full text-left p-2 rounded-xl hover:bg-[var(--theme-muted)] text-xs transition-colors"
                          >
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {prod.productName} · {prod.quantity} {prod.unit || 'pcs'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {prod.userName || (lang === 'bn' ? 'প্রোডাক্ট রিকোয়েস্ট অপেক্ষায়' : 'Product request pending')}
                            </div>
                          </button>
                        ))}
                        {pendingNeedJobsList.slice(0, 3).map((nj) => (
                          <button
                            key={nj.id}
                            type="button"
                            onClick={() => handleNavigateToTab('needAJob')}
                            className="w-full text-left p-2 rounded-xl hover:bg-[var(--theme-muted)] text-xs transition-colors"
                          >
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {nj.userName || nj.userId} ·{' '}
                              {lang === 'bn' ? 'জব খুঁজছেন' : 'Needs a Job'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {nj.message || nj.locationName || (lang === 'bn' ? 'হাতে কোনো জব নেই' : 'Idle worker notification')}
                            </div>
                          </button>
                        ))}
                        {totalAlertCount === 0 && (
                          <div className="py-5 text-center text-xs text-slate-400">
                            {lang === 'bn' ? 'সব রিকোয়েস্ট হালনাগাদ রয়েছে।' : 'All caught up.'}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Admin Profile */}
              <div className="flex items-center gap-2.5 pl-1">
                <div className="w-10 h-10 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {(currentAdmin?.name || 'AD').slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden sm:block min-w-0 leading-tight">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-[130px]">
                    {currentAdmin?.name || 'Admin'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
                    {currentAdmin?.userNumber || 'Sheba Tech Admin'}
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Workspace Canvas with 3D Page Transitions */}
          <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto overflow-y-auto perspective-stage">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 14, rotateX: 3.5, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, rotateX: -2.5, scale: 0.99 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformPerspective: 1200 }}
              >
                {activeTab === 'overview' && (
                  <OverviewTab
                    lang={lang}
                    users={users}
                    liveLocs={liveLocs}
                    jobs={jobs}
                    accounts={accounts}
                    salaries={salaries}
                    duties={duties}
                    userAdmins={userAdmins}
                    currentAdmin={currentAdmin}
                    onNavigateTab={handleNavigateToTab}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                  />
                )}
                {activeTab === 'liveMap' && (
                  <LiveMapTab
                    lang={lang}
                    liveLocs={liveLocs}
                    syncStatus={strTechSyncStatus}
                    onRefreshStrTech={handleRefreshStrTech}
                    currentAdmin={currentAdmin}
                    onNavigateToJobs={handleNavigateToJobs}
                  />
                )}
                {activeTab === 'workers' && (
                  <WorkersTab
                    lang={lang}
                    users={users}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                  />
                )}
                {activeTab === 'jobs' && (
                  <JobsTab
                    lang={lang}
                    jobs={jobs}
                    users={users}
                    currentAdmin={currentAdmin}
                    preselectedWorkerId={preselectedWorkerForJob}
                  />
                )}
                {activeTab === 'needAJob' && (
                  <NeedJobTab
                    lang={lang}
                    requests={needJobRequests}
                    loading={needJobLoading}
                    error={needJobError}
                    onRetry={() => setNeedJobRefreshKey((k) => k + 1)}
                    users={users}
                    jobs={jobs}
                    liveLocs={liveLocs}
                    duties={duties}
                    activeCollections={activeNeedJobCols}
                    customCollection={customNeedJobCol}
                    onChangeCustomCollection={handleChangeCustomNeedJobCol}
                    currentAdmin={currentAdmin}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                    onAssignJob={(uid) => handleNavigateToJobs(uid)}
                  />
                )}
                {activeTab === 'accounts' && (
                  <AccountsTab
                    lang={lang}
                    accounts={accounts}
                    users={users}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                  />
                )}
                {activeTab === 'pairs' && <HelperPairsTab lang={lang} users={users} />}
                {activeTab === 'salaries' && <SalariesTab lang={lang} salaries={salaries} users={users} />}
                {activeTab === 'duty' && (
                  <DutyTab
                    lang={lang}
                    duties={duties}
                    users={users}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                  />
                )}
                {activeTab === 'productDetails' && (
                  <ProductDetailsTab
                    lang={lang}
                    products={products}
                    users={users}
                    activeCollections={activeProductCols}
                    customCollection={customProductCol}
                    onChangeCustomCollection={handleChangeCustomProductCol}
                    currentAdmin={currentAdmin}
                    onInspectUser={(uid) => setInspectedUserId(uid)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Global A-to-Z Animated User Details Dashboard */}
      <AnimatePresence>
        {inspectedUser && (
          <UserDetailsModal
            user={inspectedUser}
            lang={lang}
            jobs={jobs}
            accounts={accounts}
            duties={duties}
            salaries={salaries}
            liveLocs={liveLocs}
            onClose={() => setInspectedUserId(null)}
            onAssignJob={(uid) => handleNavigateToJobs(uid)}
          />
        )}
      </AnimatePresence>
      </MotionConfig>
    </ErrorBoundary>
  );
}
