import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Users,
  Plus,
  Trash2,
  Edit3,
  Eye,
  Search,
  LayoutGrid,
  List,
  Phone,
  ShieldCheck,
  UserCheck,
  Wrench,
  Sparkles,
  AlertTriangle,
  X,
} from 'lucide-react';
import { ShebaTechUser, WorkerRole } from '../../types/shebatech';
import { saveUser, deleteUserDoc } from '../../firebase/shebatechService';
import { st } from '../../i18n/shebatechTranslations';
import { AnimatedSelect } from '../AnimatedSelect';
import { Tilt3DCard, FloatingIsoCube3D, AnimatedCounter3D } from './Motion3DPrimitives';

interface WorkersTabProps {
  lang: 'bn' | 'en';
  users: ShebaTechUser[];
  onInspectUser?: (userId: string) => void;
}

export function WorkersTab({ lang, users, onInspectUser }: WorkersTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ShebaTechUser | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<ShebaTechUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | WorkerRole>('all');

  const [userId, setUserId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<WorkerRole>('technician');
  const [baseSalary, setBaseSalary] = useState<number>(15000);
  const [active, setActive] = useState(true);

  const stats = useMemo(() => {
    const total = users.length;
    const activeCount = users.filter((u) => u.active).length;
    const techCount = users.filter((u) => u.role === 'technician').length;
    const totalPayroll = users.reduce((sum, u) => sum + Number(u.baseSalary || 0), 0);
    return { total, activeCount, techCount, totalPayroll };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.phone.toLowerCase().includes(q) &&
        !u.userId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setUserId('u_8801' + Math.floor(10000000 + Math.random() * 90000000));
    setName('');
    setPhone('');
    setRole('technician');
    setBaseSalary(15000);
    setActive(true);
    setModalOpen(true);
  };

  const handleOpenEdit = (u: ShebaTechUser) => {
    setEditingUser(u);
    setUserId(u.userId);
    setName(u.name);
    setPhone(u.phone);
    setRole(u.role);
    setBaseSalary(u.baseSalary || 15000);
    setActive(u.active);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !name || !phone) return;

    await saveUser({
      userId,
      name,
      phone,
      role,
      pinHash: editingUser?.pinHash || 'repairo_pin:default',
      photoUrl: editingUser?.photoUrl,
      phoneVerified: true,
      active,
      baseSalary: Number(baseSalary),
      createdAt: editingUser ? editingUser.createdAt : new Date(),
      updatedAt: new Date(),
    });
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmUser) return;
    setIsDeleting(true);
    try {
      await deleteUserDoc(deleteConfirmUser.userId);
      setDeleteConfirmUser(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (u: ShebaTechUser) => {
    await saveUser({
      ...u,
      active: !u.active,
      updatedAt: new Date(),
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* 3D Header Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center">
              <FloatingIsoCube3D size={36} accent="theme" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] text-[11px] font-bold mb-1">
                <Sparkles className="w-3 h-3" />
                <span>{lang === 'bn' ? 'কর্মী ও টেকনিশিয়ান ডিরেক্টরি' : 'Workforce 3D Directory'}</span>
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                {st(lang, 'workersManagement')}
              </h2>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white text-xs font-bold shadow-md hover:opacity-95 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{st(lang, 'addWorker')}</span>
          </motion.button>
        </div>

        {/* 4 3D KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Tilt3DCard
            delay={0.02}
            maxTilt={5.5}
            className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট কর্মী' : 'Total Staff'}
              </span>
              <span className="w-8 h-8 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              <AnimatedCounter3D value={stats.total} />
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            delay={0.06}
            maxTilt={5.5}
            className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'সক্রিয় কর্মী' : 'Active Staff'}
              </span>
              <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              <AnimatedCounter3D value={stats.activeCount} />
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            delay={0.1}
            maxTilt={5.5}
            className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'টেকনিশিয়ান' : 'Technicians'}
              </span>
              <span className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <Wrench className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              <AnimatedCounter3D value={stats.techCount} />
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            delay={0.14}
            maxTilt={5.5}
            className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মাসিক বেসিক বেতন' : 'Base Payroll'}
              </span>
              <span className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              <AnimatedCounter3D value={stats.totalPayroll} prefix="৳ " />
            </div>
          </Tilt3DCard>
        </div>

        {/* Filter & View Switcher Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: lang === 'bn' ? 'সবাই' : 'All' },
              { id: 'technician', label: lang === 'bn' ? 'টেকনিশিয়ান' : 'Technician' },
              { id: 'helper', label: lang === 'bn' ? 'হেল্পার' : 'Helper' },
            ].map((item) => {
              const activeChip = roleFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoleFilter(item.id as 'all' | WorkerRole)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeChip
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-[var(--theme-muted)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'নাম, ফোন বা আইডি...' : 'Search name, phone, ID...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[var(--theme-muted)] border border-transparent focus:border-[var(--theme-accent)] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 bg-[var(--theme-muted)] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                title="3D Card Grid"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 3D Card Grid View OR Table View */}
        {filteredUsers.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--theme-card)] border border-dashed border-[var(--theme-border)] rounded-3xl py-14 text-center text-xs text-slate-400"
          >
            {st(lang, 'noWorkersFound')}
          </motion.div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredUsers.map((u, idx) => (
              <Tilt3DCard
                key={u.userId}
                delay={Math.min(idx * 0.04, 0.36)}
                maxTilt={5.5}
                hoverLift={-5}
                onClick={() => onInspectUser?.(u.userId)}
                className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl p-5 shadow-sm hover:shadow-xl transition-shadow cursor-pointer group flex flex-col justify-between gap-4"
              >
                {/* Top Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      {u.photoUrl ? (
                        <img
                          src={u.photoUrl}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className={`w-14 h-14 rounded-2xl object-cover shadow-md border-2 ${
                            u.active
                              ? 'border-emerald-500 ring-4 ring-emerald-500/15'
                              : 'border-rose-400'
                          }`}
                        />
                      ) : (
                        <div
                          className={`w-14 h-14 rounded-2xl flex items-center justify-center text-sm font-extrabold text-white shadow-md ${
                            u.role === 'technician'
                              ? 'bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))]'
                              : 'bg-gradient-to-br from-sky-600 to-indigo-700'
                          }`}
                        >
                          {u.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span
                        className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${
                          u.active ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate group-hover:text-[var(--theme-accent-text)] transition-colors">
                        {u.name}
                      </h3>
                      <div className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                        {u.userId}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <span className="px-2 py-0.5 rounded-lg bg-[var(--theme-muted)] text-[10px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                          {u.role}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                      }`}
                    >
                      {u.active ? 'Active' : 'Suspended'}
                    </button>
                  </div>
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-[var(--theme-muted)]/75 border border-[var(--theme-border)] text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {st(lang, 'phoneLabel')}
                    </div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1 mt-0.5 truncate">
                      <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{u.phone}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {st(lang, 'baseSalaryLabel')}
                    </div>
                    <div className="font-mono font-extrabold text-[var(--theme-accent-text)] mt-0.5 tabular-nums">
                      ৳ {Number(u.baseSalary || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-0.5" onClick={(e) => e.stopPropagation()}>
                  {onInspectUser && (
                    <button
                      type="button"
                      onClick={() => onInspectUser(u.userId)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] hover:opacity-85 text-xs font-bold transition-opacity"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'বিস্তারিত (A–Z)' : 'View A–Z'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(u)}
                    className="p-2 rounded-xl border border-[var(--theme-border)] hover:bg-[var(--theme-muted)] text-slate-600 dark:text-slate-300 transition-colors"
                    title={st(lang, 'editWorker')}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmUser(u)}
                    className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Tilt3DCard>
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                  <tr>
                    <th className="px-4 py-3">Worker / ID</th>
                    <th className="px-4 py-3">{st(lang, 'phoneLabel')}</th>
                    <th className="px-4 py-3">{st(lang, 'roleLabel')}</th>
                    <th className="px-4 py-3">{st(lang, 'baseSalaryLabel')}</th>
                    <th className="px-4 py-3">{st(lang, 'activeStatus')}</th>
                    <th className="px-4 py-3 text-right">{st(lang, 'actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredUsers.map((u, idx) => (
                    <motion.tr
                      key={u.userId}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: Math.min(idx * 0.025, 0.25) }}
                      onClick={() => onInspectUser?.(u.userId)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      <td className="px-4 py-3.5 flex items-center gap-3">
                        {u.photoUrl ? (
                          <img
                            src={u.photoUrl}
                            alt={u.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[var(--theme-accent-text)] transition-colors">
                            {u.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">{u.userId}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono">{u.phone}</td>
                      <td className="px-4 py-3.5 capitalize">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-medium">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono tabular-nums">
                        ৳ {Number(u.baseSalary || 0).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                            u.active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                          }`}
                        >
                          {u.active ? 'Active' : 'Suspended'}
                        </button>
                      </td>
                      <td
                        className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onInspectUser && (
                          <button
                            type="button"
                            onClick={() => onInspectUser(u.userId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] hover:opacity-85 font-semibold"
                            title={lang === 'bn' ? 'সম্পূর্ণ প্রোফাইল (A–Z)' : 'View A–Z Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmUser(u)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Modal Add/Edit Worker */}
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
                className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {editingUser ? st(lang, 'editWorker') : st(lang, 'addWorker')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 dark:text-slate-300">
                      {st(lang, 'userIdLabel')}
                    </label>
                    <input
                      type="text"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      placeholder="u_8801712345678"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 dark:text-slate-300">
                      {st(lang, 'nameLabel')}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Rahim Uddin"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-slate-700 dark:text-slate-300">
                      {st(lang, 'phoneLabel')}
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01712345678"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <AnimatedSelect
                        label={st(lang, 'roleLabel')}
                        value={role}
                        onChange={(val) => setRole(val as WorkerRole)}
                        options={[
                          { value: 'technician', label: 'Technician', badge: 'Tech' },
                          { value: 'helper', label: 'Helper', badge: 'Help' },
                        ]}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-medium text-slate-700 dark:text-slate-300">
                        {st(lang, 'baseSalaryLabel')}
                      </label>
                      <input
                        type="number"
                        value={baseSalary}
                        onChange={(e) => setBaseSalary(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      id="activeCheck"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <label htmlFor="activeCheck" className="font-medium text-slate-700 dark:text-slate-300">
                      Worker Active Status
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {st(lang, 'cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium"
                    >
                      {st(lang, 'save')}
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delete Confirmation Modal (replaces window.confirm) */}
        <AnimatePresence>
          {deleteConfirmUser && (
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
                className="max-w-sm w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? 'কর্মী ডিলিট নিশ্চিত করুন' : 'Confirm Worker Deletion'}
                    </h4>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'bn'
                        ? `আপনি কি নিশ্চিতভাবে ${deleteConfirmUser.name}-কে ডিলিট করতে চান?`
                        : `Are you sure you want to delete ${deleteConfirmUser.name}?`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setDeleteConfirmUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {st(lang, 'cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => void handleConfirmDelete()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-50"
                  >
                    {isDeleting ? '...' : lang === 'bn' ? 'ডিলিট করুন' : 'Delete'}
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
