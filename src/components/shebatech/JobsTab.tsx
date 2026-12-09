import React, { useState, useMemo } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
} from 'motion/react';
import {
  Plus,
  Trash2,
  MapPin,
  ExternalLink,
  Copy,
  Check,
  LocateFixed,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Bookmark,
  Briefcase,
  Wrench,
  Calendar,
  Clock,
  Sparkles,
  LayoutGrid,
  List,
  Search,
  Filter,
  XCircle,
  Phone,
  Send,
  User,
  ShieldCheck,
  CheckCheck,
  RotateCw,
  Hash,
} from 'lucide-react';
import { ShebaTechJob, ShebaTechUser, ServiceType, ShebaTechUserAdmin, JobStatus } from '../../types/shebatech';
import { createJob, updateJob, deleteJobDoc } from '../../firebase/shebatechService';
import { st } from '../../i18n/shebatechTranslations';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import {
  buildGoogleMapsPinUrl,
  buildWorkerShareMessage,
  copyTextToClipboard,
  extractAndLocateAddress,
} from '../../utils/locationHelpers';
import { Tilt3DCard, FloatingIsoCube3D, AnimatedCounter3D } from './Motion3DPrimitives';
import { JobIdBadge } from './JobIdBadge';

interface JobsTabProps {
  lang: 'bn' | 'en';
  jobs: ShebaTechJob[];
  users: ShebaTechUser[];
  currentAdmin?: ShebaTechUserAdmin | null;
  preselectedWorkerId?: string | null;
}

export function JobsTab({ lang, jobs, users, currentAdmin, preselectedWorkerId }: JobsTabProps) {
  // Filters: Status filter, Service category filter, and real-time Search
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_approval' | 'assigned_in_progress' | 'completed'>('all');
  const [serviceFilter, setServiceFilter] = useState<'all' | 'ac' | 'fridge' | 'other'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  // Fast inline worker selection map: { [jobId]: workerId }
  const [selectedWorkersForJobs, setSelectedWorkersForJobs] = useState<Record<string, string>>({});

  // Modals & Action States
  const [modalOpen, setModalOpen] = useState(false);
  const [rejectModalJob, setRejectModalJob] = useState<ShebaTechJob | null>(null);
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actingJobId, setActingJobId] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // New Job Form State
  const [jobId, setJobId] = useState('');
  const [pendingJobIds, setPendingJobIds] = useState<Record<string, string>>({});
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [googleMapUrl, setGoogleMapUrl] = useState('');
  const [jobGeo, setJobGeo] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [serviceType, setServiceType] = useState<ServiceType>('ac');
  const [assignedTo, setAssignedTo] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState('');
  const [isLocatingLink, setIsLocatingLink] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [modalCopied, setModalCopied] = useState(false);
  const [copiedJobId, setCopiedJobId] = useState<string | null>(null);

  // Auto-open modal when preselectedWorkerId is passed
  React.useEffect(() => {
    if (preselectedWorkerId) {
      setAssignedTo(preselectedWorkerId);
      setModalOpen(true);
    }
  }, [preselectedWorkerId]);

  // Compute status counts across all Firebase jobs
  const counts = useMemo(() => {
    let pending = 0;
    let active = 0;
    let completed = 0;
    jobs.forEach((j) => {
      if (j.status === 'pending_approval') pending++;
      else if (j.status === 'assigned' || j.status === 'in_progress') active++;
      else if (j.status === 'completed') completed++;
    });
    return { all: jobs.length, pending, active, completed };
  }, [jobs]);

  // Filtered jobs from Firebase
  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      // Status filter
      let matchesStatus = true;
      if (statusFilter === 'pending_approval') {
        matchesStatus = j.status === 'pending_approval';
      } else if (statusFilter === 'assigned_in_progress') {
        matchesStatus = j.status === 'assigned' || j.status === 'in_progress';
      } else if (statusFilter === 'completed') {
        matchesStatus = j.status === 'completed';
      }

      // Service filter
      const matchesService = serviceFilter === 'all' || j.serviceType === serviceFilter;

      // Search query filter
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (j.jobId && j.jobId.toLowerCase().includes(q)) ||
        (j.customerName && j.customerName.toLowerCase().includes(q)) ||
        (j.customerPhone && j.customerPhone.includes(q)) ||
        (j.address && j.address.toLowerCase().includes(q)) ||
        (j.createdByName && j.createdByName.toLowerCase().includes(q)) ||
        (j.assignedToName && j.assignedToName.toLowerCase().includes(q));

      return matchesStatus && matchesService && matchesSearch;
    });
  }, [jobs, statusFilter, serviceFilter, searchQuery]);

  const toggleBookmark = (id?: string) => {
    if (!id) return;
    setBookmarkedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleOpenCreate = () => {
    setJobId('');
    setCustomerName('');
    setCustomerPhone('');
    setAddress('');
    setGoogleMapUrl('');
    setJobGeo(undefined);
    setServiceType('ac');
    setAssignedTo(users[0]?.userId || '');
    setScheduledDate(new Date().toISOString().split('T')[0]);
    setNote('');
    setFormError(null);
    setModalCopied(false);
    setModalOpen(true);
  };

  const handleAutoLocateLink = async () => {
    const query = address.trim();
    if (!query || isLocatingLink) return;
    setIsLocatingLink(true);
    setFormError(null);
    try {
      const result = await extractAndLocateAddress(query);
      setGoogleMapUrl(result.googleMapUrl);
      setJobGeo({ lat: result.lat, lng: result.lng });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'জয় এজেন্ট ম্যাপ লিংক বের করা যায়নি।');
    } finally {
      setIsLocatingLink(false);
    }
  };

  const handleCopyModalDetails = async () => {
    const msg = buildWorkerShareMessage({
      jobId: jobId.trim() || null,
      customerName,
      customerPhone,
      fullAddress: address,
      serviceType,
      scheduledDate,
      note,
      googleMapUrl,
    });
    const ok = await copyTextToClipboard(msg);
    if (ok) {
      setModalCopied(true);
      setTimeout(() => setModalCopied(false), 2200);
    }
  };

  const handleCopyExistingJob = async (job: ShebaTechJob) => {
    const mapUrl =
      job.googleMapUrl ||
      (job.geo && typeof job.geo.lat === 'number' && typeof job.geo.lng === 'number'
        ? buildGoogleMapsPinUrl(job.geo.lat, job.geo.lng)
        : '');
    const msg = buildWorkerShareMessage({
      jobId: job.jobId || null,
      customerName: job.customerName,
      customerPhone: job.customerPhone,
      fullAddress: job.address,
      serviceType: job.serviceType,
      scheduledDate: job.scheduledDate,
      note: job.note,
      googleMapUrl: mapUrl,
    });
    const ok = await copyTextToClipboard(msg);
    if (ok && job.id) {
      setCopiedJobId(job.id);
      setTimeout(() => setCopiedJobId((prev) => (prev === job.id ? null : prev)), 2200);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanJobId = jobId.trim();
    if (!cleanJobId) {
      setFormError(
        lang === 'bn'
          ? 'জব আইডি দেওয়া বাধ্যতামূলক! জব আইডি ছাড়া ডাটা সেন্ড করা যাবে না।'
          : 'Job ID is required — cannot submit without a Job ID.'
      );
      return;
    }
    const worker = users.find((u) => u.userId === assignedTo);
    if (!customerName.trim() || !address.trim()) {
      setFormError(
        lang === 'bn'
          ? 'গ্রাহকের নাম এবং ঠিকানা অবশ্যই দিতে হবে।'
          : 'Customer name and address are required.'
      );
      return;
    }
    setFormError(null);

    try {
      await createJob({
        jobId: cleanJobId,
        assignedTo,
        assignedToName: worker?.name || 'Worker',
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
        note: note.trim() || undefined,
      });
      setModalOpen(false);
      setActionToast(`নতুন জব (${cleanJobId}) সফলভাবে তৈরি ও বরাদ্দ করা হয়েছে!`);
      setTimeout(() => setActionToast(null), 3000);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'জব তৈরি করতে সমস্যা হয়েছে।');
    }
  };

  // Quick Approve & Assign Handler
  const handleApproveAndAssign = async (job: ShebaTechJob) => {
    if (!job.id) return;
    const resolvedJobId = (pendingJobIds[job.id] || job.jobId || '').trim();
    if (!resolvedJobId) {
      setActionToast('অনুমোদন ও অ্যাসাইন করতে অবশ্যই একটি জব আইডি লিখুন!');
      setTimeout(() => setActionToast(null), 3000);
      return;
    }
    setActingJobId(job.id);

    const targetWorkerId = selectedWorkersForJobs[job.id] || job.assignedTo;
    const worker = users.find((u) => u.userId === targetWorkerId);

    try {
      await updateJob(job.id, {
        jobId: resolvedJobId,
        status: 'assigned',
        assignedTo: worker ? worker.userId : job.assignedTo,
        assignedToName: worker ? worker.name : job.assignedToName,
      });
      setActionToast(`জব (${resolvedJobId}) অনুমোদিত ও ${worker?.name || 'কর্মী'}-এর কাছে বরাদ্দ করা হয়েছে!`);
      setTimeout(() => setActionToast(null), 3000);
    } finally {
      setActingJobId(null);
    }
  };

  // Status Change Handler (In Progress / Completed)
  const handleUpdateStatus = async (job: ShebaTechJob, newStatus: JobStatus) => {
    if (!job.id) return;
    setActingJobId(job.id);
    try {
      await updateJob(job.id, { status: newStatus });
      setActionToast(`জবের স্ট্যাটাস "${newStatus.replace('_', ' ')}" আপডেট করা হয়েছে!`);
      setTimeout(() => setActionToast(null), 3000);
    } finally {
      setActingJobId(null);
    }
  };

  // Re-assign worker handler
  const handleReassignWorker = async (job: ShebaTechJob, newWorkerId: string) => {
    if (!job.id) return;
    const worker = users.find((u) => u.userId === newWorkerId);
    if (!worker) return;

    setSelectedWorkersForJobs((prev) => ({ ...prev, [job.id!]: newWorkerId }));
    setActingJobId(job.id);
    try {
      await updateJob(job.id, {
        assignedTo: worker.userId,
        assignedToName: worker.name,
      });
      setActionToast(`জবটি সফলভাবে ${worker.name}-কে বরাদ্দ করা হয়েছে!`);
      setTimeout(() => setActionToast(null), 3000);
    } finally {
      setActingJobId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalJob?.id) return;
    await updateJob(rejectModalJob.id, {
      status: 'rejected',
      rejectionReason: rejectionReason.trim() || 'অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।',
    });
    setRejectModalJob(null);
    setRejectionReason('');
    setActionToast('জব রিকোয়েস্ট বাতিল করা হয়েছে।');
    setTimeout(() => setActionToast(null), 3000);
  };

  const handleDelete = (id?: string) => {
    if (!id) return;
    setConfirmDeleteJobId(id);
  };

  const confirmDeleteJob = async () => {
    if (!confirmDeleteJobId) return;
    await deleteJobDoc(confirmDeleteJobId);
    setConfirmDeleteJobId(null);
    setActionToast('জবটি মুছে ফেলা হয়েছে।');
    setTimeout(() => setActionToast(null), 3000);
  };

  // Visual metadata styling matching the reference image cards
  const getServiceBranding = (type: ServiceType) => {
    switch (type) {
      case 'ac':
        return {
          label: 'এসি সার্ভিস (AC Service)',
          shortLabel: 'AC Service',
          bgClass: 'bg-emerald-600 dark:bg-emerald-500',
          matchPercentage: '96%',
          estRate: '৳ ১,৫০০ – ৩,২০০',
          icon: <Wrench className="w-6 h-6 text-white" />,
        };
      case 'fridge':
        return {
          label: 'ফ্রিজ সার্ভিস (Fridge Repair)',
          shortLabel: 'Fridge Repair',
          bgClass: 'bg-sky-600 dark:bg-sky-500',
          matchPercentage: '92%',
          estRate: '৳ ১,৮০০ – ৪,০০০',
          icon: <Briefcase className="w-6 h-6 text-white" />,
        };
      default:
        return {
          label: 'অন্যান্য মেরামত (Other Service)',
          shortLabel: 'Other Service',
          bgClass: 'bg-indigo-600 dark:bg-indigo-500',
          matchPercentage: '89%',
          estRate: '৳ ১,২০০ – ২,৫০০',
          icon: <Sparkles className="w-6 h-6 text-white" />,
        };
    }
  };

  // Helper for Status Pills
  const getStatusBadge = (status: JobStatus) => {
    switch (status) {
      case 'pending_approval':
        return {
          label: lang === 'bn' ? 'অনুমোদন অপেক্ষমাণ' : 'Pending Approval',
          classes: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
        };
      case 'assigned':
        return {
          label: lang === 'bn' ? 'বরাদ্দকৃত' : 'Assigned',
          classes: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800',
        };
      case 'in_progress':
        return {
          label: lang === 'bn' ? 'চলমান (In Progress)' : 'In Progress',
          classes: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
        };
      case 'completed':
        return {
          label: lang === 'bn' ? 'সম্পন্ন (Completed)' : 'Completed',
          classes: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
        };
      case 'rejected':
        return {
          label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected',
          classes: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800',
        };
      default:
        return {
          label: status,
          classes: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300',
        };
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-6">
      {/* Toast Alert */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="fixed top-20 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-sm font-semibold border border-emerald-400"
          >
            <CheckCheck className="w-5 h-5" />
            <span>{actionToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:flex items-center justify-center">
            <FloatingIsoCube3D size={38} accent="theme" />
          </div>
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold mb-1 border border-emerald-500/20">
              <Sparkles className="w-3.5 h-3.5" />
              <span>স্মার্ট ফিল্ড অপারেশনস ও রিকোয়েস্ট হাব</span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'জব ও অ্যাসাইনমেন্ট অনুমোদন কেন্দ্র' : 'Jobs & Assignment Approval Hub'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              জয় এজেন্টে সংরক্ষিত সকল জব, ফিল্ড রিকোয়েস্ট, কর্মী বরাদ্দ এবং Joy Agent ম্যাচিং কার্ড।
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 shadow-md transition-all self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{st(lang, 'createNewJob')}</span>
        </motion.button>
      </div>

      {/* Status Filter Toolbar & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-2.5 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl shadow-xs">
        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'সব জব', count: counts.all },
            { id: 'pending_approval', label: 'অনুমোদন অপেক্ষমাণ', count: counts.pending, highlight: true },
            { id: 'assigned_in_progress', label: 'অ্যাসাইনকৃত / রানিং', count: counts.active },
            { id: 'completed', label: 'সম্পন্ন জব', count: counts.completed },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  isActive
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-[var(--theme-muted)]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    isActive
                      ? tab.highlight && tab.count > 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/20 text-white dark:text-slate-900'
                      : tab.highlight && tab.count > 0
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Service Filter + Search Input + View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Service Filter Chips */}
          <div className="flex items-center gap-1 bg-[var(--theme-muted)] p-1 rounded-xl text-[11px] font-semibold">
            {[
              { id: 'all', label: 'সব ক্যাটাগরি' },
              { id: 'ac', label: 'এসি' },
              { id: 'fridge', label: 'ফ্রিজ' },
              { id: 'other', label: 'অন্যান্য' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setServiceFilter(f.id as any)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  serviceFilter === f.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative flex items-center min-w-[230px]">
            <Search className="w-3.5 h-3.5 absolute left-3 text-slate-400" />
            <input
              type="text"
              placeholder="জব আইডি, গ্রাহক, ফোন বা কর্মী খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] focus:bg-[var(--theme-card)] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {/* Grid / List View Toggle */}
          <div className="flex items-center gap-1 bg-[var(--theme-muted)] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Grid Cards View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Header Count Display Mirroring Reference Image ("89 UI/UX Designer jobs found") */}
      <div className="flex items-center justify-between px-1">
        <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
          <span className="text-emerald-600 dark:text-emerald-400 font-extrabold font-mono text-base">
            <AnimatedCounter3D value={filteredJobs.length} />
          </span>{' '}
          {lang === 'bn' ? 'টি জব ও অ্যাসাইনমেন্ট পাওয়া গেছে' : 'jobs & assignments found'}
        </div>
        <span className="text-xs text-slate-400">
          জয় এজেন্ট রিয়েল-টাইম সিঙ্ক অ্যাক্টিভ
        </span>
      </div>

      {/* Main Grid of Smart Cards (Directly Matching User's Uploaded Image) */}
      {filteredJobs.length === 0 ? (
        <div className="text-center py-16 px-4 bg-[var(--theme-card)] border border-dashed border-[var(--theme-border)] rounded-3xl space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            কোনো ফিল্টার করা জব পাওয়া যায়নি
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            উপরে ফিল্টার পরিবর্তন করুন অথবা নতুন জব তৈরি করতে &quot;নতুন জব তৈরি করুন&quot; বাটনে ক্লিক করুন।
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 shadow-sm"
            >
              নতুন জব যোগ করুন
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredJobs.map((job, idx) => {
              const branding = getServiceBranding(job.serviceType);
              const statusBadge = getStatusBadge(job.status);
              const isBookmarked = job.id ? bookmarkedIds[job.id] : false;
              const isActing = actingJobId === job.id;
              const currentWorkerId = (job.id && selectedWorkersForJobs[job.id]) || job.assignedTo;

              // Find assigned or creator worker from users
              const assignedWorker = users.find(
                (u) =>
                  (job.assignedTo && u.userId === job.assignedTo) ||
                  (job.createdBy && u.userId === job.createdBy) ||
                  (job.assignedToName && u.name.toLowerCase().trim() === job.assignedToName.toLowerCase().trim()) ||
                  (job.createdByName && u.name.toLowerCase().trim() === job.createdByName.toLowerCase().trim())
              );
              const workerPhoto = assignedWorker?.photoUrl;

              const mapUrl =
                job.googleMapUrl ||
                (job.geo && typeof job.geo.lat === 'number' && typeof job.geo.lng === 'number'
                  ? buildGoogleMapsPinUrl(job.geo.lat, job.geo.lng)
                  : '');

              return (
                <Tilt3DCard
                  key={job.id}
                  delay={Math.min(idx * 0.035, 0.35)}
                  maxTilt={4.5}
                  hoverLift={-5}
                  className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl p-6 shadow-sm hover:shadow-xl transition-shadow duration-300 flex flex-col justify-between relative group h-full"
                >
                  {/* Top Row: Squircle Logo + Worker Name + Blue Verified Check + Bookmark */}
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Squircle Brand / User Photo Logo (Shows user's photo if present, else default service icon) */}
                        <div className="relative shrink-0">
                          {workerPhoto ? (
                            <img
                              src={workerPhoto}
                              alt={job.assignedToName || assignedWorker?.name || 'Worker'}
                              className="w-12 h-12 rounded-2xl object-cover shadow-md ring-4 ring-slate-100 dark:ring-slate-800"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                                const fallback = (e.target as HTMLElement).nextElementSibling;
                                if (fallback) (fallback as HTMLElement).style.display = 'flex';
                              }}
                            />
                          ) : null}

                          <div
                            style={{ display: workerPhoto ? 'none' : 'flex' }}
                            className={`w-12 h-12 rounded-2xl ${branding.bgClass} items-center justify-center shadow-md ring-4 ring-slate-100 dark:ring-slate-800`}
                          >
                            {branding.icon}
                          </div>

                          {/* Corner service badge indicator when user photo is shown */}
                          {workerPhoto && (
                            <div
                              className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${branding.bgClass} flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-xs`}
                              title={branding.label}
                            >
                              <span className="scale-75 text-white">{branding.icon}</span>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          {/* Worker / Submitter with Blue Verified Badge (Exact match to reference image) */}
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                              {job.assignedToName || job.createdByName || 'ফিল্ড টেকনিশিয়ান'}
                            </span>
                            <CheckCircle2 className="w-4 h-4 text-blue-500 fill-blue-500 shrink-0" />
                          </div>

                          {/* Customer / Service Job Title (Prominent Bold Title) */}
                          <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100 truncate mt-0.5">
                            {job.customerName}
                          </h3>
                        </div>
                      </div>

                      {/* Top-Right Bookmark Button (Exact match to reference image) */}
                      <button
                        type="button"
                        onClick={() => toggleBookmark(job.id)}
                        className={`p-2.5 rounded-xl border transition-all ${
                          isBookmarked
                            ? 'bg-amber-500 text-white border-amber-500 shadow-md'
                            : 'border-[var(--theme-border)] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[var(--theme-muted)]'
                        }`}
                        title="বুকমার্ক সংরক্ষণ"
                      >
                        <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-white' : ''}`} />
                      </button>
                    </div>

                    {/* Job ID Row with Copy Button or Empty State */}
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <JobIdBadge jobId={job.jobId} lang={lang} />
                    </div>

                    {/* Status Badge + Metadata Chips (Matches Full-time · Location in reference) */}
                    <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px]">
                      <span className={`px-2.5 py-0.5 rounded-full font-bold border text-[10px] ${statusBadge.classes}`}>
                        {statusBadge.label}
                      </span>

                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300">
                        <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{branding.shortLabel}</span>
                      </div>

                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300 max-w-[150px] truncate" title={job.address}>
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">{job.address}</span>
                      </div>

                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-mono">{job.scheduledDate}</span>
                      </div>
                    </div>

                    {/* 2-Line Clean Description Excerpt (Exact match to reference image) */}
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-4">
                      {job.note || 'গ্রাহকের নির্ধারিত সার্ভিস ও সম্পূর্ণ ইন্সপেকশন সফলভাবে সম্পন্ন করার জন্য ফিল্ড অ্যাসাইনমেন্ট তৈরি রয়েছে।'}
                    </p>
                  </div>

                  {/* Bottom Segment */}
                  <div>
                    {/* Price / Estimated Bill & Time Ago Row (Exact match to USD 6k - 7.5k/month · 7d ago) */}
                    <div className="flex items-center justify-between pb-3 border-b border-[var(--theme-border)] mb-3">
                      <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100 font-mono tracking-tight">
                        {branding.estRate}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3" />
                        <span>{job.scheduledDate === new Date().toISOString().split('T')[0] ? 'আজকের কাজ' : job.scheduledDate}</span>
                      </div>
                    </div>

                    {/* ✨ Joy Agent Match Pill Banner (Exact mirror of ✨ AI Match from reference image) */}
                    <div className="w-full py-2 px-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300 mb-3 shadow-xs">
                      <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                      <span>Joy Agent Match: {branding.matchPercentage} Match</span>
                    </div>

                    {/* Quick Worker Selector & Re-assignment */}
                    <div className="mb-3">
                      <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        বরাদ্দকৃত কর্মী (Assign / Switch Worker):
                      </label>
                      <AnimatedSelect
                        value={currentWorkerId}
                        onChange={(val) => handleReassignWorker(job, val)}
                        options={users.map((u) => ({
                          value: u.userId,
                          label: u.name,
                          subLabel: u.role || 'Tech',
                          avatarUrl: u.photoUrl || undefined,
                          badge: u.role === 'helper' ? 'Helper' : 'Tech',
                        }))}
                        placeholder="কর্মী বাছাই করুন"
                      />
                    </div>

                    {/* Mandatory Job ID input when approving a pending request without a Job ID */}
                    {job.status === 'pending_approval' && !job.jobId && job.id && (
                      <div className="mb-3">
                        <label className="block text-[10px] font-bold text-amber-700 dark:text-amber-300 mb-1">
                          {lang === 'bn' ? 'অ্যাসাইনের আগে জব আইডি দিন *' : 'Enter Job ID before assigning *'}
                        </label>
                        <div className="relative">
                          <Hash className="w-3.5 h-3.5 text-amber-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={pendingJobIds[job.id] || ''}
                            onChange={(e) =>
                              setPendingJobIds((prev) => ({ ...prev, [job.id!]: e.target.value }))
                            }
                            placeholder={lang === 'bn' ? 'যেমন: JOB-1024' : 'e.g. JOB-1024'}
                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                    )}

                    {/* Action Buttons for Approval & Operations */}
                    <div className="flex items-center gap-2">
                      {job.status === 'pending_approval' ? (
                        <>
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={() => handleApproveAndAssign(job)}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            {isActing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                            <span>অনুমোদন ও বরাদ্দ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectModalJob(job)}
                            className="py-2.5 px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors"
                          >
                            বাতিল
                          </button>
                        </>
                      ) : (
                        <>
                          {job.status !== 'completed' ? (
                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() => handleUpdateStatus(job, 'completed')}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5"
                            >
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                              <span>সম্পন্ন করুন</span>
                            </button>
                          ) : (
                            <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>সম্পন্ন হয়েছে</span>
                            </div>
                          )}
                        </>
                      )}

                      {/* External Map & Copy Share Buttons */}
                      {mapUrl && (
                        <a
                          href={mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2.5 rounded-xl border border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 transition-colors"
                          title="জয় এজেন্ট ম্যাপে দেখুন"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCopyExistingJob(job)}
                        className={`p-2.5 rounded-xl border transition-colors ${
                          copiedJobId === job.id
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-[var(--theme-border)] hover:bg-[var(--theme-muted)] text-slate-500'
                        }`}
                        title="ডিটেইলস ও লিংক কপি করুন"
                      >
                        {copiedJobId === job.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(job.id)}
                        className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 text-rose-500"
                        title="জব ডিলিট করুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Tilt3DCard>
              );
            })}
        </div>
      ) : (
        /* Dense List View */
        <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                <tr>
                  <th className="px-4 py-3">{st(lang, 'jobIdLabel')}</th>
                  <th className="px-4 py-3">{st(lang, 'customer')}</th>
                  <th className="px-4 py-3">{st(lang, 'address')}</th>
                  <th className="px-4 py-3">{st(lang, 'serviceType')}</th>
                  <th className="px-4 py-3">Assigned Worker</th>
                  <th className="px-4 py-3">{st(lang, 'status')}</th>
                  <th className="px-4 py-3">{st(lang, 'scheduledDate')}</th>
                  <th className="px-4 py-3 text-right">{st(lang, 'actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredJobs.map((job) => {
                  const branding = getServiceBranding(job.serviceType);
                  const mapLink =
                    job.googleMapUrl ||
                    (job.geo && typeof job.geo.lat === 'number' && typeof job.geo.lng === 'number'
                      ? buildGoogleMapsPinUrl(job.geo.lat, job.geo.lng)
                      : '');
                  const statusBadge = getStatusBadge(job.status);

                  // Find assigned or creator worker from Firebase users
                  const assignedWorker = users.find(
                    (u) =>
                      (job.assignedTo && u.userId === job.assignedTo) ||
                      (job.createdBy && u.userId === job.createdBy) ||
                      (job.assignedToName && u.name.toLowerCase().trim() === job.assignedToName.toLowerCase().trim()) ||
                      (job.createdByName && u.name.toLowerCase().trim() === job.createdByName.toLowerCase().trim())
                  );
                  const workerPhoto = assignedWorker?.photoUrl;

                  return (
                    <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <JobIdBadge jobId={job.jobId} lang={lang} variant="compact" />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {workerPhoto ? (
                              <img
                                src={workerPhoto}
                                alt={job.assignedToName || 'Worker'}
                                className="w-9 h-9 rounded-xl object-cover ring-2 ring-slate-100 dark:ring-slate-800"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                  const fallback = (e.target as HTMLElement).nextElementSibling;
                                  if (fallback) (fallback as HTMLElement).style.display = 'flex';
                                }}
                              />
                            ) : null}
                            <div
                              style={{ display: workerPhoto ? 'none' : 'flex' }}
                              className={`w-9 h-9 rounded-xl ${branding.bgClass} items-center justify-center text-white`}
                            >
                              <span className="scale-75">{branding.icon}</span>
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{job.customerName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{job.customerPhone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="truncate">{job.address}</div>
                        {mapLink && (
                          <a
                            href={mapLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <MapPin className="w-3 h-3 text-rose-500" />
                            <span>জয় এজেন্ট ম্যাপ</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3.5 uppercase font-medium">{job.serviceType}</td>
                      <td className="px-4 py-3.5 font-medium">
                        <div className="flex items-center gap-2">
                          {workerPhoto ? (
                            <img
                              src={workerPhoto}
                              alt={job.assignedToName || 'Worker'}
                              className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-slate-800 text-white flex items-center justify-center text-[10px] font-bold">
                              {(job.assignedToName || 'W').slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span>{job.assignedToName || 'Unassigned'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.classes}`}>
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono">{job.scheduledDate}</td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {job.status === 'pending_approval' && (
                            <button
                              type="button"
                              onClick={() => handleApproveAndAssign(job)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                            >
                              অনুমোদন
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleCopyExistingJob(job)}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              copiedJobId === job.id
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-blue-200 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                            }`}
                            title="ডিটেইলস ও জয় এজেন্ট ম্যাপ লিংক কপি করুন"
                          >
                            {copiedJobId === job.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(job.id)}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 hover:bg-rose-50 text-rose-600"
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

      {/* Modal: Create Job */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ perspective: '1200px' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18, rotateX: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12, rotateX: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-500" />
                <span>{st(lang, 'createNewJob')}</span>
              </h3>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Mandatory Job ID Field */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/25 border border-indigo-200/90 dark:border-indigo-900/60 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{st(lang, 'jobIdLabel')} *</span>
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                    {lang === 'bn' ? 'বাধ্যতামূলক' : 'Required'}
                  </span>
                </div>
                <input
                  type="text"
                  value={jobId}
                  onChange={(e) => {
                    setJobId(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={lang === 'bn' ? 'যেমন: ST-1001 বা যেকোনো জব আইডি লিখুন' : 'e.g. ST-1001'}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-indigo-200 dark:border-indigo-800 rounded-xl font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'জব আইডি ছাড়া কোনোভাবেই জব ডাটা পাঠানো যাবে না।'
                    : 'A Job ID must be provided before submitting.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">{st(lang, 'customer')} *</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">{st(lang, 'phoneLabel')}</label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="018XXXXXXXX"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700 dark:text-slate-300">{st(lang, 'address')} *</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Road 5, Mirpur-1, Dhaka"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                  required
                />
              </div>

              {/* Dedicated Google Maps Location Link Field */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    <span>জয় এজেন্ট ম্যাপ লোকেশন লিংক (Map Link)</span>
                  </label>
                  <button
                    type="button"
                    disabled={!address.trim() || isLocatingLink}
                    onClick={() => void handleAutoLocateLink()}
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
                    value={googleMapUrl}
                    onChange={(e) => setGoogleMapUrl(e.target.value)}
                    placeholder="https://www.google.com/maps/search/?api=1&query=23.7997,90.3372"
                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-950 border border-blue-200 dark:border-slate-800 rounded-xl font-mono text-[11px]"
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
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <AnimatedSelect
                    label={st(lang, 'serviceType')}
                    value={serviceType}
                    onChange={(v) => setServiceType(v as ServiceType)}
                    options={[
                      { value: 'ac', label: 'AC Service', badge: 'AC' },
                      { value: 'fridge', label: 'Fridge Repair', badge: 'Fridge' },
                      { value: 'other', label: 'Other Service', badge: 'Other' },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <AnimatedSelect
                    label="Assign Worker"
                    value={assignedTo}
                    onChange={setAssignedTo}
                    options={users.map((u) => ({
                      value: u.userId,
                      label: u.name,
                      subLabel: u.role || 'Tech',
                      avatarUrl: u.photoUrl || undefined,
                      badge: u.role || 'Tech',
                    }))}
                    placeholder="Select worker..."
                    searchable={users.length > 5}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <AnimatedDatePicker
                  label={st(lang, 'scheduledDate')}
                  value={scheduledDate}
                  onChange={setScheduledDate}
                  placeholder="Select scheduled date..."
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700 dark:text-slate-300">{st(lang, 'note')}</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional service notes..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-20 resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void handleCopyModalDetails()}
                  disabled={!address.trim() && !googleMapUrl.trim()}
                  className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-45 ${
                    modalCopied
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {modalCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{modalCopied ? 'কপি হয়েছে!' : 'কপি (ডিটেইলস+লিংক)'}</span>
                </button>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {st(lang, 'cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs shadow-md"
                  >
                    {st(lang, 'save')}
                  </button>
                </div>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Reject Reason */}
      <AnimatePresence>
        {rejectModalJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ perspective: '1100px' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 16, rotateX: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                বাতিলের কারণ (Rejection Reason)
              </h3>
              <p className="text-xs text-slate-400">
                {rejectModalJob.customerName}-এর রিকোয়েস্ট প্রত্যাখ্যানের কারণ উল্লেখ করুন:
              </p>
              <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="যেমন: বর্তমানে ওই এলাকায় টেকনিশিয়ান অপ্রতুল বা গ্রাহক ফোন ধরছেন না..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-24 resize-none"
                  required
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalJob(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    {st(lang, 'cancel')}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
                  >
                    Confirm Reject
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Delete Job Confirmation */}
      <AnimatePresence>
        {confirmDeleteJobId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ perspective: '1000px' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14, rotateX: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? 'জব ডিলিট নিশ্চিত করুন' : 'Delete this job?'}
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আপনি কি নিশ্চিতভাবে এই জবটি স্থায়ীভাবে মুছে ফেলতে চান?'
                  : 'Are you sure you want to permanently remove this job record?'}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteJobId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  {st(lang, 'cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => void confirmDeleteJob()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
                >
                  {lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
