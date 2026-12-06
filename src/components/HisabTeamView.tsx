import React, { useMemo, useRef, useState } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Camera,
  Briefcase,
  Plus,
  Search,
  Phone,
} from 'lucide-react';
import { HisabRecord, JobRecord, Language, WorkerRecord } from '../types/ops';
import { t } from '../i18n/translations';
import { AnimatedSelect, SelectOption } from './AnimatedSelect';

interface HisabTeamViewProps {
  lang: Language;
  hisabEntries: HisabRecord[];
  workers: WorkerRecord[];
  jobs: JobRecord[];
  onAddHisab: (payload: {
    title: string;
    type: 'income' | 'expense';
    amount: number;
    worker?: WorkerRecord;
    note?: string;
  }) => Promise<void>;
  onUploadPhoto: (worker: WorkerRecord, file: File) => Promise<void>;
  onAssignWorker: (worker: WorkerRecord) => void;
}

export function HisabTeamView({
  lang,
  hisabEntries,
  workers,
  jobs,
  onAddHisab,
  onUploadPhoto,
  onAssignWorker,
}: HisabTeamViewProps) {
  const [title, setTitle] = useState('');
  const [entryType, setEntryType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadingWorkerId, setUploadingWorkerId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoTargetWorkerRef = useRef<WorkerRecord | null>(null);

  const totals = useMemo(() => {
    const income = hisabEntries
      .filter((e) => e.type === 'income')
      .reduce((acc, e) => acc + e.amount, 0);
    const expense = hisabEntries
      .filter((e) => e.type === 'expense')
      .reduce((acc, e) => acc + e.amount, 0);
    return {
      income,
      expense,
      net: income - expense,
    };
  }, [hisabEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return hisabEntries.filter((entry) => {
      if (ledgerFilter !== 'all' && entry.type !== ledgerFilter) return false;
      if (q) {
        const hay = `${entry.title} ${entry.workerName} ${entry.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hisabEntries, ledgerFilter, searchTerm]);

  const jobCountsByWorker = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const j of jobs) {
      if (j.assignedToId) {
        counts[j.assignedToId] = (counts[j.assignedToId] || 0) + 1;
      }
    }
    return counts;
  }, [jobs]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const worker = workers.find((w) => w.id === selectedWorkerId);
      await onAddHisab({
        title: title.trim(),
        type: entryType,
        amount: num,
        worker,
        note: note.trim(),
      });
      setTitle('');
      setAmount('');
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  const triggerPhotoPicker = (worker: WorkerRecord) => {
    photoTargetWorkerRef.current = worker;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = photoTargetWorkerRef.current;
    e.target.value = '';
    if (!file || !target) return;
    setUploadingWorkerId(target.id);
    try {
      await onUploadPhoto(target, file);
    } finally {
      setUploadingWorkerId(null);
      photoTargetWorkerRef.current = null;
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t(lang, 'netBalance')}</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            ৳{totals.net.toLocaleString()}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t(lang, 'totalIncome')}</span>
            <ArrowDownLeft className="w-4 h-4" style={{ color: '#059669' }} />
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums" style={{ color: '#059669' }}>
            +৳{totals.income.toLocaleString()}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t(lang, 'totalExpense')}</span>
            <ArrowUpRight className="w-4 h-4" style={{ color: '#E11D48' }} />
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums" style={{ color: '#E11D48' }}>
            -৳{totals.expense.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Hisab Ledger + New Entry Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Plus className="w-4 h-4" />
            <h3>{t(lang, 'addHisabEntry')}</h3>
          </div>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t(lang, 'entryTitle')} *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <AnimatedSelect
                  label={t(lang, 'entryType')}
                  value={entryType}
                  onChange={(v) => setEntryType(v as 'income' | 'expense')}
                  options={[
                    { value: 'income', label: t(lang, 'income'), badge: 'Income' },
                    { value: 'expense', label: t(lang, 'expense'), badge: 'Expense' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t(lang, 'amountBdt')} *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <AnimatedSelect
                label={t(lang, 'workerOptional')}
                value={selectedWorkerId}
                onChange={setSelectedWorkerId}
                options={[
                  { value: '', label: '— No worker —' },
                  ...workers.map((w) => ({
                    value: w.id,
                    label: w.name,
                    subLabel: w.role || 'Technician',
                    avatarUrl: w.photoUrl || undefined,
                  })),
                ]}
                searchable={workers.length > 5}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t(lang, 'noteOptional')}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {t(lang, 'saveEntry')}
            </button>
          </form>
        </section>

        <section className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'hisabOverview')}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t(lang, 'searchJobs')}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['all', 'income', 'expense'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setLedgerFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      ledgerFilter === tab
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab === 'all'
                      ? t(lang, 'statusAll')
                      : tab === 'income'
                      ? t(lang, 'income')
                      : t(lang, 'expense')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[380px]">
            {filteredEntries.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'emptyHisab')}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-2.5 px-4 font-medium">{t(lang, 'entryTitle')}</th>
                    <th className="py-2.5 px-4 font-medium">{t(lang, 'workerOptional')}</th>
                    <th className="py-2.5 px-4 font-medium text-right">{t(lang, 'amountBdt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {entry.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span style={{ color: entry.type === 'income' ? '#059669' : '#E11D48' }}>
                            {entry.type === 'income' ? t(lang, 'income') : t(lang, 'expense')}
                          </span>
                          {entry.note ? ` · ${entry.note}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {entry.workerName}
                      </td>
                      <td
                        className="py-2.5 px-4 text-right font-mono tabular-nums font-medium"
                        style={{ color: entry.type === 'income' ? '#059669' : '#E11D48' }}
                      >
                        {entry.type === 'income' ? '+' : '-'}৳{entry.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* Team & Profile Photo Manager */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t(lang, 'teamRoster')} ({workers.length})
          </h3>
        </div>

        {workers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t(lang, 'emptyWorkers')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-slate-200 dark:bg-slate-800">
            {workers.map((worker) => (
              <div
                key={worker.id}
                className="bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  {worker.photoUrl ? (
                    <img
                      src={worker.photoUrl}
                      alt={worker.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                      style={{ backgroundColor: worker.isActive ? '#059669' : '#E11D48' }}
                    >
                      {worker.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {worker.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      <span style={{ color: worker.isActive ? '#059669' : '#E11D48' }} className="font-medium">
                        {worker.isActive ? t(lang, 'active') : t(lang, 'inactive')}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{worker.role}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {worker.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3" />
                          {worker.phone}
                        </span>
                      )}
                      <span className="font-mono tabular-nums">
                        {t(lang, 'assignedCount')}: {jobCountsByWorker[worker.id] || 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={uploadingWorkerId === worker.id}
                    onClick={() => triggerPhotoPicker(worker)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {uploadingWorkerId === worker.id ? t(lang, 'uploading') : t(lang, 'uploadPhoto')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAssignWorker(worker)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>{t(lang, 'assignJobCta')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
