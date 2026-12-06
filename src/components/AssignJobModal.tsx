import React, { useState, useEffect } from 'react';
import { X, Send, CheckCircle2 } from 'lucide-react';
import { JobRecord, Language, WorkerRecord } from '../types/ops';
import { t } from '../i18n/translations';
import { AnimatedSelect, SelectOption } from './AnimatedSelect';

interface AssignJobModalProps {
  lang: Language;
  isOpen: boolean;
  preselectedWorker: WorkerRecord | null;
  preselectedJob: JobRecord | null;
  workers: WorkerRecord[];
  pendingJobs: JobRecord[];
  onClose: () => void;
  onSubmit: (payload: {
    mode: 'new' | 'existing';
    worker: WorkerRecord;
    existingJob?: JobRecord;
    title?: string;
    customerName?: string;
    address?: string;
    description?: string;
    amount?: number;
  }) => Promise<void>;
}

export function AssignJobModal({
  lang,
  isOpen,
  preselectedWorker,
  preselectedJob,
  workers,
  pendingJobs,
  onClose,
  onSubmit,
}: AssignJobModalProps) {
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [workerId, setWorkerId] = useState('');
  const [existingJobId, setExistingJobId] = useState('');
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (preselectedJob) {
      setMode('existing');
      setExistingJobId(preselectedJob.id);
    } else {
      setMode('new');
      setExistingJobId(pendingJobs[0]?.id || '');
    }
    if (preselectedWorker) {
      setWorkerId(preselectedWorker.id);
    } else {
      setWorkerId(workers[0]?.id || '');
    }
    setTitle('');
    setCustomerName('');
    setAddress('');
    setDescription('');
    setAmount('');
  }, [isOpen, preselectedWorker, preselectedJob, workers, pendingJobs]);

  if (!isOpen) return null;

  const selectedWorker = workers.find((w) => w.id === workerId) || null;
  const selectedJob =
    pendingJobs.find((j) => j.id === existingJobId) || preselectedJob || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedWorker) {
      setError('Please select a field worker.');
      return;
    }
    if (mode === 'existing' && !selectedJob) {
      setError('Please select a job to assign.');
      return;
    }
    if (mode === 'new' && !title.trim()) {
      setError('Please enter a job title.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        mode,
        worker: selectedWorker,
        existingJob: mode === 'existing' ? selectedJob || undefined : undefined,
        title: title.trim(),
        customerName: customerName.trim(),
        address: address.trim(),
        description: description.trim(),
        amount: amount ? Number(amount) : 0,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync job assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const workerOptions: SelectOption[] = workers.map((w) => ({
    value: w.id,
    label: `${w.name} (${w.role || 'Technician'})`,
    subLabel: w.phone || undefined,
    avatarUrl: w.photoUrl || undefined,
    badge: w.isActive ? t(lang, 'active') : t(lang, 'inactive'),
  }));

  const jobOptions: SelectOption[] = (preselectedJob ? [preselectedJob] : pendingJobs).map((j) => ({
    value: j.id,
    label: j.title,
    subLabel: `${j.customerName} — ${j.address || ''}`,
    badge: `${j.amount || 0} BDT`,
  }));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'assignModalTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'assignModalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Mode Switch */}
          {!preselectedJob && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                  mode === 'new'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t(lang, 'assignModeNew')}
              </button>
              <button
                type="button"
                onClick={() => setMode('existing')}
                disabled={pendingJobs.length === 0}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors disabled:opacity-40 ${
                  mode === 'existing'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t(lang, 'assignModeExisting')} ({pendingJobs.length})
              </button>
            </div>
          )}

          {/* Worker Selector */}
          <AnimatedSelect
            label={t(lang, 'selectWorkerLabel')}
            value={workerId}
            onChange={setWorkerId}
            options={workerOptions}
            placeholder="Select field worker..."
            searchable={workers.length > 5}
          />

          {mode === 'existing' ? (
            <AnimatedSelect
              label={t(lang, 'selectExistingJobLabel')}
              value={existingJobId}
              onChange={setExistingJobId}
              options={jobOptions}
              placeholder="Select pending job..."
            />
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t(lang, 'jobTitleLabel')} *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t(lang, 'customerLabel')}
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t(lang, 'amountBdt')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t(lang, 'addressLabel')}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t(lang, 'descriptionLabel')}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || workers.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {submitting ? <CheckCircle2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{t(lang, 'confirmAssign')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
