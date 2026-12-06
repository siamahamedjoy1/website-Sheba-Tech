import React, { useState } from 'react';
import { RefreshCw, Database, Plus, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  CollectionBindings,
  DatabaseSourceType,
  DiscoveredSource,
  DiscoveryRole,
  Language,
} from '../types/ops';
import { FIREBASE_PROJECT_INFO } from '../firebase/client';
import { t } from '../i18n/translations';
import { AnimatedSelect, SelectOption } from './AnimatedSelect';

interface DiscoverySettingsViewProps {
  lang: Language;
  sources: DiscoveredSource[];
  bindings: CollectionBindings;
  scanning: boolean;
  onRescan: () => void;
  onChangeRole: (sourceKey: string, role: DiscoveryRole) => void;
  onAddCustomPath: (sourceDb: DatabaseSourceType, path: string, role: DiscoveryRole) => void;
  onRemoveCustomPath: (sourceDb: DatabaseSourceType, path: string) => void;
  onToggleMultiDb: (patch: Partial<CollectionBindings>) => void;
}

export function DiscoverySettingsView({
  lang,
  sources,
  bindings,
  scanning,
  onRescan,
  onChangeRole,
  onAddCustomPath,
  onRemoveCustomPath,
  onToggleMultiDb,
}: DiscoverySettingsViewProps) {
  const [customDb, setCustomDb] = useState<DatabaseSourceType>('firestore-primary');
  const [customPath, setCustomPath] = useState('');
  const [customRole, setCustomRole] = useState<DiscoveryRole>('jobs');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPath.trim()) return;
    onAddCustomPath(customDb, customPath.trim(), customRole);
    setCustomPath('');
  };

  const dbLabel = (src: DatabaseSourceType) => {
    if (src === 'firestore-primary') return t(lang, 'primaryFirestore');
    if (src === 'firestore-default') return t(lang, 'secondaryFirestore');
    return t(lang, 'realtimeDb');
  };

  const dbOptions: SelectOption[] = [
    { value: 'firestore-primary', label: t(lang, 'primaryFirestore'), badge: 'Primary' },
    { value: 'firestore-default', label: t(lang, 'secondaryFirestore'), badge: 'Secondary' },
    { value: 'rtdb', label: t(lang, 'realtimeDb'), badge: 'RTDB' },
  ];

  const roleOptions: SelectOption[] = [
    { value: 'workers', label: 'Workers / Users', badge: 'Team' },
    { value: 'locations', label: 'GPS Locations', badge: 'GPS' },
    { value: 'jobs', label: 'Jobs / Orders', badge: 'Jobs' },
    { value: 'hisab', label: 'Hisab / Ledger', badge: 'Accounts' },
  ];

  const inspectorRoleOptions: SelectOption[] = [
    ...roleOptions,
    { value: 'unassigned', label: 'Ignore', badge: 'Off' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Connection Architecture */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t(lang, 'discoveryTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t(lang, 'discoveryDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onRescan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? t(lang, 'scanning') : t(lang, 'rescanDb')}</span>
          </button>
        </div>

        {/* Bound Project & Database Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">Joy Agent Project ID</div>
            <div className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
              {FIREBASE_PROJECT_INFO.projectId}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">Primary Joy Agent DB</div>
            <div className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
              {FIREBASE_PROJECT_INFO.firestoreDatabaseId}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-slate-500 dark:text-slate-400">Multi-DB Scanning</div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={bindings.scanDefaultFirestore}
                  onChange={(e) => onToggleMultiDb({ scanDefaultFirestore: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>(default) Joy Agent DB</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={bindings.scanRtdb}
                  onChange={(e) => onToggleMultiDb({ scanRtdb: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>RTDB</span>
              </label>
            </div>
            {bindings.scanRtdb && (
              <div className="space-y-1.5">
                <input
                  type="url"
                  value={bindings.rtdbUrl}
                  onChange={(e) => onToggleMultiDb({ rtdbUrl: e.target.value })}
                  placeholder="https://gen-lang-client-0109929384-default-rtdb.firebaseio.com"
                  className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: 'US',
                      url: `https://${FIREBASE_PROJECT_INFO.projectId}-default-rtdb.firebaseio.com`,
                    },
                    {
                      label: 'Asia (SG)',
                      url: `https://${FIREBASE_PROJECT_INFO.projectId}-default-rtdb.asia-southeast1.firebasedatabase.app`,
                    },
                    {
                      label: 'Europe',
                      url: `https://${FIREBASE_PROJECT_INFO.projectId}-default-rtdb.europe-west1.firebasedatabase.app`,
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onToggleMultiDb({ rtdbUrl: preset.url })}
                      className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
                        bindings.rtdbUrl === preset.url
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Custom Collection Binding Form */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t(lang, 'customBindingTitle')}
        </h3>
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <AnimatedSelect
              value={customDb}
              onChange={(v) => setCustomDb(v as DatabaseSourceType)}
              options={dbOptions}
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Collection Path</label>
            <input
              type="text"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              placeholder={t(lang, 'collectionPathPlaceholder')}
              className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div className="md:col-span-2">
            <AnimatedSelect
              value={customRole}
              onChange={(v) => setCustomRole(v as DiscoveryRole)}
              options={roleOptions}
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 whitespace-nowrap shadow-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'addBinding')}</span>
            </button>
          </div>
        </form>

        {bindings.customPaths.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {bindings.customPaths.map((cp) => (
              <div
                key={`${cp.sourceDb}:${cp.path}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
              >
                <span className="font-mono">{cp.path}</span>
                <span className="text-slate-500">→ {cp.role}</span>
                <button
                  type="button"
                  onClick={() => onRemoveCustomPath(cp.sourceDb, cp.path)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Discovered Collections Inspector Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Database className="w-4 h-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Discovered Collections & RTDB Nodes ({sources.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          {sources.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {scanning ? t(lang, 'scanning') : t(lang, 'noDataYet')}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/50">
                  <th className="py-2.5 px-4 font-medium">Source DB</th>
                  <th className="py-2.5 px-4 font-medium">Collection / Node</th>
                  <th className="py-2.5 px-4 font-medium text-right">Records</th>
                  <th className="py-2.5 px-4 font-medium">Detected Fields</th>
                  <th className="py-2.5 px-4 font-medium">{t(lang, 'bindRole')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {sources.map((src) => (
                  <tr key={src.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {dbLabel(src.sourceDb)}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-1.5">
                        {src.status === 'synced' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        )}
                        <span>/{src.path}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {src.count}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {src.sampleFields.length > 0
                        ? src.sampleFields.join(', ')
                        : src.errorMessage || '—'}
                    </td>
                    <td className="py-3 px-4 w-48">
                      <AnimatedSelect
                        value={src.assignedRole}
                        onChange={(v) => onChangeRole(src.key, v as DiscoveryRole)}
                        options={inspectorRoleOptions}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
