import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
  useMotionValue,
  useTransform,
} from 'motion/react';
import {
  AlertTriangle,
  ArrowDownUp,
  BellRing,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileText,
  LayoutGrid,
  List,
  ListOrdered,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  NeedJobStatus,
  ShebaTechDuty,
  ShebaTechJob,
  ShebaTechLiveLocation,
  ShebaTechNeedJobRequest,
  ShebaTechUser,
  ShebaTechUserAdmin,
} from '../../types/shebatech';
import {
  deleteNeedJobRequest,
  isLiveNow,
  updateNeedJobRequest,
} from '../../firebase/shebatechService';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface NeedJobTabProps {
  lang: 'bn' | 'en';
  requests: ShebaTechNeedJobRequest[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  users: ShebaTechUser[];
  jobs: ShebaTechJob[];
  liveLocs: ShebaTechLiveLocation[];
  duties: ShebaTechDuty[];
  activeCollections: string[];
  customCollection: string;
  onChangeCustomCollection: (col: string) => void;
  currentAdmin: ShebaTechUserAdmin | null;
  onInspectUser?: (userId: string) => void;
  onAssignJob: (workerId: string) => void;
}

type ViewMode = 'serial' | 'cards' | 'table';
type StatusFilter = 'all' | 'pending' | 'assigned' | 'resolved';
type SortOrder = 'newest' | 'oldest';

const KNOWN_RAW_KEYS = new Set([
  'userId',
  'uid',
  'workerId',
  'technicianId',
  'techId',
  'employeeId',
  'senderId',
  'createdBy',
  'userName',
  'workerName',
  'name',
  'fullName',
  'technicianName',
  'techName',
  'employeeName',
  'senderName',
  'requestedByName',
  'userPhone',
  'phone',
  'mobile',
  'phoneNumber',
  'contact',
  'workerPhone',
  'userPhotoUrl',
  'userPhoto',
  'photoUrl',
  'workerPhoto',
  'technicianPhoto',
  'avatarUrl',
  'photo',
  'imageUrl',
  'image',
  'role',
  'workerRole',
  'designation',
  'userRole',
  'type',
  'title',
  'subject',
  'headline',
  'header',
  'reason',
  'message',
  'note',
  'notes',
  'description',
  'details',
  'body',
  'text',
  'comment',
  'summary',
  'msg',
  'locationName',
  'location',
  'area',
  'address',
  'zone',
  'site',
  'place',
  'lat',
  'latitude',
  'lng',
  'lon',
  'longitude',
  'geo',
  'date',
  'requestDate',
  'sentDate',
  'scheduledDate',
  'time',
  'requestTime',
  'sentTime',
  'status',
  'requestStatus',
  'state',
  'notificationStatus',
  'isRead',
  'read',
  'seen',
  'assignedJobId',
  'jobId',
  'handledBy',
  'acceptedBy',
  'approvedBy',
  'handledByName',
  'acceptedByName',
  'approvedByName',
  'serial',
  'serialNo',
  'serialNumber',
  'order',
  'seq',
  'createdAt',
  'sentAt',
  'requestedAt',
  'timestamp',
  'ts',
  'timeMs',
  'updatedAt',
]);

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

function toMs(val: unknown): number {
  if (!val) return 0;
  try {
    if (typeof (val as any)?.toMillis === 'function') return (val as any).toMillis();
    if (typeof (val as any)?.toDate === 'function') {
      const d = (val as any).toDate();
      if (d instanceof Date && !isNaN(d.getTime())) return d.getTime();
    }
    if (val instanceof Date && !isNaN(val.getTime())) return val.getTime();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val < 10000000000 ? val * 1000 : val;
    }
    if (typeof (val as any)?.seconds === 'number') {
      return (val as any).seconds * 1000 + Math.floor(((val as any).nanoseconds || 0) / 1000000);
    }
    if (typeof (val as any)?._seconds === 'number') {
      return (val as any)._seconds * 1000 + Math.floor(((val as any)._nanoseconds || 0) / 1000000);
    }
    if (typeof val === 'string' && val.trim() !== '') {
      const num = Number(val);
      if (!Number.isNaN(num) && num > 0) return num < 10000000000 ? num * 1000 : num;
      const parsed = Date.parse(val);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    return 0;
  }
  return 0;
}

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTimeAgoLabel(ms: number, lang: 'bn' | 'en'): string {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return lang === 'bn' ? 'এইমাত্র' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'bn' ? `${diffMin} মি. আগে` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'bn' ? `${diffHr} ঘণ্টা আগে` : `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return lang === 'bn' ? `${diffDays} দিন আগে` : `${diffDays}d ago`;
}

function formatDateTimeInfo(item: ShebaTechNeedJobRequest, lang: 'bn' | 'en') {
  const ms = toMs(item.createdAt) || toMs(item.updatedAt);
  let dateStr = item.date || '';
  if (!dateStr && ms > 0) {
    const d = new Date(ms);
    dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }

  let timeStr = item.time || '';
  if (!timeStr && ms > 0) {
    try {
      timeStr = new Date(ms).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      timeStr = '';
    }
  }

  const timeAgo = formatTimeAgoLabel(ms, lang);
  return { ms, dateStr, timeStr, timeAgo };
}

function getStatusMeta(status: NeedJobStatus, lang: 'bn' | 'en') {
  if (status === 'assigned') {
    return {
      label: lang === 'bn' ? 'জব দেওয়া হয়েছে' : 'Job Assigned',
      textTone: 'text-emerald-600 dark:text-emerald-400',
      surfaceTone:
        'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      Icon: Briefcase,
    };
  }
  if (status === 'resolved') {
    return {
      label: lang === 'bn' ? 'সমাধানকৃত' : 'Resolved',
      textTone: 'text-sky-600 dark:text-sky-400',
      surfaceTone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
      Icon: CheckCircle2,
    };
  }
  if (status === 'dismissed') {
    return {
      label: lang === 'bn' ? 'বাতিল' : 'Dismissed',
      textTone: 'text-rose-600 dark:text-rose-400',
      surfaceTone: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
      Icon: X,
    };
  }
  return {
    label: lang === 'bn' ? 'জব প্রয়োজন (অপেক্ষমাণ)' : 'Waiting for Job',
    textTone: 'text-amber-600 dark:text-amber-400',
    surfaceTone: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    Icon: BellRing,
  };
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
        className={`${sizeClass} rounded-2xl overflow-hidden shrink-0 ring-2 ring-[var(--theme-accent-soft)] bg-[var(--theme-muted)] shadow-md`}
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
      className={`${sizeClass} rounded-2xl shrink-0 ring-2 ring-[var(--theme-accent-soft)] bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white flex items-center justify-center font-extrabold ${textClass} shadow-md select-none`}
    >
      {initials}
    </div>
  );
}

interface NeedJobCardProps {
  item: ShebaTechNeedJobRequest;
  serialNumber: number;
  idx: number;
  lang: 'bn' | 'en';
  worker: {
    userId: string;
    name: string;
    photoUrl?: string;
    phone: string;
    role: string;
  };
  dt: { ms: number; dateStr: string; timeStr: string; timeAgo: string };
  activeJobCount: number;
  isOnDutyNow: boolean;
  isBusy: boolean;
  onInspect: () => void;
  onInspectUser?: (userId: string) => void;
  onAssignJob: () => void;
  onUpdateStatus: (status: NeedJobStatus) => void;
  onDelete: () => void;
}

/**
 * Serial-by-serial sleek card row with staggered slide-up entrance & smooth press feedback
 */
function SerialListItemCard({
  item,
  serialNumber,
  idx,
  lang,
  worker,
  dt,
  activeJobCount,
  isOnDutyNow,
  isBusy,
  onInspect,
  onInspectUser,
  onAssignJob,
  onUpdateStatus,
  onDelete,
}: NeedJobCardProps) {
  const statusMeta = getStatusMeta(item.status, lang);
  const StatusIcon = statusMeta.Icon;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 22, x: -12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 18, scale: 0.97 }}
      transition={{
        duration: 0.36,
        delay: Math.min(idx * 0.055, 0.72),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      onClick={onInspect}
      className="cursor-pointer rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]/55 p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.48)] transition-colors group"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left & Center: Serial Badge + Worker Avatar + Hierarchy Details */}
        <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
          {/* Clear Serial Badge (#1, #2, #3...) */}
          <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
            <div className="min-w-[44px] h-11 px-2.5 rounded-2xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/25 text-[var(--theme-accent-text)] font-mono tabular-nums font-extrabold text-sm flex items-center justify-center shadow-2xs">
              #{serialNumber}
            </div>
          </div>

          <div
            onClick={(e) => {
              if (onInspectUser && worker.userId) {
                e.stopPropagation();
                onInspectUser(worker.userId);
              }
            }}
            className={onInspectUser && worker.userId ? 'cursor-pointer shrink-0' : 'shrink-0'}
          >
            <WorkerAvatar
              name={worker.name}
              photoUrl={worker.photoUrl}
              sizeClass="w-12 h-12"
              textClass="text-sm"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            {/* Header Row: Title / Worker Name + Clean Unboxed Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {worker.role === 'helper'
                      ? lang === 'bn'
                        ? 'হেল্পার'
                        : 'Helper'
                      : lang === 'bn'
                        ? 'টেকনিশিয়ান'
                        : 'Technician'}
                  </span>
                  {isOnDutyNow && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {lang === 'bn' ? 'অন ডিউটি' : 'On Duty'}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      activeJobCount === 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {activeJobCount === 0
                      ? lang === 'bn'
                        ? '০টি চলমান জব (ফ্রি)'
                        : '0 active jobs (Idle)'
                      : lang === 'bn'
                        ? `${activeJobCount}টি চলমান জব`
                        : `${activeJobCount} active jobs`}
                  </span>
                  {item.collectionName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {item.collectionName}
                      </span>
                    </>
                  )}
                </div>

                <h3 className="text-base font-extrabold text-slate-950 dark:text-white leading-snug mt-0.5 break-words group-hover:text-[var(--theme-accent-text)] transition-colors flex items-center gap-1.5">
                  <span>{item.title ? `${item.title} — ${worker.name}` : worker.name}</span>
                  <ChevronRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
                </h3>
              </div>

              {/* Status Badge (mobile/tablet inline placement) */}
              <div
                className={`lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 whitespace-nowrap ${statusMeta.surfaceTone}`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                <span>{statusMeta.label}</span>
              </div>
            </div>

            {/* Message Body (Unclipped full description) */}
            {item.message && (
              <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                {item.message}
              </p>
            )}

            {/* Key Details Footer Row: Phone + Location + Timestamp */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
              {worker.phone && (
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{worker.phone}</span>
                </span>
              )}

              {(item.locationName || (item.lat && item.lng)) && (
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="break-words">
                    {item.locationName || `${item.lat?.toFixed(4)}, ${item.lng?.toFixed(4)}`}
                  </span>
                  {item.lat && item.lng && (
                    <a
                      href={`https://www.google.com/maps?q=${item.lat},${item.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--theme-accent-text)] hover:underline ml-1 shrink-0"
                    >
                      <span>{lang === 'bn' ? 'ম্যাপ' : 'Map'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[var(--theme-accent-text)] shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {dt.dateStr || '—'}
                  {dt.timeStr ? ` · ${dt.timeStr}` : ''}
                </span>
                {dt.timeAgo && (
                  <span className="text-[11px] text-[var(--theme-accent-text)] font-sans font-semibold">
                    ({dt.timeAgo})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Status + Action Controls */}
        <div
          className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--theme-border)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap ${statusMeta.surfaceTone}`}
          >
            <StatusIcon className="w-3.5 h-3.5" />
            <span>{statusMeta.label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={isBusy}
              onClick={onAssignJob}
              className="py-2 px-3.5 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'জব দিন' : 'Assign Job'}</span>
            </motion.button>

            {item.status !== 'resolved' ? (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                disabled={isBusy}
                onClick={() => onUpdateStatus('resolved')}
                className="py-2 px-3 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/25 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'দেখেছি' : 'Mark Seen'}</span>
              </motion.button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                disabled={isBusy}
                onClick={() => onUpdateStatus('pending')}
                className="py-2 px-3 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'পেন্ডিং' : 'Reopen'}</span>
              </motion.button>
            )}

            <button
              type="button"
              onClick={onDelete}
              className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              title={lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
              aria-label="Delete notification"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

/**
 * 3D Perspective Tilt Grid Card with Serial Number Badge
 */
function NeedJob3DCard({
  item,
  serialNumber,
  idx,
  lang,
  worker,
  dt,
  activeJobCount,
  isOnDutyNow,
  isBusy,
  onInspect,
  onInspectUser,
  onAssignJob,
  onUpdateStatus,
  onDelete,
}: NeedJobCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springCfg = { stiffness: 260, damping: 24, mass: 0.55 };
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), springCfg);
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), springCfg);
  const glowX = useSpring(useTransform(mouseX, [-0.5, 0.5], [15, 85]), springCfg);
  const glowY = useSpring(useTransform(mouseY, [-0.5, 0.5], [15, 85]), springCfg);
  const specularBg = useTransform(
    [glowX, glowY],
    ([gx, gy]) =>
      `radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.16), transparent 62%)`
  );

  const statusMeta = getStatusMeta(item.status, lang);
  const StatusIcon = statusMeta.Icon;

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const xPct = (e.clientX - rect.left) / rect.width - 0.5;
    const yPct = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(xPct);
    mouseY.set(yPct);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <motion.article
      ref={cardRef}
      layout
      initial={{ opacity: 0, y: 26, rotateX: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: -10 }}
      transition={{
        duration: 0.38,
        delay: Math.min(idx * 0.05, 0.55),
        ease: [0.16, 1, 0.3, 1],
      }}
      style={{
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      whileHover={{ y: -6 }}
      whileTap={{ scale: 0.985 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]/60 p-5 flex flex-col justify-between gap-4 shadow-[0_18px_36px_-16px_rgba(15,23,42,0.18),0_5px_0_0_var(--theme-border)] dark:shadow-[0_22px_38px_-14px_rgba(0,0,0,0.58),0_4px_0_0_rgba(255,255,255,0.05)] transition-colors group overflow-hidden"
    >
      <motion.div
        aria-hidden="true"
        style={{ background: specularBg }}
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />

      <div className="relative z-10 space-y-3.5" style={{ transform: 'translateZ(18px)' }}>
        <div className="flex items-start justify-between gap-2.5">
          <div
            className={`flex items-center gap-3 min-w-0 flex-1 ${
              onInspectUser && worker.userId ? 'cursor-pointer' : ''
            }`}
            onClick={() => {
              if (onInspectUser && worker.userId) {
                onInspectUser(worker.userId);
              } else {
                onInspect();
              }
            }}
          >
            <div className="relative shrink-0">
              <WorkerAvatar
                name={worker.name}
                photoUrl={worker.photoUrl}
                sizeClass="w-12 h-12"
                textClass="text-sm"
              />
              <span className="absolute -top-2 -left-2 min-w-[24px] h-6 px-1.5 rounded-lg bg-[var(--theme-accent)] text-white font-mono tabular-nums text-[10px] font-extrabold flex items-center justify-center shadow-sm">
                #{serialNumber}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {worker.role === 'helper'
                    ? lang === 'bn'
                      ? 'হেল্পার'
                      : 'Helper'
                    : lang === 'bn'
                      ? 'টেকনিশিয়ান'
                      : 'Technician'}
                </span>
                {isOnDutyNow && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {lang === 'bn' ? 'অন ডিউটি' : 'On Duty'}
                    </span>
                  </>
                )}
              </div>

              <h3 className="text-[15px] font-extrabold text-slate-950 dark:text-white leading-snug mt-0.5 truncate group-hover:text-[var(--theme-accent-text)] transition-colors flex items-center gap-1">
                <span className="truncate">{worker.name}</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0" />
              </h3>

              {worker.phone && (
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3 shrink-0" />
                  <span>{worker.phone}</span>
                </div>
              )}
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 whitespace-nowrap ${statusMeta.surfaceTone}`}
          >
            <StatusIcon className="w-3.5 h-3.5" />
            <span>{statusMeta.label}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[var(--theme-muted)]/80 border border-[var(--theme-border)]/70">
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-[var(--theme-accent-text)] shrink-0" />
              <span>{lang === 'bn' ? 'পাঠানোর সময়' : 'Sent At'}</span>
            </div>
            <div className="text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white mt-0.5 truncate">
              {dt.dateStr || '—'}
              {dt.timeStr ? ` · ${dt.timeStr}` : ''}
            </div>
            {dt.timeAgo && (
              <div className="text-[10px] font-semibold text-[var(--theme-accent-text)] mt-0.5">
                {dt.timeAgo}
              </div>
            )}
          </div>

          <div className="text-right min-w-0">
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'হাতে চলমান জব' : 'Active Jobs'}
            </div>
            <div
              className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${
                activeJobCount === 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {activeJobCount === 0
                ? lang === 'bn'
                  ? '০ টি (ফ্রি)'
                  : '0 (Idle)'
                : lang === 'bn'
                  ? `${activeJobCount} টি`
                  : `${activeJobCount} active`}
            </div>
          </div>
        </div>

        {(item.title || item.message) && (
          <div
            onClick={onInspect}
            className="cursor-pointer rounded-2xl bg-[var(--theme-canvas)]/70 border border-[var(--theme-border)] p-3.5 space-y-1 hover:border-[var(--theme-accent)]/40 transition-colors"
          >
            {item.title && (
              <div className="text-xs font-extrabold text-slate-900 dark:text-white break-words">
                {item.title}
              </div>
            )}
            {item.message && (
              <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                {item.message}
              </p>
            )}
          </div>
        )}

        {(item.locationName || (item.lat && item.lng)) && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span className="truncate font-medium">
                {item.locationName || `${item.lat?.toFixed(4)}, ${item.lng?.toFixed(4)}`}
              </span>
            </div>
            {item.lat && item.lng && (
              <a
                href={`https://www.google.com/maps?q=${item.lat},${item.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--theme-accent-text)] hover:underline shrink-0 whitespace-nowrap"
              >
                <span>{lang === 'bn' ? 'ম্যাপ' : 'Map'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </div>

      <div
        className="relative z-10 flex flex-wrap items-center gap-1.5 pt-3 border-t border-[var(--theme-border)]"
        style={{ transform: 'translateZ(24px)' }}
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          type="button"
          disabled={isBusy}
          onClick={onAssignJob}
          className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'জব দিন' : 'Assign Job'}</span>
        </motion.button>

        {item.status !== 'resolved' ? (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            disabled={isBusy}
            onClick={() => onUpdateStatus('resolved')}
            className="py-2 px-3 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/25 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'দেখেছি' : 'Mark Seen'}</span>
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            disabled={isBusy}
            onClick={() => onUpdateStatus('pending')}
            className="py-2 px-3 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'পেন্ডিং' : 'Reopen'}</span>
          </motion.button>
        )}

        <button
          type="button"
          onClick={onInspect}
          className="p-2 rounded-xl border border-[var(--theme-border)] text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-muted)] transition-colors"
          title={lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}
          aria-label="Inspect need job notification"
        >
          <FileText className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
          title={lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
          aria-label="Delete notification"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.article>
  );
}

export function NeedJobTab({
  lang,
  requests,
  loading = false,
  error = null,
  onRetry,
  users,
  jobs,
  liveLocs,
  duties,
  activeCollections,
  customCollection,
  onChangeCustomCollection,
  currentAdmin,
  onInspectUser,
  onAssignJob,
}: NeedJobTabProps) {
  const todayStr = useMemo(() => getLocalTodayStr(), []);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterWorker, setFilterWorker] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('serial');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inspectedItem, setInspectedItem] = useState<{
    item: ShebaTechNeedJobRequest;
    serialNumber: number;
  } | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<ShebaTechNeedJobRequest | null>(null);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [collectionInput, setCollectionInput] = useState(customCollection);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  const showToast = (text: string, tone: 'success' | 'danger' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const userLookup = useMemo(() => {
    const byId = new Map<string, ShebaTechUser>();
    const byName = new Map<string, ShebaTechUser>();
    users.forEach((u) => {
      if (u.userId) byId.set(u.userId, u);
      if (u.name) byName.set(u.name.trim().toLowerCase(), u);
    });
    return { byId, byName };
  }, [users]);

  const liveMap = useMemo(() => {
    const m = new Map<string, ShebaTechLiveLocation>();
    liveLocs.forEach((l) => {
      if (l.userId) m.set(l.userId, l);
    });
    return m;
  }, [liveLocs]);

  const todayDutySet = useMemo(() => {
    const s = new Set<string>();
    duties.forEach((d) => {
      if (d.date === todayStr && d.startAt && !d.endAt) {
        s.add(d.userId);
      }
    });
    return s;
  }, [duties, todayStr]);

  const activeJobsCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((j) => {
      if (j.assignedTo && (j.status === 'assigned' || j.status === 'in_progress')) {
        counts.set(j.assignedTo, (counts.get(j.assignedTo) || 0) + 1);
      }
    });
    return counts;
  }, [jobs]);

  const resolveWorker = (item: ShebaTechNeedJobRequest) => {
    const byId = item.userId ? userLookup.byId.get(item.userId) : undefined;
    const byName =
      !byId && item.userName
        ? userLookup.byName.get(item.userName.trim().toLowerCase())
        : undefined;
    const matched = byId || byName;
    const uid = matched?.userId || item.userId || '';
    return {
      user: matched,
      userId: uid,
      name:
        matched?.name ||
        item.userName ||
        (lang === 'bn' ? 'অজানা কর্মী' : 'Unknown Worker'),
      photoUrl: matched?.photoUrl || item.userPhotoUrl,
      phone: matched?.phone || item.userPhone || '',
      role: matched?.role || item.role || 'technician',
    };
  };

  // Sequential sorting (newest-first or oldest-first, respecting explicit serialNo if present)
  const sortedRequests = useMemo(() => {
    return [...requests].sort((a, b) => {
      if (a.serialNo !== undefined && b.serialNo !== undefined && a.serialNo !== b.serialNo) {
        return sortOrder === 'oldest' ? a.serialNo - b.serialNo : b.serialNo - a.serialNo;
      }
      const tb = formatDateTimeInfo(b, lang);
      const ta = formatDateTimeInfo(a, lang);
      const msB = tb.ms || (tb.dateStr ? Date.parse(tb.dateStr) : 0);
      const msA = ta.ms || (ta.dateStr ? Date.parse(ta.dateStr) : 0);
      if (msB !== msA) {
        return sortOrder === 'oldest' ? msA - msB : msB - msA;
      }
      return (a.id || '').localeCompare(b.id || '');
    });
  }, [requests, sortOrder, lang]);

  // Metrics
  const kpiStats = useMemo(() => {
    let pending = 0;
    let assigned = 0;
    let resolved = 0;
    let todayCount = 0;
    const uniqueIdleWorkers = new Set<string>();

    sortedRequests.forEach((r) => {
      if (r.status === 'pending') {
        pending += 1;
        if (r.userId || r.userName) uniqueIdleWorkers.add(r.userId || r.userName);
      } else if (r.status === 'assigned') {
        assigned += 1;
      } else if (r.status === 'resolved') {
        resolved += 1;
      }
      const dt = formatDateTimeInfo(r, lang);
      if (dt.dateStr === todayStr) todayCount += 1;
    });

    return {
      total: sortedRequests.length,
      pending,
      assigned,
      resolved,
      todayCount,
      uniqueIdleCount: uniqueIdleWorkers.size,
    };
  }, [sortedRequests, todayStr, lang]);

  const workerOptions: SelectOption[] = useMemo(() => {
    const seen = new Map<string, string>();
    sortedRequests.forEach((r) => {
      const w = resolveWorker(r);
      const key = w.userId || w.name;
      if (key && !seen.has(key)) seen.set(key, w.name);
    });
    return [
      { value: 'all', label: lang === 'bn' ? 'সব কর্মী' : 'All Workers' },
      ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [sortedRequests, lang, userLookup]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedRequests.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      const w = resolveWorker(item);
      if (filterWorker !== 'all') {
        const key = w.userId || w.name;
        if (key !== filterWorker) return false;
      }
      const dt = formatDateTimeInfo(item, lang);
      if (filterDate && dt.dateStr !== filterDate) return false;

      if (q) {
        const haystack = [
          w.name,
          w.phone,
          w.userId,
          item.title,
          item.message,
          item.locationName,
          dt.dateStr,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [sortedRequests, statusFilter, filterWorker, filterDate, searchQuery, lang, userLookup]);

  const hasActiveFilters = Boolean(
    statusFilter !== 'all' || filterWorker !== 'all' || filterDate || searchQuery.trim()
  );

  const resetFilters = () => {
    setStatusFilter('all');
    setFilterWorker('all');
    setFilterDate('');
    setSearchQuery('');
  };

  const handleUpdateStatus = async (item: ShebaTechNeedJobRequest, nextStatus: NeedJobStatus) => {
    if (!item.id) return;
    setBusyId(item.id);
    try {
      await updateNeedJobRequest(
        item.id,
        {
          status: nextStatus,
          isRead: true,
          handledBy: currentAdmin?.id || 'admin',
          handledByName: currentAdmin?.name || 'Admin',
        },
        item.collectionName || 'job_needed'
      );
      if (inspectedItem?.item.id === item.id) {
        setInspectedItem({
          ...inspectedItem,
          item: { ...inspectedItem.item, status: nextStatus, isRead: true },
        });
      }
      showToast(
        nextStatus === 'assigned'
          ? lang === 'bn'
            ? 'স্ট্যাটাস আপডেট হয়েছে: জব দেওয়া হয়েছে'
            : 'Marked as Job Assigned'
          : nextStatus === 'resolved'
            ? lang === 'bn'
              ? 'নোটিফিকেশন সমাধানকৃত হিসেবে চিহ্নিত হয়েছে'
              : 'Notification marked resolved'
            : lang === 'bn'
              ? 'পেন্ডিং হিসেবে সেট করা হয়েছে'
              : 'Reopened as Pending'
      );
    } catch {
      showToast(lang === 'bn' ? 'আপডেট করতে সমস্যা হয়েছে' : 'Failed to update status', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignJobFromRequest = async (item: ShebaTechNeedJobRequest) => {
    const w = resolveWorker(item);
    if (item.id && item.status !== 'assigned') {
      try {
        await updateNeedJobRequest(
          item.id,
          {
            status: 'assigned',
            isRead: true,
            handledBy: currentAdmin?.id || 'admin',
            handledByName: currentAdmin?.name || 'Admin',
          },
          item.collectionName || 'job_needed'
        );
      } catch {
        // Navigate to job assignment even if status update fails
      }
    }
    setInspectedItem(null);
    onAssignJob(w.userId);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem?.id) return;
    setBusyId(confirmDeleteItem.id);
    try {
      await deleteNeedJobRequest(
        confirmDeleteItem.id,
        confirmDeleteItem.collectionName || 'job_needed'
      );
      if (inspectedItem?.item.id === confirmDeleteItem.id) {
        setInspectedItem(null);
      }
      setConfirmDeleteItem(null);
      showToast(lang === 'bn' ? 'নোটিফিকেশন মুছে ফেলা হয়েছে' : 'Notification deleted');
    } catch {
      showToast(lang === 'bn' ? 'মুছে ফেলতে সমস্যা হয়েছে' : 'Failed to delete', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Serial',
      'Worker Name',
      'Worker ID',
      'Phone',
      'Role',
      'Date',
      'Time',
      'Location',
      'Title',
      'Message',
      'Status',
      'Collection',
    ];
    const escapeCell = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = filteredRequests.map((item, idx) => {
      const w = resolveWorker(item);
      const dt = formatDateTimeInfo(item, 'en');
      return [
        `#${item.serialNo ?? idx + 1}`,
        w.name,
        w.userId,
        w.phone,
        w.role,
        dt.dateStr,
        dt.timeStr,
        item.locationName || '',
        item.title || '',
        item.message || '',
        item.status,
        item.collectionName || 'job_needed',
      ]
        .map(escapeCell)
        .join(',');
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `job-needed-serial-list-${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const extraRawEntries = useMemo(() => {
    if (!inspectedItem?.item?.rawData) return [];
    return Object.entries(inspectedItem.item.rawData).filter(
      ([k, v]) => !KNOWN_RAW_KEYS.has(k) && v !== null && v !== undefined && v !== ''
    );
  }, [inspectedItem]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-10" style={{ perspective: '1300px' }}>
        {/* Layered Hero Header */}
        <motion.section
          initial={{ opacity: 0, y: 18, rotateX: 6 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-panel-from),var(--theme-panel-via),var(--theme-panel-to))] text-white p-6 lg:p-7 shadow-[0_24px_48px_-18px_rgba(15,23,42,0.45),0_6px_0_0_rgba(15,23,42,0.18)]"
        >
          <motion.div
            animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -right-8 -top-10 w-44 h-44 rounded-3xl bg-white/10 backdrop-blur-xs border border-white/15 rotate-12"
          />
          <motion.div
            animate={{ y: [0, 10, 0], rotate: [0, -6, 0] }}
            transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute right-24 -bottom-12 w-32 h-32 rounded-3xl bg-white/8 border border-white/10 -rotate-12"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
                <BellRing className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'bn'
                    ? 'ফিল্ড স্টাফ কাজের অপেক্ষা সিরিয়াল তালিকা'
                    : 'Sequential Job Needed Feed'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-white/75">
                  {activeCollections.join(', ')}
                </span>
              </div>

              <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-balance">
                {lang === 'bn'
                  ? 'নিড এ জব / জব রিকোয়েস্ট (#১ থেকে ক্রমানুসারে)'
                  : 'Need a Job Requests (Serial List)'}
              </h1>

              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-xl">
                {lang === 'bn'
                  ? 'যাদের হাতে বর্তমানে কোনো জব নেই তাদের পাঠানো রিকোয়েস্টগুলো জয় এজেন্ট থেকে এনে সিরিয়াল নম্বরসহ (#১, #২, #৩...) দেখানো হয়েছে।'
                  : 'Every worker job-needed request fetched live from Joy Agent and ordered cleanly with sequential serial numbers (#1, #2, #3...).'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="hidden sm:flex items-center justify-center mr-1">
                <FloatingIsoCube3D size={38} accent="violet" />
              </div>
              {onRetry && (
                <motion.button
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={onRetry}
                  className="px-3.5 py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 text-white text-xs font-bold flex items-center gap-2 backdrop-blur-xs transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
                </motion.button>
              )}

              <motion.button
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => {
                  setCollectionInput(customCollection);
                  setCollectionModalOpen(true);
                }}
                className="px-3.5 py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 text-white text-xs font-bold flex items-center gap-2 backdrop-blur-xs transition-colors whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'কালেকশন সেটিংস' : 'Collection'}</span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2.5 rounded-2xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-2 shadow-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'রিপোর্ট ডাউনলোড' : 'Export CSV'}</span>
              </motion.button>
            </div>
          </div>
        </motion.section>

        {/* KPI Stat Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" style={{ perspective: '1200px' }}>
          {[
            {
              label: lang === 'bn' ? 'অপেক্ষমাণ রিকোয়েস্ট' : 'Waiting for Job',
              value: kpiStats.pending,
              sub:
                lang === 'bn'
                  ? `${kpiStats.uniqueIdleCount} জন কর্মী ফ্রি আছেন`
                  : `${kpiStats.uniqueIdleCount} idle crew members`,
              icon: BellRing,
              tone: 'text-amber-600 dark:text-amber-400',
              bg: 'bg-amber-500/12',
            },
            {
              label: lang === 'bn' ? 'আজকের রিকোয়েস্ট' : "Today's Requests",
              value: kpiStats.todayCount,
              sub: lang === 'bn' ? 'আজ পাঠানো হয়েছে' : 'Sent today',
              icon: Sparkles,
              tone: 'text-[var(--theme-accent-text)]',
              bg: 'bg-[var(--theme-accent-soft)]',
            },
            {
              label: lang === 'bn' ? 'জব দেওয়া হয়েছে' : 'Jobs Assigned',
              value: kpiStats.assigned,
              sub: lang === 'bn' ? 'সরাসরি জব পেয়েছেন' : 'Dispatched from feed',
              icon: Briefcase,
              tone: 'text-emerald-600 dark:text-emerald-400',
              bg: 'bg-emerald-500/12',
            },
            {
              label: lang === 'bn' ? 'মোট সিরিয়াল এন্ট্রি' : 'Total Serial Items',
              value: kpiStats.total,
              sub: lang === 'bn' ? 'সর্বমোট ডাটাবেজ রেকর্ড' : 'All synced records',
              icon: Users,
              tone: 'text-sky-600 dark:text-sky-400',
              bg: 'bg-sky-500/12',
            },
          ].map((stat, i) => {
            const Icon = stat.icon;
            return (
              <Tilt3DCard
                key={stat.label}
                delay={i * 0.05}
                maxTilt={5.5}
                hoverLift={-5}
                className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 lg:p-5 shadow-[0_14px_28px_-16px_rgba(15,23,42,0.14),0_4px_0_0_var(--theme-border)] dark:shadow-[0_16px_30px_-14px_rgba(0,0,0,0.5),0_3px_0_0_rgba(255,255,255,0.04)] flex items-start justify-between gap-3 h-full"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {stat.label}
                  </div>
                  <div className="text-2xl lg:text-3xl font-extrabold text-slate-950 dark:text-white mt-1.5">
                    <AnimatedCounter value={stat.value} />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {stat.sub}
                  </div>
                </div>
                <div
                  className={`w-11 h-11 rounded-2xl ${stat.bg} ${stat.tone} flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </Tilt3DCard>
            );
          })}
        </div>

        {/* Interactive Filter & Sequential Order Toolbar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.12 }}
          className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-4 shadow-xs space-y-3"
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Segmented Status Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[var(--theme-muted)] w-fit">
              {(
                [
                  { id: 'all', bn: 'সবগুলো', en: 'All', count: kpiStats.total },
                  { id: 'pending', bn: 'অপেক্ষমাণ', en: 'Waiting', count: kpiStats.pending },
                  { id: 'assigned', bn: 'জব দেওয়া হয়েছে', en: 'Assigned', count: kpiStats.assigned },
                  { id: 'resolved', bn: 'সমাধানকৃত', en: 'Resolved', count: kpiStats.resolved },
                ] as const
              ).map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      isActive
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="needJobStatusFilterBg"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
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

            {/* Search + Worker Filter + Date + Order + View Mode */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-initial min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'কর্মীর নাম, মেসেজ বা এলাকা খুঁজুন...'
                      : 'Search worker, message, or area...'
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

              <div className="w-48">
                <AnimatedSelect
                  value={filterWorker}
                  onChange={setFilterWorker}
                  options={workerOptions}
                  searchable={workerOptions.length > 5}
                  placeholder={lang === 'bn' ? 'কর্মী ফিল্টার...' : 'Filter worker...'}
                />
              </div>

              <div className="w-44">
                <AnimatedDatePicker
                  value={filterDate}
                  onChange={setFilterDate}
                  placeholder={lang === 'bn' ? 'তারিখ নির্বাচন...' : 'Pick date...'}
                />
              </div>

              {/* Sequential Order Toggle (#1 Newest vs Oldest) */}
              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
                className="px-3 py-2 rounded-xl bg-[var(--theme-muted)] hover:bg-[var(--theme-border)]/60 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                title={lang === 'bn' ? 'সিরিয়াল ক্রম পরিবর্তন করুন' : 'Toggle serial order'}
              >
                <ArrowDownUp className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
                <span>
                  {sortOrder === 'newest'
                    ? lang === 'bn'
                      ? 'নতুন আগে (#1)'
                      : 'Newest (#1)'
                    : lang === 'bn'
                      ? 'পুরাতন আগে (#1)'
                      : 'Oldest (#1)'}
                </span>
              </button>

              {/* View Mode Switcher: Serial List / 3D Cards / Table */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--theme-muted)]">
                <button
                  type="button"
                  onClick={() => setViewMode('serial')}
                  className={`relative p-1.5 rounded-lg transition-colors ${
                    viewMode === 'serial'
                      ? 'text-[var(--theme-accent-text)]'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title={lang === 'bn' ? 'সিরিয়াল লিস্ট' : 'Serial List'}
                  aria-label="Serial list view"
                >
                  {viewMode === 'serial' && (
                    <motion.span
                      layoutId="needJobViewBg"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[var(--theme-card)] shadow-xs"
                    />
                  )}
                  <ListOrdered className="w-4 h-4 relative z-10" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`relative p-1.5 rounded-lg transition-colors ${
                    viewMode === 'cards'
                      ? 'text-[var(--theme-accent-text)]'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title={lang === 'bn' ? '৩ডি কার্ড গ্রিড' : '3D Card Grid'}
                  aria-label="3D Cards view"
                >
                  {viewMode === 'cards' && (
                    <motion.span
                      layoutId="needJobViewBg"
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
                  title={lang === 'bn' ? 'কম্প্যাক্ট টেবিল' : 'Compact Table'}
                  aria-label="Table view"
                >
                  {viewMode === 'table' && (
                    <motion.span
                      layoutId="needJobViewBg"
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

        {/* Main Content Area: Loading -> Error -> Empty -> Serial / 3D Cards / Table */}
        <AnimatePresence mode="wait">
          {loading && requests.length === 0 ? (
            <motion.div
              key="loading-need-job"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {[0, 1, 2, 3, 4].map((skeletonIdx) => (
                <motion.div
                  key={skeletonIdx}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: skeletonIdx * 0.06 }}
                  className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 animate-pulse"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[var(--theme-muted)] shrink-0" />
                      <div className="w-12 h-12 rounded-2xl bg-[var(--theme-muted)] shrink-0" />
                      <div className="space-y-2 flex-1 max-w-md">
                        <div className="h-3 w-28 rounded-full bg-[var(--theme-muted)]" />
                        <div className="h-4 w-48 rounded-full bg-[var(--theme-muted)]" />
                        <div className="h-3 w-full rounded-full bg-[var(--theme-muted)]" />
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                      <div className="h-9 w-24 rounded-xl bg-[var(--theme-muted)]" />
                      <div className="h-9 w-20 rounded-xl bg-[var(--theme-muted)]" />
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          ) : error && requests.length === 0 ? (
            <motion.div
              key="error-need-job"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-rose-500/30 py-14 px-6 text-center space-y-3.5 shadow-[0_14px_30px_-16px_rgba(225,29,72,0.18)]"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'bn'
                  ? 'ডাটাবেজ থেকে তথ্য আনতে সমস্যা হয়েছে'
                  : 'Unable to Load Job Needed Records'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed break-words">
                {error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCollectionInput(customCollection);
                    setCollectionModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-[var(--theme-muted)] transition-colors"
                >
                  {lang === 'bn' ? 'কালেকশন পরিবর্তন করুন' : 'Change Collection'}
                </button>
              </div>
            </motion.div>
          ) : filteredRequests.length === 0 ? (
            <motion.div
              key="empty-need-job"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] py-16 px-6 text-center space-y-3 shadow-[0_14px_30px_-16px_rgba(15,23,42,0.12)]"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <BellRing className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                {lang === 'bn'
                  ? 'কোনো "নিড এ জব" নোটিফিকেশন পাওয়া যায়নি'
                  : 'No Job Needed Records Found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {hasActiveFilters
                  ? lang === 'bn'
                    ? 'আপনার দেওয়া ফিল্টার অনুযায়ী কোনো তথ্য মিলেনি। ফিল্টার মুছে সব দেখুন।'
                    : 'No job requests matched your active filters. Reset filters to view all records.'
                  : lang === 'bn'
                    ? 'যাদের হাতে জব নেই তারা মোবাইল অ্যাপ থেকে রিকোয়েস্ট পাঠালে এখানে সিরিয়াল অনুযায়ী সাথে সাথে দেখা যাবে। কালেকশন নাম ভিন্ন হলে উপরের "কালেকশন সেটিংস" থেকে সংযুক্ত করুন।'
                    : 'Requests from workers needing a job will appear here in real time. Use Collection Settings above if your Joy Agent collection uses a custom name.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] text-white text-xs font-bold hover:bg-[var(--theme-accent-strong)] transition-colors"
                  >
                    {lang === 'bn' ? 'সব ফিল্টার মুছুন' : 'Reset Filters'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCollectionInput(customCollection);
                    setCollectionModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-[var(--theme-muted)] transition-colors"
                >
                  {lang === 'bn' ? 'কালেকশন সেট করুন' : 'Configure Collection'}
                </button>
              </div>
            </motion.div>
          ) : viewMode === 'serial' ? (
            <motion.div
              key="serial-need-job"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3.5"
            >
              <AnimatePresence mode="popLayout">
                {filteredRequests.map((item, idx) => {
                  const worker = resolveWorker(item);
                  const dt = formatDateTimeInfo(item, lang);
                  const serialNumber = item.serialNo ?? idx + 1;
                  const activeJobCount = worker.userId
                    ? activeJobsCountByUser.get(worker.userId) || 0
                    : 0;
                  const loc = worker.userId ? liveMap.get(worker.userId) : undefined;
                  const isOnDutyNow = Boolean(
                    (loc && isLiveNow(loc)) || (worker.userId && todayDutySet.has(worker.userId))
                  );

                  return (
                    <SerialListItemCard
                      key={item.id || `${worker.userId}-${idx}`}
                      item={item}
                      serialNumber={serialNumber}
                      idx={idx}
                      lang={lang}
                      worker={worker}
                      dt={dt}
                      activeJobCount={activeJobCount}
                      isOnDutyNow={isOnDutyNow}
                      isBusy={busyId === item.id}
                      onInspect={() => setInspectedItem({ item, serialNumber })}
                      onInspectUser={onInspectUser}
                      onAssignJob={() => void handleAssignJobFromRequest(item)}
                      onUpdateStatus={(st) => void handleUpdateStatus(item, st)}
                      onDelete={() => setConfirmDeleteItem(item)}
                    />
                  );
                })}
              </AnimatePresence>
            </motion.div>
          ) : viewMode === 'cards' ? (
            <motion.div
              key="cards-need-job"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
              style={{ perspective: '1200px' }}
            >
              <AnimatePresence mode="popLayout">
                {filteredRequests.map((item, idx) => {
                  const worker = resolveWorker(item);
                  const dt = formatDateTimeInfo(item, lang);
                  const serialNumber = item.serialNo ?? idx + 1;
                  const activeJobCount = worker.userId
                    ? activeJobsCountByUser.get(worker.userId) || 0
                    : 0;
                  const loc = worker.userId ? liveMap.get(worker.userId) : undefined;
                  const isOnDutyNow = Boolean(
                    (loc && isLiveNow(loc)) || (worker.userId && todayDutySet.has(worker.userId))
                  );

                  return (
                    <NeedJob3DCard
                      key={item.id || `${worker.userId}-${idx}`}
                      item={item}
                      serialNumber={serialNumber}
                      idx={idx}
                      lang={lang}
                      worker={worker}
                      dt={dt}
                      activeJobCount={activeJobCount}
                      isOnDutyNow={isOnDutyNow}
                      isBusy={busyId === item.id}
                      onInspect={() => setInspectedItem({ item, serialNumber })}
                      onInspectUser={onInspectUser}
                      onAssignJob={() => void handleAssignJobFromRequest(item)}
                      onUpdateStatus={(st) => void handleUpdateStatus(item, st)}
                      onDelete={() => setConfirmDeleteItem(item)}
                    />
                  );
                })}
              </AnimatePresence>
            </motion.div>
          ) : (
            <motion.div
              key="table-need-job"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] overflow-hidden shadow-sm"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--theme-muted)] border-b border-[var(--theme-border)] text-slate-600 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'সিরিয়াল' : 'Serial'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'কর্মী' : 'Worker'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'বার্তা ও বিবরণ' : 'Message'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'লোকেশন' : 'Location'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'তারিখ ও সময়' : 'Sent At'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'চলমান জব' : 'Active Jobs'}</th>
                      <th className="px-4 py-3.5">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      <th className="px-4 py-3.5 text-right">{lang === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {filteredRequests.map((item, idx) => {
                      const worker = resolveWorker(item);
                      const dt = formatDateTimeInfo(item, lang);
                      const serialNumber = item.serialNo ?? idx + 1;
                      const statusMeta = getStatusMeta(item.status, lang);
                      const activeJobCount = worker.userId
                        ? activeJobsCountByUser.get(worker.userId) || 0
                        : 0;
                      const isBusy = busyId === item.id;

                      return (
                        <motion.tr
                          key={item.id || idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.25,
                            delay: Math.min(idx * 0.03, 0.45),
                          }}
                          className="hover:bg-[var(--theme-muted)]/50 transition-colors align-top"
                        >
                          <td className="px-4 py-3 font-mono tabular-nums font-extrabold text-[var(--theme-accent-text)] whitespace-nowrap">
                            #{serialNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div
                              className={`flex items-center gap-2.5 ${
                                onInspectUser && worker.userId ? 'cursor-pointer group' : ''
                              }`}
                              onClick={() => {
                                if (onInspectUser && worker.userId) {
                                  onInspectUser(worker.userId);
                                }
                              }}
                            >
                              <WorkerAvatar
                                name={worker.name}
                                photoUrl={worker.photoUrl}
                                sizeClass="w-9 h-9"
                                textClass="text-[11px]"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white truncate group-hover:text-[var(--theme-accent-text)]">
                                  {worker.name}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {worker.phone || worker.role}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td
                            className="px-4 py-3 max-w-[320px] cursor-pointer"
                            onClick={() => setInspectedItem({ item, serialNumber })}
                          >
                            {item.title && (
                              <div className="font-bold text-slate-900 dark:text-white break-words">
                                {item.title}
                              </div>
                            )}
                            <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-words leading-relaxed">
                              {item.message || '—'}
                            </p>
                          </td>

                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-[180px] break-words">
                            {item.locationName ||
                              (item.lat && item.lng
                                ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`
                                : '—')}
                          </td>

                          <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {dt.dateStr || '—'}
                            </div>
                            {dt.timeStr && (
                              <div className="text-[11px] text-[var(--theme-accent-text)]">
                                {dt.timeStr}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                            <span
                              className={
                                activeJobCount === 0
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }
                            >
                              {activeJobCount}
                            </span>
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`font-bold ${statusMeta.textTone}`}>
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleAssignJobFromRequest(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white font-bold text-[11px]"
                              >
                                {lang === 'bn' ? 'জব দিন' : 'Assign'}
                              </button>
                              {item.status !== 'resolved' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item, 'resolved')}
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300 font-bold text-[11px]"
                                >
                                  {lang === 'bn' ? 'দেখেছি' : 'Seen'}
                                </button>
                              )}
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
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Detail Inspector Modal */}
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
                initial={{ opacity: 0, scale: 0.94, rotateX: 8, y: 16 }}
                animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 12 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] shadow-2xl p-6 space-y-5"
              >
                {(() => {
                  const currentItem = inspectedItem.item;
                  const worker = resolveWorker(currentItem);
                  const dt = formatDateTimeInfo(currentItem, lang);
                  const statusMeta = getStatusMeta(currentItem.status, lang);
                  const StatusIcon = statusMeta.Icon;
                  const activeJobCount = worker.userId
                    ? activeJobsCountByUser.get(worker.userId) || 0
                    : 0;

                  return (
                    <>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="min-w-[44px] h-11 px-2.5 rounded-2xl bg-[var(--theme-accent-soft)] border border-[var(--theme-accent)]/25 text-[var(--theme-accent-text)] font-mono tabular-nums font-extrabold text-sm flex items-center justify-center shrink-0">
                            #{inspectedItem.serialNumber}
                          </div>
                          <WorkerAvatar
                            name={worker.name}
                            photoUrl={worker.photoUrl}
                            sizeClass="w-14 h-14"
                            textClass="text-base"
                          />
                          <div className="min-w-0">
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <span>
                                {worker.role === 'helper'
                                  ? lang === 'bn'
                                    ? 'হেল্পার'
                                    : 'Helper'
                                  : lang === 'bn'
                                    ? 'টেকনিশিয়ান'
                                    : 'Technician'}
                              </span>
                              {currentItem.collectionName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{currentItem.collectionName}</span>
                                </>
                              )}
                            </div>
                            <h2 className="text-xl font-extrabold text-slate-950 dark:text-white leading-snug mt-0.5 break-words">
                              {worker.name}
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

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-2xl border border-[var(--theme-border)] p-3.5">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'তারিখ ও সময়' : 'Sent Date & Time'}
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                            {dt.dateStr || '—'}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-[var(--theme-accent-text)]">
                            {dt.timeStr || dt.timeAgo || '—'}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[var(--theme-border)] p-3.5">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'হাতে চলমান জব' : 'Active Jobs'}
                          </div>
                          <div className="text-base font-extrabold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5">
                            {activeJobCount}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              {lang === 'bn' ? 'টি চলমান' : 'active'}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[var(--theme-border)] p-3.5">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'}
                          </div>
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-950 dark:text-white mt-0.5 break-all">
                            {worker.phone || '—'}
                          </div>
                        </div>
                      </div>

                      {(currentItem.title ||
                        currentItem.message ||
                        currentItem.locationName ||
                        (currentItem.lat && currentItem.lng)) && (
                        <div className="rounded-2xl border border-[var(--theme-border)] p-4 space-y-2.5 text-xs">
                          {currentItem.title && (
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white break-words">
                              {currentItem.title}
                            </div>
                          )}
                          {currentItem.message && (
                            <p className="whitespace-pre-wrap break-words leading-relaxed text-[13px] text-slate-800 dark:text-slate-100">
                              {currentItem.message}
                            </p>
                          )}
                          {(currentItem.locationName ||
                            (currentItem.lat && currentItem.lng)) && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
                              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                                <span className="break-words">
                                  {currentItem.locationName ||
                                    `${currentItem.lat}, ${currentItem.lng}`}
                                </span>
                              </div>
                              {currentItem.lat && currentItem.lng && (
                                <a
                                  href={`https://www.google.com/maps?q=${currentItem.lat},${currentItem.lng}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-[var(--theme-accent-text)] hover:underline flex items-center gap-1 shrink-0"
                                >
                                  <span>{lang === 'bn' ? 'জয় এজেন্ট ম্যাপ' : 'Open Map'}</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}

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

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAssignJobFromRequest(currentItem)}
                            className="px-4 py-2 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-strong)] text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <Briefcase className="w-4 h-4" />
                            <span>{lang === 'bn' ? 'নতুন জব দিন' : 'Assign New Job'}</span>
                          </button>

                          {onInspectUser && worker.userId && (
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedItem(null);
                                onInspectUser(worker.userId);
                              }}
                              className="px-3.5 py-2 rounded-xl border border-[var(--theme-border)] text-slate-700 dark:text-slate-200 hover:bg-[var(--theme-muted)] text-xs font-semibold flex items-center gap-1.5"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'প্রোফাইল দেখুন' : 'User 360°'}</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setConfirmDeleteItem(currentItem)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'ডিলিট' : 'Delete'}</span>
                        </button>
                      </div>
                    </>
                  );
                })()}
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
                    {lang === 'bn' ? 'নোটিফিকেশন মুছে ফেলবেন?' : 'Delete Notification?'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {resolveWorker(confirmDeleteItem).name} —{' '}
                    {lang === 'bn'
                      ? 'এটি জয় এজেন্ট থেকে স্থায়ীভাবে মুছে যাবে।'
                      : 'This permanently removes the notification from Joy Agent.'}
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

        {/* Custom Collection Modal */}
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
                    {lang === 'bn' ? 'জব নিডেড কালেকশন সেটিংস' : 'Job Needed Collection'}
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
                    ? 'অ্যাপ স্বয়ংক্রিয়ভাবে job_needed, jobNeeded, need_a_job, needAJob ও need_job কালেকশন স্ক্যান করে। আপনার ডাটাবেসে কালেকশনের নাম ভিন্ন হলে নিচে লিখুন:'
                    : 'Auto-discovers job_needed, jobNeeded, need_a_job, needAJob, and need_job. Enter your exact collection name if different:'}
                </p>
                <input
                  type="text"
                  value={collectionInput}
                  onChange={(e) => setCollectionInput(e.target.value)}
                  placeholder="job_needed"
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
