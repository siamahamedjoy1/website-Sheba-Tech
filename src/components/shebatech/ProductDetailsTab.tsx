import React, { useState, useMemo, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  Package,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Trash2,
  Edit3,
  Download,
  LayoutGrid,
  List,
  Calendar,
  UserCheck,
  Users,
  X,
  Check,
  Phone,
  MapPin,
  FileText,
  Tag,
  Layers,
  Database,
  ChevronRight,
  Banknote,
  Boxes,
} from 'lucide-react';
import {
  ShebaTechProductDetail,
  ShebaTechUser,
  ShebaTechUserAdmin,
  ProductRequestStatus,
} from '../../types/shebatech';
import {
  createProductDetail,
  updateProductDetail,
  deleteProductDetail,
} from '../../firebase/shebatechService';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { AnimatedMonthPicker } from '../AnimatedMonthPicker';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface ProductDetailsTabProps {
  lang: 'bn' | 'en';
  products: ShebaTechProductDetail[];
  users: ShebaTechUser[];
  activeCollections: string[];
  customCollection: string;
  onChangeCustomCollection: (colName: string) => void;
  currentAdmin?: ShebaTechUserAdmin | null;
  onInspectUser?: (userId: string) => void;
}

type PeriodMode = 'all' | 'year' | 'month' | 'day';
type ViewMode = 'cards' | 'table';
type StatusFilter = 'all' | 'pending' | 'accepted' | 'rejected';

function AnimatedNumber({ value }: { value: number }) {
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

  return <span className="font-mono tabular-nums">{display.toLocaleString()}</span>;
}

function toBanglaDigits(str: string): string {
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return str.replace(/[0-9]/g, (d) => bn[parseInt(d, 10)]);
}

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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
    if (typeof ts === 'number' && Number.isFinite(ts)) {
      return ts < 10000000000 ? ts * 1000 : ts;
    }
    if (typeof ts?.seconds === 'number') {
      return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1000000);
    }
    if (typeof ts?._seconds === 'number') {
      return ts._seconds * 1000 + Math.floor((ts._nanoseconds || 0) / 1000000);
    }
    if (typeof ts === 'string' && ts.trim() !== '') {
      const num = Number(ts);
      if (!Number.isNaN(num) && num > 0) return num < 10000000000 ? num * 1000 : num;
      const parsed = Date.parse(ts);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    return 0;
  }
  return 0;
}

function formatRequestDateTime(item: ShebaTechProductDetail, lang: 'bn' | 'en') {
  const ms = getTimeMillis(item.createdAt);
  let timeStr = '';
  let hasTime = false;

  if (ms > 0) {
    try {
      timeStr = new Date(ms).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      hasTime = true;
    } catch {
      // ignore
    }
  }

  if (!timeStr && item.time && typeof item.time === 'string') {
    const raw = item.time.trim();
    if (raw) {
      const m24 = raw.match(/^([01]?[0-9]|2[0-3]):([0-5][0-9])(:[0-5][0-9])?$/);
      if (m24) {
        let h = parseInt(m24[1], 10);
        const mins = m24[2];
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        const formatted = `${String(h).padStart(2, '0')}:${mins} ${ampm}`;
        timeStr = lang === 'bn' ? toBanglaDigits(formatted) : formatted;
      } else {
        timeStr = lang === 'bn' ? toBanglaDigits(raw) : raw;
      }
      hasTime = true;
    }
  }

  const dateStr = item.date || (ms > 0 ? toLocalYmd(new Date(ms)) : '');
  const yearStr = item.year || (dateStr.length >= 4 ? dateStr.slice(0, 4) : '');
  const monthStr = item.month || (dateStr.length >= 7 ? dateStr.slice(0, 7) : '');

  return {
    ms,
    dateStr,
    monthStr,
    yearStr,
    timeStr,
    hasTime,
    fullLabel: hasTime ? `${dateStr ? `${dateStr} · ` : ''}${timeStr}` : dateStr || '—',
  };
}

function getStatusMeta(status: ProductRequestStatus, lang: 'bn' | 'en') {
  if (status === 'accepted') {
    return {
      label: lang === 'bn' ? 'অনুমোদিত' : 'Accepted',
      Icon: CheckCircle2,
      textTone: 'text-emerald-600 dark:text-emerald-400',
      surfaceTone: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    };
  }
  if (status === 'rejected') {
    return {
      label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected',
      Icon: XCircle,
      textTone: 'text-rose-600 dark:text-rose-400',
      surfaceTone: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
    };
  }
  return {
    label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending',
    Icon: Clock,
    textTone: 'text-amber-600 dark:text-amber-400',
    surfaceTone: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  };
}

function WorkerAvatar({
  name,
  photoUrl,
  sizeClass = 'w-11 h-11',
  textClass = 'text-xs',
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

function ProductThumb({
  name,
  imageUrl,
  sizeClass = 'w-12 h-12',
}: {
  name: string;
  imageUrl?: string;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (!imageUrl || imgFailed) {
    return null;
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl overflow-hidden shrink-0 border border-[var(--theme-border)] bg-[var(--theme-muted)]`}
    >
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

const KNOWN_RAW_KEYS = new Set([
  'productName',
  'product_name',
  'itemName',
  'item_name',
  'partName',
  'partsName',
  'productTitle',
  'title',
  'product',
  'item',
  'name',
  'category',
  'productCategory',
  'type',
  'productType',
  'serviceType',
  'department',
  'brand',
  'company',
  'manufacturer',
  'model',
  'modelNo',
  'modelNumber',
  'variant',
  'productCode',
  'sku',
  'code',
  'serialNo',
  'serialNumber',
  'quantity',
  'qty',
  'count',
  'pcs',
  'unit',
  'unitName',
  'uom',
  'unitPrice',
  'unit_price',
  'rate',
  'amount',
  'totalPrice',
  'total_price',
  'totalAmount',
  'total',
  'price',
  'cost',
  'userId',
  'uid',
  'workerId',
  'requestedBy',
  'technicianId',
  'techId',
  'createdBy',
  'employeeId',
  'userName',
  'workerName',
  'requestedByName',
  'technicianName',
  'techName',
  'createdByName',
  'employeeName',
  'requesterName',
  'customerName',
  'clientName',
  'customer',
  'jobId',
  'taskId',
  'orderId',
  'address',
  'location',
  'site',
  'date',
  'requestDate',
  'scheduledDate',
  'month',
  'year',
  'time',
  'requestTime',
  'note',
  'notes',
  'description',
  'productDescription',
  'productDetails',
  'details',
  'desc',
  'summary',
  'message',
  'reason',
  'purpose',
  'remark',
  'imageUrl',
  'photoUrl',
  'productImage',
  'productImageUrl',
  'product_image',
  'itemImage',
  'item_image',
  'productPhoto',
  'image',
  'thumbUrl',
  'userPhotoUrl',
  'userPhoto',
  'userImage',
  'workerPhoto',
  'technicianPhoto',
  'avatarUrl',
  'user_photo',
  'status',
  'requestStatus',
  'approvalStatus',
  'state',
  'rejectionReason',
  'rejectReason',
  'acceptedBy',
  'approvedBy',
  'acceptedByName',
  'approvedByName',
  'createdAt',
  'requestedAt',
  'timestamp',
  'ts',
  'updatedAt',
  'acceptedAt',
  'approvedAt',
]);

export function ProductDetailsTab({
  lang,
  products,
  users,
  activeCollections,
  customCollection,
  onChangeCustomCollection,
  currentAdmin,
  onInspectUser,
}: ProductDetailsTabProps) {
  const todayStr = useMemo(() => toLocalYmd(new Date()), []);
  const currentMonthStr = todayStr.slice(0, 7);
  const currentYearStr = todayStr.slice(0, 4);

  // Filters & view state
  const [periodMode, setPeriodMode] = useState<PeriodMode>('all');
  const [filterYear, setFilterYear] = useState<string>(currentYearStr);
  const [filterMonth, setFilterMonth] = useState<string>(currentMonthStr);
  const [filterDay, setFilterDay] = useState<string>(todayStr);
  const [filterUser, setFilterUser] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  // Action & modal state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inspectedItem, setInspectedItem] = useState<ShebaTechProductDetail | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<ShebaTechProductDetail | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState<string>('');
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<ShebaTechProductDetail | null>(null);

  // Collection binding popover/modal
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [collectionInput, setCollectionInput] = useState(customCollection || '');

  // Add / Edit Product Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShebaTechProductDetail | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [fUserId, setFUserId] = useState('');
  const [fCustomUserName, setFCustomUserName] = useState('');
  const [fProductName, setFProductName] = useState('');
  const [fCategory, setFCategory] = useState('');
  const [fBrand, setFBrand] = useState('');
  const [fModel, setFModel] = useState('');
  const [fProductCode, setFProductCode] = useState('');
  const [fQuantity, setFQuantity] = useState('1');
  const [fUnit, setFUnit] = useState('pcs');
  const [fUnitPrice, setFUnitPrice] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fDate, setFDate] = useState(todayStr);
  const [fTime, setFTime] = useState('');
  const [fStatus, setFStatus] = useState<ProductRequestStatus>('pending');
  const [fCustomerName, setFCustomerName] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fImageUrl, setFImageUrl] = useState('');
  const [fNote, setFNote] = useState('');
  const [fCollectionName, setFCollectionName] = useState(
    customCollection || activeCollections[0] || 'product_details'
  );
  const [fExtraFields, setFExtraFields] = useState<Array<{ key: string; value: string }>>([]);

  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  const showToast = (text: string, tone: 'success' | 'danger' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Fast user lookup by userId or normalized name
  const userLookup = useMemo(() => {
    const byId = new Map<string, ShebaTechUser>();
    const byName = new Map<string, ShebaTechUser>();
    users.forEach((u) => {
      if (u.userId) byId.set(u.userId, u);
      if (u.name) byName.set(u.name.trim().toLowerCase(), u);
    });
    return { byId, byName };
  }, [users]);

  const resolveRequester = (item: ShebaTechProductDetail) => {
    const byId = item.userId ? userLookup.byId.get(item.userId) : undefined;
    const byName =
      !byId && item.userName
        ? userLookup.byName.get(item.userName.trim().toLowerCase())
        : undefined;
    const matched = byId || byName;
    const fallbackRawPhoto =
      item.userPhotoUrl ||
      (typeof item.rawData?.userPhotoUrl === 'string' ? item.rawData.userPhotoUrl : undefined) ||
      (typeof item.rawData?.userPhoto === 'string' ? item.rawData.userPhoto : undefined) ||
      (typeof item.rawData?.photoUrl === 'string' ? item.rawData.photoUrl : undefined) ||
      (typeof item.rawData?.avatarUrl === 'string' ? item.rawData.avatarUrl : undefined);
    return {
      user: matched,
      userId: matched?.userId || item.userId || '',
      name:
        matched?.name ||
        item.userName ||
        (lang === 'bn' ? 'অজানা ব্যবহারকারী' : 'Unknown User'),
      photoUrl: matched?.photoUrl || fallbackRawPhoto,
      phone: matched?.phone || '',
      role: matched?.role || 'technician',
    };
  };

  const getDistinctProductImage = (
    item: ShebaTechProductDetail,
    requesterPhotoUrl?: string
  ): string | undefined => {
    const prodImg = item.imageUrl?.trim();
    if (!prodImg) return undefined;
    const userImgCandidates = [
      requesterPhotoUrl,
      item.userPhotoUrl,
      typeof item.rawData?.photoUrl === 'string' ? item.rawData.photoUrl : undefined,
      typeof item.rawData?.userPhoto === 'string' ? item.rawData.userPhoto : undefined,
      typeof item.rawData?.avatarUrl === 'string' ? item.rawData.avatarUrl : undefined,
    ]
      .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      .map((v) => v.trim());

    if (userImgCandidates.includes(prodImg)) {
      return undefined;
    }
    return prodImg;
  };

  // Sort items newest first
  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      const tb = formatRequestDateTime(b, lang);
      const ta = formatRequestDateTime(a, lang);
      const msB = tb.ms || (tb.dateStr ? Date.parse(tb.dateStr) : 0);
      const msA = ta.ms || (ta.dateStr ? Date.parse(ta.dateStr) : 0);
      return msB - msA;
    });
  }, [products, lang]);

  // Dynamic Year options from dataset + current year
  const yearOptions: SelectOption[] = useMemo(() => {
    const yrs = new Set<string>([currentYearStr, String(Number(currentYearStr) - 1)]);
    sortedProducts.forEach((p) => {
      const dt = formatRequestDateTime(p, lang);
      if (dt.yearStr && /^\d{4}$/.test(dt.yearStr)) yrs.add(dt.yearStr);
    });
    return Array.from(yrs)
      .sort((a, b) => Number(b) - Number(a))
      .map((y) => ({
        value: y,
        label: lang === 'bn' ? `${toBanglaDigits(y)} সাল` : `Year ${y}`,
        badge: y === currentYearStr ? (lang === 'bn' ? 'চলতি বছর' : 'Current') : undefined,
      }));
  }, [sortedProducts, currentYearStr, lang]);

  // Dynamic Category options
  const categoryList = useMemo(() => {
    const set = new Set<string>();
    sortedProducts.forEach((p) => {
      if (p.category) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [sortedProducts]);

  // Items scoped by the selected Period (Year / Month / Day / All)
  const periodScopedProducts = useMemo(() => {
    return sortedProducts.filter((item) => {
      if (periodMode === 'all') return true;
      const dt = formatRequestDateTime(item, lang);
      if (periodMode === 'year') return dt.yearStr === filterYear;
      if (periodMode === 'month') return dt.monthStr === filterMonth;
      if (periodMode === 'day') return dt.dateStr === filterDay;
      return true;
    });
  }, [sortedProducts, periodMode, filterYear, filterMonth, filterDay, lang]);

  // User-wise summary within selected period ("কোন ইউজার কোন জিনিস ও কত হিসাব চেয়েছে")
  const requesterSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        userId: string;
        name: string;
        photoUrl?: string;
        role: string;
        phone: string;
        requestCount: number;
        totalQty: number;
        pendingCount: number;
        acceptedCount: number;
        totalValue: number;
        latestProductName: string;
      }
    >();

    periodScopedProducts.forEach((item) => {
      const req = resolveRequester(item);
      const key = req.userId || req.name;
      const existing = map.get(key) || {
        key,
        userId: req.userId,
        name: req.name,
        photoUrl: req.photoUrl,
        role: req.role,
        phone: req.phone,
        requestCount: 0,
        totalQty: 0,
        pendingCount: 0,
        acceptedCount: 0,
        totalValue: 0,
        latestProductName: item.productName,
      };
      existing.requestCount += 1;
      existing.totalQty += Number(item.quantity || 0);
      if (item.status === 'pending') existing.pendingCount += 1;
      if (item.status === 'accepted') existing.acceptedCount += 1;
      if (item.status !== 'rejected') existing.totalValue += Number(item.amount || 0);
      map.set(key, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.requestCount - a.requestCount);
  }, [periodScopedProducts, userLookup, lang]);

  // Counts for status segmented bar (scoped by period, user, category, search)
  const statusCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = periodScopedProducts.filter((item) => {
      const req = resolveRequester(item);
      if (filterUser && req.userId !== filterUser && req.name !== filterUser) return false;
      if (filterCategory !== 'all' && (item.category || '').trim() !== filterCategory) return false;
      if (q) {
        const hay = `${item.productName} ${item.category || ''} ${item.brand || ''} ${item.model || ''} ${item.productCode || ''} ${req.name} ${req.phone} ${item.customerName || ''} ${item.note || ''} ${item.date || ''}`.toLowerCase();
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
  }, [periodScopedProducts, filterUser, filterCategory, searchQuery, userLookup, lang]);

  // Fully filtered products list
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodScopedProducts.filter((item) => {
      const req = resolveRequester(item);
      if (filterUser && req.userId !== filterUser && req.name !== filterUser) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (filterCategory !== 'all' && (item.category || '').trim() !== filterCategory) return false;
      if (q) {
        const hay = `${item.productName} ${item.category || ''} ${item.brand || ''} ${item.model || ''} ${item.productCode || ''} ${req.name} ${req.phone} ${item.customerName || ''} ${item.note || ''} ${item.date || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    periodScopedProducts,
    filterUser,
    filterStatus,
    filterCategory,
    searchQuery,
    userLookup,
    lang,
  ]);

  // Period KPI totals
  const metrics = useMemo(() => {
    let totalAmount = 0;
    let totalQty = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    let acceptedCount = 0;
    let acceptedAmount = 0;
    let rejectedCount = 0;

    periodScopedProducts.forEach((item) => {
      const amt = Number(item.amount || 0);
      const qty = Number(item.quantity || 0);
      if (item.status !== 'rejected') {
        totalAmount += amt;
        totalQty += qty;
      }
      if (item.status === 'pending') {
        pendingCount += 1;
        pendingAmount += amt;
      } else if (item.status === 'accepted') {
        acceptedCount += 1;
        acceptedAmount += amt;
      } else {
        rejectedCount += 1;
      }
    });

    return {
      totalItems: periodScopedProducts.length,
      totalQty,
      totalAmount,
      pendingCount,
      pendingAmount,
      acceptedCount,
      acceptedAmount,
      rejectedCount,
      uniqueUsers: requesterSummaries.length,
    };
  }, [periodScopedProducts, requesterSummaries]);

  const activePeriodLabel = useMemo(() => {
    if (periodMode === 'all') return lang === 'bn' ? 'সকল সময়' : 'All Time';
    if (periodMode === 'year') {
      return lang === 'bn' ? `${toBanglaDigits(filterYear)} সাল` : `Year ${filterYear}`;
    }
    if (periodMode === 'month') return filterMonth;
    return filterDay;
  }, [periodMode, filterYear, filterMonth, filterDay, lang]);

  // Mutations
  const handleStatusChange = async (
    item: ShebaTechProductDetail,
    newStatus: ProductRequestStatus,
    rejectionReason?: string
  ) => {
    if (!item.id) return;
    const colName = item.collectionName || activeCollections[0] || 'product_details';
    setBusyId(item.id);
    try {
      const patch: Partial<ShebaTechProductDetail> = {
        status: newStatus,
      };
      if (newStatus === 'accepted') {
        patch.rejectionReason = '';
        patch.acceptedBy = currentAdmin?.id || currentAdmin?.userNumber || 'admin';
        patch.acceptedByName = currentAdmin?.name || 'Admin';
      } else if (newStatus === 'rejected') {
        patch.rejectionReason =
          rejectionReason?.trim() || (lang === 'bn' ? 'অ্যাডমিন কর্তৃক বাতিল' : 'Rejected by admin');
      } else {
        patch.rejectionReason = '';
      }

      await updateProductDetail(item.id, patch, colName);
      if (inspectedItem?.id === item.id) {
        setInspectedItem({ ...item, ...patch });
      }
      setRejectModalItem(null);
      setRejectReasonText('');
      showToast(
        newStatus === 'accepted'
          ? lang === 'bn'
            ? 'প্রোডাক্ট রিকোয়েস্টটি অনুমোদন (Accept) করা হয়েছে'
            : 'Product request accepted'
          : newStatus === 'rejected'
            ? lang === 'bn'
              ? 'প্রোডাক্ট রিকোয়েস্টটি বাতিল করা হয়েছে'
              : 'Product request rejected'
            : lang === 'bn'
              ? 'স্ট্যাটাস পেন্ডিং করা হয়েছে'
              : 'Moved back to pending',
        newStatus === 'rejected' ? 'danger' : 'success'
      );
    } catch {
      showToast(
        lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে' : 'Failed to update product request',
        'danger'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem?.id) return;
    const colName = confirmDeleteItem.collectionName || activeCollections[0] || 'product_details';
    setBusyId(confirmDeleteItem.id);
    try {
      await deleteProductDetail(confirmDeleteItem.id, colName);
      if (inspectedItem?.id === confirmDeleteItem.id) {
        setInspectedItem(null);
      }
      setConfirmDeleteItem(null);
      showToast(
        lang === 'bn' ? 'প্রোডাক্ট ডাটা মুছে ফেলা হয়েছে' : 'Product entry deleted',
        'danger'
      );
    } catch {
      showToast(
        lang === 'bn' ? 'মুছে ফেলতে সমস্যা হয়েছে' : 'Failed to delete entry',
        'danger'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormError(null);
    const defaultUser = users[0];
    setFUserId(defaultUser?.userId || '');
    setFCustomUserName('');
    setFProductName('');
    setFCategory('');
    setFBrand('');
    setFModel('');
    setFProductCode('');
    setFQuantity('1');
    setFUnit('pcs');
    setFUnitPrice('');
    setFAmount('');
    setFDate(todayStr);
    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    setFTime(nowTime);
    setFStatus('pending');
    setFCustomerName('');
    setFAddress('');
    setFImageUrl('');
    setFNote('');
    setFCollectionName(customCollection || activeCollections[0] || 'product_details');
    setFExtraFields([]);
    setFormOpen(true);
  };

  const openEditModal = (item: ShebaTechProductDetail) => {
    setEditingItem(item);
    setFormError(null);
    const req = resolveRequester(item);
    setFUserId(req.user ? req.user.userId : '');
    setFCustomUserName(req.user ? '' : item.userName || '');
    setFProductName(item.productName || '');
    setFCategory(item.category || '');
    setFBrand(item.brand || '');
    setFModel(item.model || '');
    setFProductCode(item.productCode || '');
    setFQuantity(String(item.quantity || 1));
    setFUnit(item.unit || 'pcs');
    setFUnitPrice(item.unitPrice ? String(item.unitPrice) : '');
    setFAmount(item.amount ? String(item.amount) : '');
    const dt = formatRequestDateTime(item, 'en');
    setFDate(dt.dateStr || todayStr);
    setFTime(item.time || dt.timeStr || '');
    setFStatus(item.status);
    setFCustomerName(item.customerName || '');
    setFAddress(item.address || '');
    setFImageUrl(getDistinctProductImage(item, req.photoUrl) || '');
    setFNote(item.note || '');
    setFCollectionName(item.collectionName || activeCollections[0] || 'product_details');

    const extra: Array<{ key: string; value: string }> = [];
    if (item.rawData) {
      Object.entries(item.rawData).forEach(([k, v]) => {
        if (!KNOWN_RAW_KEYS.has(k) && v !== null && v !== undefined && typeof v !== 'object') {
          extra.push({ key: k, value: String(v) });
        }
      });
    }
    setFExtraFields(extra);
    setFormOpen(true);
  };

  const handleQtyOrUnitPriceChange = (nextQtyStr: string, nextUnitPriceStr: string) => {
    setFQuantity(nextQtyStr);
    setFUnitPrice(nextUnitPriceStr);
    const qNum = Number(nextQtyStr);
    const pNum = Number(nextUnitPriceStr);
    if (Number.isFinite(qNum) && qNum > 0 && Number.isFinite(pNum) && pNum > 0) {
      setFAmount(String(Math.round(qNum * pNum)));
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fProductName.trim()) {
      setFormError(lang === 'bn' ? 'অনুগ্রহ করে প্রোডাক্টের নাম লিখুন।' : 'Product name is required.');
      return;
    }

    const selectedWorker = users.find((u) => u.userId === fUserId);
    const resolvedUserName =
      selectedWorker?.name || fCustomUserName.trim() || (lang === 'bn' ? 'অ্যাডমিন / টিম' : 'Admin / Team');
    const resolvedUserId = selectedWorker?.userId || editingItem?.userId || fUserId || 'admin';

    const qtyNum = Math.max(1, Number(fQuantity) || 1);
    const unitPriceNum = Number(fUnitPrice) || 0;
    const totalAmountNum =
      Number(fAmount) > 0
        ? Number(fAmount)
        : unitPriceNum > 0
          ? unitPriceNum * qtyNum
          : 0;

    const cleanDate = fDate || todayStr;
    const cleanMonth = cleanDate.slice(0, 7);
    const cleanYear = cleanDate.slice(0, 4);

    const extraRecord: Record<string, string> = {};
    fExtraFields.forEach((pair) => {
      if (pair.key.trim()) {
        extraRecord[pair.key.trim()] = pair.value.trim();
      }
    });

    setFormSubmitting(true);
    setFormError(null);
    try {
      const baseData = {
        productName: fProductName.trim(),
        category: fCategory.trim() || undefined,
        brand: fBrand.trim() || undefined,
        model: fModel.trim() || undefined,
        productCode: fProductCode.trim() || undefined,
        quantity: qtyNum,
        unit: fUnit.trim() || 'pcs',
        unitPrice: unitPriceNum > 0 ? unitPriceNum : undefined,
        amount: totalAmountNum,
        userId: resolvedUserId,
        userName: resolvedUserName,
        customerName: fCustomerName.trim() || undefined,
        address: fAddress.trim() || undefined,
        date: cleanDate,
        month: cleanMonth,
        year: cleanYear,
        time: fTime.trim() || undefined,
        note: fNote.trim() || undefined,
        imageUrl: fImageUrl.trim() || undefined,
        status: fStatus,
        extraFields: extraRecord,
      };

      if (editingItem?.id) {
        await updateProductDetail(
          editingItem.id,
          baseData,
          editingItem.collectionName || fCollectionName
        );
        showToast(lang === 'bn' ? 'প্রোডাক্ট ডিটেইলস হালনাগাদ হয়েছে' : 'Product detail updated');
      } else {
        await createProductDetail(baseData, fCollectionName || 'product_details');
        showToast(lang === 'bn' ? 'নতুন প্রোডাক্ট সফলভাবে যোগ হয়েছে' : 'New product added');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'ডাটা সংরক্ষণ করতে সমস্যা হয়েছে।'
            : 'Failed to save product detail.'
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Product Name',
      'Category',
      'Brand',
      'Model',
      'Code',
      'Quantity',
      'Unit',
      'Unit Price',
      'Total Amount',
      'Requested By',
      'User ID',
      'Date',
      'Time',
      'Status',
      'Customer',
      'Note',
    ];
    const rows = filteredProducts.map((p) => {
      const req = resolveRequester(p);
      const dt = formatRequestDateTime(p, lang);
      return [
        p.productName,
        p.category || '',
        p.brand || '',
        p.model || '',
        p.productCode || '',
        String(p.quantity),
        p.unit || 'pcs',
        String(p.unitPrice || 0),
        String(p.amount || 0),
        req.name,
        req.userId,
        dt.dateStr,
        dt.timeStr,
        p.status,
        p.customerName || '',
        (p.note || '').replace(/"/g, '""'),
      ]
        .map((cell) => `"${cell}"`)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `product-details-${activePeriodLabel}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(lang === 'bn' ? 'CSV ফাইল ডাউনলোড হয়েছে' : 'CSV exported');
  };

  const hasActiveFilters = Boolean(
    periodMode !== 'all' ||
      filterUser ||
      filterStatus !== 'all' ||
      filterCategory !== 'all' ||
      searchQuery.trim()
  );

  const resetAllFilters = () => {
    setPeriodMode('all');
    setFilterUser('');
    setFilterStatus('all');
    setFilterCategory('all');
    setSearchQuery('');
  };

  const workerSelectOptions: SelectOption[] = useMemo(
    () =>
      users.map((u) => ({
        value: u.userId,
        label: u.name,
        subLabel: u.phone || u.userId,
        avatarUrl: u.photoUrl || undefined,
        badge: u.role === 'helper' ? (lang === 'bn' ? 'হেল্পার' : 'Helper') : (lang === 'bn' ? 'টেক' : 'Tech'),
      })),
    [users, lang]
  );

  const categorySelectOptions: SelectOption[] = useMemo(
    () => [
      { value: 'all', label: lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories' },
      ...categoryList.map((c) => ({ value: c, label: c })),
    ],
    [categoryList, lang]
  );

  const extraRawEntries = useMemo(() => {
    if (!inspectedItem?.rawData) return [];
    return Object.entries(inspectedItem.rawData).filter(
      ([k, v]) => !KNOWN_RAW_KEYS.has(k) && v !== null && v !== undefined && v !== ''
    );
  }, [inspectedItem]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* Header Row */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center">
              <FloatingIsoCube3D size={36} accent="theme" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight text-balance">
                {lang === 'bn' ? 'প্রোডাক্ট ডিটেইলস ও রিকোয়েস্ট' : 'Product Details & Requests'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'bn'
                  ? 'কোন কর্মী কোন সময়ে কোন প্রোডাক্ট চেয়েছেন তার পূর্ণ হিসাব, অনুমোদন, পেন্ডিং ও নতুন প্রোডাক্ট সংযোজন।'
                  : 'Track worker product requests by date and year, manage approvals, and add inventory items.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCollectionInput(customCollection || activeCollections[0] || 'product_details');
                setCollectionModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              title={lang === 'bn' ? 'জয় এজেন্ট কালেকশন' : 'Joy Agent collection'}
            >
              <Database className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
              <span className="font-mono">{customCollection || activeCollections[0] || 'product_details'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'CSV' : 'Export'}</span>
            </button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন প্রোডাক্ট যোগ করুন' : 'Add Product Detail'}</span>
            </motion.button>
          </div>
        </motion.div>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Total Hero Card */}
          <Tilt3DCard
            delay={0.02}
            maxTilt={5.5}
            className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-5 flex flex-col justify-between min-h-[154px] group h-full shadow-lg"
          >
            <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none transition-transform duration-500 group-hover:scale-125" />
            <div className="flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-semibold text-white/85">
                {lang === 'bn' ? `মোট প্রোডাক্ট (${activePeriodLabel})` : `Total Products (${activePeriodLabel})`}
              </span>
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Boxes className="w-4 h-4 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-3">
              <div className="text-3xl font-extrabold tracking-tight leading-none flex items-baseline gap-2">
                <AnimatedNumber value={metrics.totalItems} />
                <span className="text-xs font-semibold text-white/80">
                  {lang === 'bn' ? 'টি আইটেম' : 'items'}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2 text-[11px] text-white/85 font-mono tabular-nums">
                <span>
                  {metrics.totalQty.toLocaleString()} {lang === 'bn' ? 'মোট পিস' : 'qty'}
                </span>
                <span aria-hidden="true">·</span>
                <span>৳ {metrics.totalAmount.toLocaleString()}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {metrics.uniqueUsers} {lang === 'bn' ? 'জন' : 'users'}
                </span>
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 2: Pending */}
          <Tilt3DCard
            delay={0.06}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'pending' ? 'all' : 'pending')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[154px] h-full transition-colors ${
              filterStatus === 'pending'
                ? 'border-amber-500 ring-1 ring-amber-500/30'
                : 'border-[var(--theme-border)] hover:border-amber-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'অপেক্ষমাণ (Pending)' : 'Pending Approval'}
              </span>
              <span className="w-8 h-8 rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight leading-none flex items-baseline gap-2">
                <AnimatedNumber value={metrics.pendingCount} />
                <span className="text-xs font-semibold">
                  {lang === 'bn' ? 'টি রিকোয়েস্ট' : 'pending'}
                </span>
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ৳ {metrics.pendingAmount.toLocaleString()} · {lang === 'bn' ? 'ফিল্টার করতে ক্লিক করুন' : 'Click to filter'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 3: Accepted */}
          <Tilt3DCard
            delay={0.1}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'accepted' ? 'all' : 'accepted')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[154px] h-full transition-colors ${
              filterStatus === 'accepted'
                ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                : 'border-[var(--theme-border)] hover:border-emerald-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'অনুমোদিত (Accepted)' : 'Accepted Items'}
              </span>
              <span className="w-8 h-8 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight leading-none flex items-baseline gap-2">
                <AnimatedNumber value={metrics.acceptedCount} />
                <span className="text-xs font-semibold">
                  {lang === 'bn' ? 'টি অনুমোদিত' : 'accepted'}
                </span>
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ৳ {metrics.acceptedAmount.toLocaleString()} · {lang === 'bn' ? 'মোট অনুমোদিত মূল্য' : 'Approved value'}
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 4: Rejected */}
          <Tilt3DCard
            delay={0.14}
            maxTilt={5.5}
            onClick={() => setFilterStatus(filterStatus === 'rejected' ? 'all' : 'rejected')}
            className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-5 flex flex-col justify-between min-h-[154px] h-full transition-colors ${
              filterStatus === 'rejected'
                ? 'border-rose-500 ring-1 ring-rose-500/30'
                : 'border-[var(--theme-border)] hover:border-rose-500/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'প্রত্যাখ্যাত / বাতিল' : 'Rejected'}
              </span>
              <span className="w-8 h-8 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <XCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight leading-none flex items-baseline gap-2">
                <AnimatedNumber value={metrics.rejectedCount} />
                <span className="text-xs font-semibold">
                  {lang === 'bn' ? 'টি বাতিল' : 'rejected'}
                </span>
              </div>
              <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'চাইলে পুনরায় পেন্ডিং করা যাবে' : 'Can be restored to pending'}
              </div>
            </div>
          </Tilt3DCard>
        </div>

        {/* Yearly / Monthly / Daily Calendar Period Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.16 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 pr-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Calendar className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'সময় অনুযায়ী হিসাব:' : 'Period Filter:'}</span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)]">
              {(
                [
                  { id: 'all', bn: 'সবসময়', en: 'All Time' },
                  { id: 'year', bn: 'বছর', en: 'Year' },
                  { id: 'month', bn: 'মাস', en: 'Month' },
                  { id: 'day', bn: 'তারিখ', en: 'Day' },
                ] as const
              ).map((m) => {
                const active = periodMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPeriodMode(m.id)}
                    className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="productPeriodModeBg"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[var(--theme-card)] shadow-xs border border-[var(--theme-border)]"
                      />
                    )}
                    <span className="relative z-10">{lang === 'bn' ? m.bn : m.en}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setFilterYear(currentYearStr);
                setPeriodMode('year');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                periodMode === 'year' && filterYear === currentYearStr
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                  : 'border-[var(--theme-border)] text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)]'
              }`}
            >
              {lang === 'bn' ? `এই বছর (${toBanglaDigits(currentYearStr)})` : `This Year (${currentYearStr})`}
            </button>

            <button
              type="button"
              onClick={() => {
                setFilterDay(todayStr);
                setPeriodMode('day');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                periodMode === 'day' && filterDay === todayStr
                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                  : 'border-[var(--theme-border)] text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)]'
              }`}
            >
              {lang === 'bn' ? 'আজকের রিকোয়েস্ট' : 'Today'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {periodMode === 'year' && (
              <div className="w-44">
                <AnimatedSelect
                  value={filterYear}
                  onChange={setFilterYear}
                  options={yearOptions}
                  placeholder={lang === 'bn' ? 'বছর বাছাই করুন' : 'Select year'}
                />
              </div>
            )}
            {periodMode === 'month' && (
              <div className="w-48">
                <AnimatedMonthPicker
                  value={filterMonth}
                  onChange={setFilterMonth}
                  placeholder={lang === 'bn' ? 'মাস বাছাই করুন' : 'Select month'}
                />
              </div>
            )}
            {periodMode === 'day' && (
              <div className="w-48">
                <AnimatedDatePicker
                  value={filterDay}
                  onChange={setFilterDay}
                  placeholder={lang === 'bn' ? 'তারিখ বাছাই করুন' : 'Select date'}
                />
              </div>
            )}

            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 px-2">
              {metrics.totalItems} {lang === 'bn' ? 'টি এন্ট্রি' : 'items'} · ৳ {metrics.totalAmount.toLocaleString()}
            </div>
          </div>
        </motion.div>

        {/* User-Wise Product Request Strip ("কোন ইউজার কত প্রোডাক্ট চেয়েছে") */}
        {requesterSummaries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.18 }}
            className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--theme-accent-text)]" />
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  {lang === 'bn'
                    ? `প্রোডাক্ট রিকোয়েস্টকারী কর্মীবৃন্দ (${activePeriodLabel})`
                    : `Requesting Staff (${activePeriodLabel})`}
                </h2>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {requesterSummaries.length} {lang === 'bn' ? 'জন কর্মী' : 'staff'}
              </span>
            </div>

            <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 pt-0.5">
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => setFilterUser('')}
                className={`relative shrink-0 min-w-[140px] rounded-2xl p-3 text-left transition-colors border ${
                  filterUser === ''
                    ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                    : 'border-[var(--theme-border)] bg-[var(--theme-muted)] hover:border-[var(--theme-accent)]/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-950 dark:text-white whitespace-nowrap">
                      {lang === 'bn' ? 'সব কর্মী' : 'All Staff'}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {periodScopedProducts.length} {lang === 'bn' ? 'টি' : 'items'}
                    </div>
                  </div>
                </div>
              </motion.button>

              {requesterSummaries.map((req) => {
                const isSelected = filterUser === req.userId || filterUser === req.name;
                return (
                  <motion.button
                    key={req.key}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => setFilterUser(isSelected ? '' : req.userId || req.name)}
                    className={`relative shrink-0 min-w-[215px] max-w-[260px] rounded-2xl p-3 text-left transition-colors border ${
                      isSelected
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-muted)]/70 hover:border-[var(--theme-accent)]/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <WorkerAvatar
                        name={req.name}
                        photoUrl={req.photoUrl}
                        sizeClass="w-10 h-10"
                        textClass="text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                          {req.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1 font-mono tabular-nums">
                          <span>
                            {req.requestCount} {lang === 'bn' ? 'বার' : 'req'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {req.totalQty} {lang === 'bn' ? 'পিস' : 'qty'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            ৳{req.totalValue.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Smart Toolbar: Status Tabs + Search + Category + View Toggle */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
        >
          {/* Status Filter Tabs */}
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
                      layoutId="productStatusTabBg"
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

          {/* Search, Category Filter, View Toggle, Reset */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'প্রোডাক্ট, কর্মী বা তারিখ খুঁজুন...'
                    : 'Search product, worker, date...'
                }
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

            {categoryList.length > 0 && (
              <div className="w-44">
                <AnimatedSelect
                  value={filterCategory}
                  onChange={setFilterCategory}
                  options={categorySelectOptions}
                  placeholder={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                />
              </div>
            )}

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`relative p-1.5 rounded-lg transition-colors ${
                  viewMode === 'cards'
                    ? 'text-[var(--theme-accent-text)]'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                aria-label="Card view"
              >
                {viewMode === 'cards' && (
                  <motion.span
                    layoutId="productViewToggleBg"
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
                    layoutId="productViewToggleBg"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                  />
                )}
                <List className="w-4 h-4 relative z-10" />
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Main Content: Empty State / Cards Grid / Data Table */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-3xl bg-[var(--theme-card)] border border-dashed border-[var(--theme-border)] py-16 px-6 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center mx-auto">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {products.length === 0
                ? lang === 'bn'
                  ? 'এখনো কোনো প্রোডাক্ট ডিটেইলস ডাটা নেই'
                  : 'No product details found yet'
                : lang === 'bn'
                  ? 'এই ফিল্টারে কোনো প্রোডাক্ট পাওয়া যায়নি'
                  : 'No matching product records'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {products.length === 0
                ? lang === 'bn'
                  ? `বর্তমান জয় এজেন্ট কালেকশন (${customCollection || activeCollections.join(', ')}) থেকে রিয়েল-টাইম সিঙ্ক চালু আছে। আপনি চাইলে নতুন প্রোডাক্ট যোগ করতে পারেন অথবা কালেকশন নাম পরিবর্তন করে দেখতে পারেন।`
                  : `Listening to Joy Agent (${customCollection || activeCollections.join(', ')}). Add a new product detail or switch the collection name.`
                : lang === 'bn'
                  ? 'উপরে সময়, স্ট্যাটাস বা সার্চ ফিল্টার পরিবর্তন করে দেখুন।'
                  : 'Try adjusting your period, status, or search filters.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'bn' ? 'প্রথম প্রোডাক্ট যোগ করুন' : 'Add First Product'}</span>
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-[var(--theme-muted)]"
                >
                  {lang === 'bn' ? 'সব ফিল্টার রিসেট' : 'Reset Filters'}
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((item, idx) => {
                const req = resolveRequester(item);
                const productImg = getDistinctProductImage(item, req.photoUrl);
                const dt = formatRequestDateTime(item, lang);
                const statusMeta = getStatusMeta(item.status, lang);
                const StatusIcon = statusMeta.Icon;
                const isBusy = busyId === item.id;

                return (
                  <Tilt3DCard
                    key={item.id || `${item.productName}-${idx}`}
                    delay={Math.min(idx * 0.025, 0.25)}
                    maxTilt={4.5}
                    hoverLift={-4}
                    className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--theme-accent)]/50 transition-colors h-full"
                  >
                    {/* Top: Product Title (+ optional distinct product photo) + Status */}
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className="flex items-start gap-3 min-w-0 cursor-pointer flex-1"
                          onClick={() => setInspectedItem(item)}
                        >
                          {productImg && (
                            <ProductThumb
                              name={item.productName}
                              imageUrl={productImg}
                              sizeClass="w-12 h-12"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{item.category || (lang === 'bn' ? 'প্রোডাক্ট' : 'Product')}</span>
                              {item.brand && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.brand}</span>
                                </>
                              )}
                              {item.model && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{item.model}</span>
                                </>
                              )}
                            </div>
                            <h3 className="text-[15px] font-extrabold text-slate-950 dark:text-white leading-snug mt-0.5 break-words hover:text-[var(--theme-accent-text)] transition-colors">
                              {item.productName}
                            </h3>
                          </div>
                        </div>

                        <div
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 whitespace-nowrap ${statusMeta.surfaceTone}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          <span>{statusMeta.label}</span>
                        </div>
                      </div>

                      {/* Requester Profile Strip (Who requested & When) */}
                      <div className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-2xl bg-[var(--theme-muted)]/75">
                        <div
                          className={`flex items-center gap-2.5 min-w-0 ${
                            onInspectUser && req.userId ? 'cursor-pointer group' : ''
                          }`}
                          onClick={() => {
                            if (onInspectUser && req.userId) {
                              onInspectUser(req.userId);
                            }
                          }}
                        >
                          <WorkerAvatar
                            name={req.name}
                            photoUrl={req.photoUrl}
                            sizeClass="w-9 h-9"
                            textClass="text-[11px]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-950 dark:text-white truncate group-hover:text-[var(--theme-accent-text)] transition-colors">
                              {req.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                              <span>
                                {req.role === 'helper'
                                  ? lang === 'bn'
                                    ? 'হেল্পার'
                                    : 'Helper'
                                  : lang === 'bn'
                                    ? 'টেকনিশিয়ান'
                                    : 'Tech'}
                              </span>
                              {req.phone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{req.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[11px] font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                            {dt.dateStr || '—'}
                          </div>
                          {dt.hasTime && (
                            <div className="text-[10px] font-mono tabular-nums text-[var(--theme-accent-text)] font-semibold">
                              {dt.timeStr}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quantity & Value Row */}
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
                          </div>
                          <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                            {item.quantity} {item.unit || 'pcs'}
                            {item.unitPrice ? (
                              <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                                (@৳{item.unitPrice.toLocaleString()})
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'মোট মূল্য' : 'Total Value'}
                          </div>
                          <div className="text-base font-extrabold font-mono tabular-nums text-slate-950 dark:text-white">
                            ৳ {Number(item.amount || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {(item.note || item.customerName || item.rejectionReason) && (
                        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 border-t border-[var(--theme-border)] pt-2.5">
                          {item.customerName && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {lang === 'bn' ? 'গ্রাহক:' : 'Customer:'}
                              </span>{' '}
                              {item.customerName}
                              {item.address ? ` · ${item.address}` : ''}
                            </div>
                          )}
                          {item.note && (
                            <p className="whitespace-pre-wrap break-words leading-relaxed text-[12.5px] text-slate-700 dark:text-slate-200">
                              {item.note}
                            </p>
                          )}
                          {item.status === 'rejected' && item.rejectionReason && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold whitespace-pre-wrap break-words">
                              {lang === 'bn' ? 'কারণ:' : 'Reason:'} {item.rejectionReason}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Footer: Accept / Pending / Reject / Edit / Delete */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[var(--theme-border)]">
                      {item.status !== 'accepted' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(item, 'accepted')}
                          className="flex-1 min-w-[96px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'এক্সেপ্ট' : 'Accept'}</span>
                        </button>
                      )}

                      {item.status !== 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleStatusChange(item, 'pending')}
                          className="flex-1 min-w-[96px] py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'পেন্ডিং' : 'Pending'}</span>
                        </button>
                      )}

                      {item.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectReasonText('');
                            setRejectModalItem(item);
                          }}
                          className="py-2 px-3 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          {lang === 'bn' ? 'বাতিল' : 'Reject'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-2 rounded-xl border border-[var(--theme-border)] text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)] transition-colors"
                        title={lang === 'bn' ? 'এডিট করুন' : 'Edit'}
                        aria-label="Edit product detail"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteItem(item)}
                        className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        title={lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
                        aria-label="Delete product detail"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setInspectedItem(item)}
                        className="p-2 rounded-xl border border-[var(--theme-border)] text-slate-500 hover:text-[var(--theme-accent-text)] hover:bg-[var(--theme-muted)] transition-colors"
                        title={lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}
                        aria-label="Inspect product detail"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </Tilt3DCard>
                );
              })}
          </div>
        ) : (
          /* Compact Table View */
          <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--theme-muted)] border-b border-[var(--theme-border)] text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-4 py-3.5">{lang === 'bn' ? 'প্রোডাক্ট' : 'Product'}</th>
                    <th className="px-4 py-3.5">{lang === 'bn' ? 'রিকোয়েস্টকারী' : 'Requested By'}</th>
                    <th className="px-4 py-3.5">{lang === 'bn' ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                    <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Qty'}</th>
                    <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'মূল্য (৳)' : 'Amount'}</th>
                    <th className="px-4 py-3.5">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {filteredProducts.map((item, idx) => {
                    const req = resolveRequester(item);
                    const productImg = getDistinctProductImage(item, req.photoUrl);
                    const dt = formatRequestDateTime(item, lang);
                    const statusMeta = getStatusMeta(item.status, lang);
                    const isBusy = busyId === item.id;

                    return (
                      <tr
                        key={item.id || idx}
                        className="hover:bg-[var(--theme-muted)]/50 transition-colors align-top"
                      >
                        <td
                          className="px-4 py-3 cursor-pointer max-w-[340px]"
                          onClick={() => setInspectedItem(item)}
                        >
                          <div className="flex items-start gap-3">
                            {productImg && (
                              <ProductThumb
                                name={item.productName}
                                imageUrl={productImg}
                                sizeClass="w-9 h-9"
                              />
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-bold text-slate-900 dark:text-white break-words">
                                {item.productName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                                {item.category || '—'}
                                {item.brand ? ` · ${item.brand}` : ''}
                                {item.model ? ` · ${item.model}` : ''}
                              </div>
                              {item.note && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-words leading-relaxed pt-1">
                                  {item.note}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div
                            className={`flex items-center gap-2.5 ${
                              onInspectUser && req.userId ? 'cursor-pointer group' : ''
                            }`}
                            onClick={() => {
                              if (onInspectUser && req.userId) {
                                onInspectUser(req.userId);
                              }
                            }}
                          >
                            <WorkerAvatar
                              name={req.name}
                              photoUrl={req.photoUrl}
                              sizeClass="w-8 h-8"
                              textClass="text-[10px]"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[var(--theme-accent-text)]">
                                {req.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {req.phone || req.role}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                          <div className="text-slate-800 dark:text-slate-200 font-semibold">
                            {dt.dateStr || '—'}
                          </div>
                          {dt.hasTime && (
                            <div className="text-[11px] text-[var(--theme-accent-text)]">
                              {dt.timeStr}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {item.quantity} {item.unit || 'pcs'}
                        </td>

                        <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-slate-950 dark:text-white whitespace-nowrap">
                          ৳ {Number(item.amount || 0).toLocaleString()}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`font-bold ${statusMeta.textTone}`}>
                            {statusMeta.label}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {item.status !== 'accepted' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleStatusChange(item, 'accepted')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                              >
                                {lang === 'bn' ? 'এক্সেপ্ট' : 'Accept'}
                              </button>
                            )}
                            {item.status !== 'pending' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleStatusChange(item, 'pending')}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[11px]"
                              >
                                {lang === 'bn' ? 'পেন্ডিং' : 'Pending'}
                              </button>
                            )}
                            {item.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectReasonText('');
                                  setRejectModalItem(item);
                                }}
                                className="px-2 py-1 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-[11px]"
                              >
                                {lang === 'bn' ? 'বাতিল' : 'Reject'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-lg hover:bg-[var(--theme-muted)] text-slate-500"
                              title={lang === 'bn' ? 'এডিট' : 'Edit'}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItem(item)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500"
                              title={lang === 'bn' ? 'ডিলিট' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Product Detail Inspector Modal */}
        <AnimatePresence>
          {inspectedItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setInspectedItem(null)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                transition={{ duration: 0.2 }}
                className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl p-6 space-y-5"
              >
                {(() => {
                  const req = resolveRequester(inspectedItem);
                  const productImg = getDistinctProductImage(inspectedItem, req.photoUrl);
                  const dt = formatRequestDateTime(inspectedItem, lang);
                  const statusMeta = getStatusMeta(inspectedItem.status, lang);
                  const StatusIcon = statusMeta.Icon;

                  return (
                    <>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          {productImg && (
                            <ProductThumb
                              name={inspectedItem.productName}
                              imageUrl={productImg}
                              sizeClass="w-14 h-14"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <span>{inspectedItem.category || (lang === 'bn' ? 'প্রোডাক্ট ডিটেইলস' : 'Product Detail')}</span>
                              {inspectedItem.collectionName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{inspectedItem.collectionName}</span>
                                </>
                              )}
                            </div>
                            <h2 className="text-xl font-extrabold text-slate-950 dark:text-white leading-snug mt-0.5 break-words">
                              {inspectedItem.productName}
                            </h2>
                            <div
                              className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg border text-xs font-bold ${statusMeta.surfaceTone}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5" />
                              <span>{statusMeta.label}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setInspectedItem(null)}
                          className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-[var(--theme-muted)]"
                          aria-label="Close modal"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Requester & Time Card */}
                      <div className="rounded-2xl bg-[var(--theme-muted)]/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <WorkerAvatar
                            name={req.name}
                            photoUrl={req.photoUrl}
                            sizeClass="w-11 h-11"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                              {req.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 font-mono">
                              <span>{req.role}</span>
                              {req.phone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{req.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="text-right mr-2">
                            <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                              {dt.dateStr || '—'}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--theme-accent-text)]">
                              {dt.timeStr || '—'}
                            </div>
                          </div>
                          {onInspectUser && req.userId && (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedItem(null);
                                onInspectUser(req.userId);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
                            >
                              {lang === 'bn' ? 'প্রোফাইল দেখুন' : 'User 360°'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Structured Spec Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="rounded-2xl border border-[var(--theme-border)] p-3">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
                          </div>
                          <div className="text-base font-extrabold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                            {inspectedItem.quantity} {inspectedItem.unit || 'pcs'}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[var(--theme-border)] p-3">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'একক মূল্য' : 'Unit Price'}
                          </div>
                          <div className="text-base font-extrabold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                            {inspectedItem.unitPrice
                              ? `৳ ${inspectedItem.unitPrice.toLocaleString()}`
                              : '—'}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[var(--theme-border)] p-3">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'মোট মূল্য' : 'Total Amount'}
                          </div>
                          <div className="text-base font-extrabold font-mono tabular-nums text-[var(--theme-accent-text)] mt-0.5">
                            ৳ {Number(inspectedItem.amount || 0).toLocaleString()}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[var(--theme-border)] p-3">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'ব্র্যান্ড / মডেল' : 'Brand / Model'}
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                            {[inspectedItem.brand, inspectedItem.model, inspectedItem.productCode]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </div>
                      </div>

                      {(inspectedItem.customerName ||
                        inspectedItem.address ||
                        inspectedItem.note ||
                        inspectedItem.rejectionReason) && (
                        <div className="rounded-2xl border border-[var(--theme-border)] p-4 space-y-2 text-xs">
                          {inspectedItem.customerName && (
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                              <UserCheck className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" />
                              <span>
                                <strong>{lang === 'bn' ? 'গ্রাহক:' : 'Customer:'}</strong>{' '}
                                {inspectedItem.customerName}
                              </span>
                            </div>
                          )}
                          {inspectedItem.address && (
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                              <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                              <span>{inspectedItem.address}</span>
                            </div>
                          )}
                          {inspectedItem.note && (
                            <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                              <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                              <p className="whitespace-pre-wrap break-words leading-relaxed text-[13px] text-slate-800 dark:text-slate-100">
                                {inspectedItem.note}
                              </p>
                            </div>
                          )}
                          {inspectedItem.rejectionReason && (
                            <div className="text-rose-600 dark:text-rose-400 font-semibold pt-1 whitespace-pre-wrap break-words">
                              {lang === 'bn' ? 'বাতিলের কারণ:' : 'Rejection Reason:'}{' '}
                              {inspectedItem.rejectionReason}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Any extra Firebase fields */}
                      {extraRawEntries.length > 0 && (
                        <div className="rounded-2xl border border-[var(--theme-border)] p-4 space-y-2">
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            {lang === 'bn' ? 'জয় এজেন্টের অতিরিক্ত তথ্য' : 'Additional Joy Agent Fields'}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            {extraRawEntries.map(([k, v]) => (
                              <div
                                key={k}
                                className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--theme-muted)]/60"
                              >
                                <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                  {k}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words text-right">
                                  {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Modal Footer Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
                        <div className="flex flex-wrap items-center gap-2">
                          {inspectedItem.status !== 'accepted' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(inspectedItem, 'accepted')}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              <Check className="w-4 h-4" />
                              <span>{lang === 'bn' ? 'এক্সেপ্ট করুন' : 'Accept'}</span>
                            </button>
                          )}
                          {inspectedItem.status !== 'pending' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(inspectedItem, 'pending')}
                              className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5"
                            >
                              <Clock className="w-4 h-4" />
                              <span>{lang === 'bn' ? 'পেন্ডিং করুন' : 'Set Pending'}</span>
                            </button>
                          )}
                          {inspectedItem.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectReasonText('');
                                setRejectModalItem(inspectedItem);
                              }}
                              className="px-4 py-2 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold"
                            >
                              {lang === 'bn' ? 'বাতিল' : 'Reject'}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const target = inspectedItem;
                              setInspectedItem(null);
                              openEditModal(target);
                            }}
                            className="px-3.5 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 hover:bg-[var(--theme-muted)] text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItem(inspectedItem)}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'ডিলিট' : 'Delete'}</span>
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Add / Edit Product Detail Modal */}
        <AnimatePresence>
          {formOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setFormOpen(false)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.2 }}
                className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl p-6"
              >
                <div className="flex items-center justify-between pb-4 border-b border-[var(--theme-border)]">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">
                      {editingItem
                        ? lang === 'bn'
                          ? 'প্রোডাক্ট ডিটেইলস এডিট করুন'
                          : 'Edit Product Detail'
                        : lang === 'bn'
                          ? 'নতুন প্রোডাক্ট ডিটেইলস যোগ করুন'
                          : 'Add New Product Detail'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'bn'
                        ? 'জয় এজেন্ট ডাটাবেসে সরাসরি সংরক্ষিত হবে।'
                        : 'Saves directly to your Joy Agent collection.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:bg-[var(--theme-muted)]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveProductForm} className="space-y-4 pt-4 text-xs">
                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 font-semibold">
                      {formError}
                    </div>
                  )}

                  {/* Requester Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <AnimatedSelect
                        label={lang === 'bn' ? 'কোন ইউজার / কর্মী চেয়েছেন' : 'Requested By (Worker)'}
                        value={fUserId}
                        onChange={(val) => {
                          setFUserId(val);
                          setFCustomUserName('');
                        }}
                        options={workerSelectOptions}
                        placeholder={lang === 'bn' ? 'কর্মী নির্বাচন করুন...' : 'Select worker...'}
                        searchable={users.length > 5}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'অথবা ম্যানুয়াল ইউজারের নাম' : 'Or Manual User Name'}
                      </label>
                      <input
                        type="text"
                        value={fCustomUserName}
                        onChange={(e) => {
                          setFCustomUserName(e.target.value);
                          if (e.target.value.trim()) setFUserId('');
                        }}
                        placeholder={lang === 'bn' ? 'যেমন: মো: করিম মিয়া' : 'e.g. Karim Mia'}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Product Name & Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'প্রোডাক্ট / পণ্যের নাম *' : 'Product Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fProductName}
                        onChange={(e) => setFProductName(e.target.value)}
                        placeholder={lang === 'bn' ? 'যেমন: AC Compressor R32' : 'e.g. AC Compressor R32'}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                      </label>
                      <input
                        type="text"
                        value={fCategory}
                        onChange={(e) => setFCategory(e.target.value)}
                        placeholder={lang === 'bn' ? 'যেমন: এসি পার্টস / গ্যাস / টুলস' : 'e.g. AC Parts / Gas'}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Brand / Model / Code */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}
                      </label>
                      <input
                        type="text"
                        value={fBrand}
                        onChange={(e) => setFBrand(e.target.value)}
                        placeholder="Gree / Walton / LG"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'মডেল' : 'Model'}
                      </label>
                      <input
                        type="text"
                        value={fModel}
                        onChange={(e) => setFModel(e.target.value)}
                        placeholder="1.5 Ton / R32"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'প্রোডাক্ট কোড / SKU' : 'Product Code'}
                      </label>
                      <input
                        type="text"
                        value={fProductCode}
                        onChange={(e) => setFProductCode(e.target.value)}
                        placeholder="SKU-104"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] font-mono text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Quantity, Unit, Unit Price, Total Amount */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'পরিমাণ *' : 'Quantity *'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="any"
                        required
                        value={fQuantity}
                        onChange={(e) => handleQtyOrUnitPriceChange(e.target.value, fUnitPrice)}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] font-mono text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'একক (Unit)' : 'Unit'}
                      </label>
                      <input
                        type="text"
                        value={fUnit}
                        onChange={(e) => setFUnit(e.target.value)}
                        placeholder="pcs / kg / set"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'একক মূল্য (৳)' : 'Unit Price (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={fUnitPrice}
                        onChange={(e) => handleQtyOrUnitPriceChange(fQuantity, e.target.value)}
                        placeholder="0"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] font-mono text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'মোট মূল্য (৳)' : 'Total Amount (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={fAmount}
                        onChange={(e) => setFAmount(e.target.value)}
                        placeholder="0"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Date, Time, Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <AnimatedDatePicker
                        label={lang === 'bn' ? 'রিকোয়েস্ট তারিখ' : 'Request Date'}
                        value={fDate}
                        onChange={setFDate}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'রিকোয়েস্ট সময়' : 'Request Time'}
                      </label>
                      <input
                        type="text"
                        value={fTime}
                        onChange={(e) => setFTime(e.target.value)}
                        placeholder="08:20 PM"
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] font-mono text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <AnimatedSelect
                        label={lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}
                        value={fStatus}
                        onChange={(val) => setFStatus(val as ProductRequestStatus)}
                        options={[
                          { value: 'pending', label: lang === 'bn' ? 'অপেক্ষমাণ (Pending)' : 'Pending' },
                          { value: 'accepted', label: lang === 'bn' ? 'অনুমোদিত (Accepted)' : 'Accepted' },
                          { value: 'rejected', label: lang === 'bn' ? 'প্রত্যাখ্যাত (Rejected)' : 'Rejected' },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Customer, Address, Image URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'গ্রাহকের নাম (ঐচ্ছিক)' : 'Customer (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={fCustomerName}
                        onChange={(e) => setFCustomerName(e.target.value)}
                        placeholder={lang === 'bn' ? 'গ্রাহকের নাম' : 'Customer name'}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'ঠিকানা / সাইট' : 'Address / Site'}
                      </label>
                      <input
                        type="text"
                        value={fAddress}
                        onChange={(e) => setFAddress(e.target.value)}
                        placeholder={lang === 'bn' ? 'লোকেশন' : 'Location'}
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'প্রোডাক্ট ছবির URL' : 'Image URL (Optional)'}
                      </label>
                      <input
                        type="url"
                        value={fImageUrl}
                        onChange={(e) => setFImageUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Note */}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      {lang === 'bn' ? 'বিস্তারিত বিবরণ / নোট' : 'Details / Note'}
                    </label>
                    <textarea
                      rows={2}
                      value={fNote}
                      onChange={(e) => setFNote(e.target.value)}
                      placeholder={lang === 'bn' ? 'কোন কাজে বা কেন প্রোডাক্টটি প্রয়োজন...' : 'Purpose or additional details...'}
                      className="w-full p-3 rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>

                  {/* Dynamic Extra Fields ("যা যা আছে সব জিনিসগুলো যেন এড করতে পারি") */}
                  <div className="rounded-2xl border border-[var(--theme-border)] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        {lang === 'bn' ? 'অতিরিক্ত কাস্টম তথ্য (ঐচ্ছিক)' : 'Extra Custom Fields'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFExtraFields((prev) => [...prev, { key: '', value: '' }])}
                        className="px-2.5 py-1 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] font-bold text-[11px] flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ফিল্ড যোগ করুন' : 'Add Field'}</span>
                      </button>
                    </div>

                    {fExtraFields.map((pair, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={pair.key}
                          onChange={(e) =>
                            setFExtraFields((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, key: e.target.value } : p))
                            )
                          }
                          placeholder={lang === 'bn' ? 'ফিল্ড নাম (যেমন: warranty)' : 'Field key'}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--theme-muted)] text-slate-900 dark:text-white font-mono focus:outline-none"
                        />
                        <input
                          type="text"
                          value={pair.value}
                          onChange={(e) =>
                            setFExtraFields((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, value: e.target.value } : p))
                            )
                          }
                          placeholder={lang === 'bn' ? 'মান (যেমন: 1 Year)' : 'Value'}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-[var(--theme-muted)] text-slate-900 dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFExtraFields((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {!editingItem && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        {lang === 'bn' ? 'জয় এজেন্ট কালেকশন নাম' : 'Target Joy Agent Collection'}
                      </label>
                      <input
                        type="text"
                        value={fCollectionName}
                        onChange={(e) => setFCollectionName(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl bg-[var(--theme-muted)] font-mono text-slate-800 dark:text-slate-200 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--theme-border)]">
                    <button
                      type="button"
                      onClick={() => setFormOpen(false)}
                      className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 font-semibold hover:bg-[var(--theme-muted)]"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      disabled={formSubmitting}
                      className="px-5 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white font-bold disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {formSubmitting
                          ? lang === 'bn'
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : editingItem
                            ? lang === 'bn'
                              ? 'আপডেট করুন'
                              : 'Update'
                            : lang === 'bn'
                              ? 'সংরক্ষণ করুন'
                              : 'Save Product'}
                      </span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Reject Reason Modal */}
        <AnimatePresence>
          {rejectModalItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setRejectModalItem(null)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 shadow-2xl space-y-4"
              >
                <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                  {lang === 'bn' ? 'প্রোডাক্ট রিকোয়েস্ট বাতিল করুন' : 'Reject Product Request'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rejectModalItem.productName}
                </p>
                <textarea
                  rows={3}
                  value={rejectReasonText}
                  onChange={(e) => setRejectReasonText(e.target.value)}
                  placeholder={lang === 'bn' ? 'বাতিলের কারণ লিখুন (ঐচ্ছিক)...' : 'Rejection reason (optional)...'}
                  className="w-full p-3 rounded-xl bg-[var(--theme-muted)] border border-[var(--theme-border)] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalItem(null)}
                    className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {lang === 'bn' ? 'ফিরে যান' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(rejectModalItem, 'rejected', rejectReasonText)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    {lang === 'bn' ? 'নিশ্চিত বাতিল' : 'Confirm Reject'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Confirm Delete Modal */}
        <AnimatePresence>
          {confirmDeleteItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfirmDeleteItem(null)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative z-10 w-full max-w-sm rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 shadow-2xl space-y-4"
              >
                <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-600 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'প্রোডাক্ট এন্ট্রি মুছে ফেলবেন?' : 'Delete Product Entry?'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {confirmDeleteItem.productName} — {lang === 'bn' ? 'এটি জয় এজেন্ট থেকে স্থায়ীভাবে মুছে যাবে।' : 'This permanently removes it from Joy Agent.'}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteItem(null)}
                    className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDelete()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    {lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Custom Collection Name Modal */}
        <AnimatePresence>
          {collectionModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCollectionModalOpen(false)}
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                    {lang === 'bn' ? 'জয় এজেন্ট কালেকশন সেটিংস' : 'Joy Agent Collection Settings'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCollectionModalOpen(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:bg-[var(--theme-muted)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'অ্যাপ স্বয়ংক্রিয়ভাবে product_details, productDetails ও সম্পর্কিত কালেকশনগুলো স্ক্যান করে। আপনার ডাটাবেসে কালেকশনের নাম ভিন্ন হলে নিচে লিখুন:'
                    : 'Auto-discovers product_details and productDetails. Enter your exact collection name if different:'}
                </p>
                <input
                  type="text"
                  value={collectionInput}
                  onChange={(e) => setCollectionInput(e.target.value)}
                  placeholder="product_details"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--theme-muted)] border border-[var(--theme-border)] font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[var(--theme-accent)]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCustomCollection('');
                      setCollectionModalOpen(false);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-[var(--theme-border)] text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {lang === 'bn' ? 'অটো ডিটেক্ট' : 'Auto Detect'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCustomCollection(collectionInput.trim());
                      setCollectionModalOpen(false);
                      showToast(
                        lang === 'bn' ? 'কালেকশন সিঙ্ক আপডেট হয়েছে' : 'Collection binding updated'
                      );
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] text-white text-xs font-bold"
                  >
                    {lang === 'bn' ? 'সংযোগ করুন' : 'Connect'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Action Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold text-white flex items-center gap-2 ${
                toast.tone === 'danger' ? 'bg-rose-600' : 'bg-[var(--theme-accent)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
