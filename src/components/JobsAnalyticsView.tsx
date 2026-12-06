import React, { useMemo, useState } from 'react';
import {
  Search,
  Trophy,
  CheckCircle2,
  Clock,
  Briefcase,
  X,
  UserCheck,
  Play,
} from 'lucide-react';
import { JobNormalizedStatus, JobRecord, Language, WorkerRecord } from '../types/ops';
import { t } from '../i18n/translations';

interface JobsAnalyticsViewProps {
  lang: Language;
  jobs: JobRecord[];
  workers: WorkerRecord[];
  onAssignExistingJob: (job: JobRecord) => void;
  onCreateAndAssign: () => void;
  onUpdateJobStatus: (job: JobRecord, status: JobNormalizedStatus) => Promise<void>;
}

interface PosterStat {
  key: string;
  name: string;
  total: number;
  completed: number;
  active: number;
  totalValue: number;
}

export function JobsAnalyticsView({
  lang,
  jobs,
  workers,
  onAssignExistingJob,
  onCreateAndAssign,
  onUpdateJobStatus,
}: JobsAnalyticsViewProps) {
  const [selectedPoster, setSelectedPoster] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | JobNormalizedStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = jobs.length;
    const completed = jobs.filter((j) => j.status === 'completed').length;
    const ongoingPending = jobs.filter((j) => j.status === 'in_progress' || j.status === 'pending').length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const totalValue = jobs.reduce((acc, j) => acc + (j.amount || 0), 0);
    return { total, completed, ongoingPending, completionPct, totalValue };
  }, [jobs]);

  const postersLeaderboard = useMemo<PosterStat[]>(() => {
    const map: Record<string, PosterStat> = {};
    for (const job of jobs) {
      const name = job.postedByName || 'Dispatch Admin';
      const key = name.toLowerCase();
      if (!map[key]) {
        map[key] = { key, name, total: 0, completed: 0, active: 0, totalValue: 0 };
      }
      map[key].total += 1;
      if (job.status === 'completed') map[key].completed += 1;
      if (job.status === 'in_progress' || job.status === 'pending') map[key].active += 1;
      map[key].totalValue += job.amount || 0;
    }
    return Object.values(map).sort((a, b) => b.total - a.total || b.completed - a.completed);
  }, [jobs]);

  const workerNameById = useMemo(() => {
    const lookup: Record<string, string> = {};
    for (const w of workers) lookup[w.id] = w.name;
    return lookup;
  }, [workers]);

  const filteredJobs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jobs.filter((j) => {
      if (selectedPoster && (j.postedByName || 'Dispatch Admin').toLowerCase() !== selectedPoster) {
        return false;
      }
      if (statusFilter !== 'all' && j.status !== statusFilter) {
        return false;
      }
      if (q) {
        const assignee = j.assignedToName || workerNameById[j.assignedToId] || '';
        const haystack = `${j.title} ${j.customerName} ${j.address} ${j.postedByName} ${assignee}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, selectedPoster, statusFilter, searchTerm, workerNameById]);

  const activePosterLabel = useMemo(() => {
    if (!selectedPoster) return null;
    return postersLeaderboard.find((p) => p.key === selectedPoster)?.name ?? selectedPoster;
  }, [selectedPoster, postersLeaderboard]);

  const handleStatusChange = async (job: JobRecord, next: JobNormalizedStatus) => {
    setUpdatingId(job.id);
    try {
      await onUpdateJobStatus(job, next);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Metrics & Live Completion Progress Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'totalJobs')}</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t(lang, 'totalFleetValue')}:{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              ৳{stats.totalValue.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t(lang, 'completedJobs')}</span>
            <span className="font-mono tabular-nums font-semibold" style={{ color: '#059669' }}>
              {stats.completionPct}%
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.completed}
          </div>
          <div className="mt-2.5 w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${stats.completionPct}%`, backgroundColor: '#059669' }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'ongoingPendingJobs')}</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {stats.ongoingPending}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {jobs.filter((j) => j.status === 'in_progress').length} {t(lang, 'statusInProgress')} ·{' '}
            {jobs.filter((j) => j.status === 'pending').length} {t(lang, 'statusPending')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'assignModalTitle')}</div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {workers.filter((w) => w.isActive).length} {t(lang, 'active')}
            </div>
          </div>
          <button
            type="button"
            onClick={onCreateAndAssign}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>{t(lang, 'assignJobCta')}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Posters Leaderboard + Live Job Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Job Posters Leaderboard */}
        <section className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Trophy className="w-4 h-4 text-amber-500" />
                <h3>{t(lang, 'postersLeaderboard')}</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'postersSubtitle')}
              </p>
            </div>
            {selectedPoster && (
              <button
                type="button"
                onClick={() => setSelectedPoster(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
              >
                <X className="w-3 h-3" />
                <span>{t(lang, 'clearFilter')}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
            {postersLeaderboard.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t(lang, 'noDataYet')}
              </div>
            ) : (
              postersLeaderboard.map((poster, index) => {
                const isSelected = selectedPoster === poster.key;
                const pct = poster.total > 0 ? Math.round((poster.completed / poster.total) * 100) : 0;
                return (
                  <button
                    key={poster.key}
                    type="button"
                    onClick={() => setSelectedPoster(isSelected ? null : poster.key)}
                    className={`w-full text-left p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                      isSelected ? 'bg-slate-100/80 dark:bg-slate-800' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-xs font-mono tabular-nums text-slate-400">
                          {String(index + 1).padStart(2, '0')}.
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {poster.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {poster.completed} {t(lang, 'statusCompleted')} · {poster.active} {t(lang, 'ongoingPendingJobs')}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {poster.total}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {pct}%
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: '#059669' }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Live Job Queue Table */}
        <section className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(lang, 'jobQueue')}
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  ({filteredJobs.length})
                </span>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
                {(['all', 'pending', 'in_progress', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      statusFilter === st
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {st === 'all'
                      ? t(lang, 'statusAll')
                      : st === 'pending'
                      ? t(lang, 'statusPending')
                      : st === 'in_progress'
                      ? t(lang, 'statusInProgress')
                      : t(lang, 'statusCompleted')}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t(lang, 'searchJobs')}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/20 dark:focus:ring-slate-100/20"
                />
              </div>

              {activePosterLabel && (
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <span className="text-slate-500 dark:text-slate-400">{t(lang, 'filteredByPoster')}</span>
                  <span className="font-semibold">{activePosterLabel}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedPoster(null)}
                    className="underline text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  >
                    {t(lang, 'clearFilter')}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            {filteredJobs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                {t(lang, 'emptyJobs')}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                    <th className="py-2.5 px-4 font-medium">{t(lang, 'jobTitleLabel')}</th>
                    <th className="py-2.5 px-4 font-medium">{t(lang, 'postedBy')}</th>
                    <th className="py-2.5 px-4 font-medium">{t(lang, 'assignedTo')}</th>
                    <th className="py-2.5 px-4 font-medium text-right">{t(lang, 'amountBdt')}</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredJobs.map((job) => {
                    const assigneeName =
                      job.assignedToName ||
                      (job.assignedToId ? workerNameById[job.assignedToId] : '') ||
                      '';
                    const statusColor =
                      job.status === 'completed'
                        ? '#059669'
                        : job.status === 'cancelled'
                        ? '#E11D48'
                        : '#D97706';
                    const statusText =
                      job.status === 'completed'
                        ? t(lang, 'statusCompleted')
                        : job.status === 'in_progress'
                        ? t(lang, 'statusInProgress')
                        : job.status === 'cancelled'
                        ? t(lang, 'statusCancelled')
                        : t(lang, 'statusPending');

                    return (
                      <tr key={job.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 align-top">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {job.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span style={{ color: statusColor }} className="font-medium">
                              {statusText}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{job.customerName}</span>
                            {job.address ? (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{job.address}</span>
                              </>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top text-xs text-slate-700 dark:text-slate-300">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPoster((job.postedByName || 'Dispatch Admin').toLowerCase())
                            }
                            className="hover:underline font-medium text-left"
                          >
                            {job.postedByName}
                          </button>
                        </td>
                        <td className="py-3 px-4 align-top text-xs">
                          {assigneeName ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{assigneeName}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">{t(lang, 'unassigned')}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">
                          {job.amount > 0 ? `৳${job.amount.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-3 px-4 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAssignExistingJob(job)}
                              className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-900 transition-colors whitespace-nowrap"
                            >
                              {t(lang, 'assignJobCta')}
                            </button>
                            {job.status === 'pending' && (
                              <button
                                type="button"
                                disabled={updatingId === job.id}
                                onClick={() => handleStatusChange(job, 'in_progress')}
                                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50"
                                title={t(lang, 'markInProgress')}
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {job.status !== 'completed' && (
                              <button
                                type="button"
                                disabled={updatingId === job.id}
                                onClick={() => handleStatusChange(job, 'completed')}
                                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
                                title={t(lang, 'markCompleted')}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {job.status === 'completed' && (
                              <span className="p-1.5 text-emerald-600" title={t(lang, 'statusCompleted')}>
                                <Clock className="w-3.5 h-3.5 opacity-40" />
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
