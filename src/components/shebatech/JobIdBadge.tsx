import React, { useState } from 'react';
import { Check, Copy, Hash } from 'lucide-react';
import { copyTextToClipboard } from '../../utils/locationHelpers';

interface JobIdBadgeProps {
  jobId?: string | null;
  lang: 'bn' | 'en';
  variant?: 'default' | 'compact';
  className?: string;
}

export function JobIdBadge({
  jobId,
  lang,
  variant = 'default',
  className = '',
}: JobIdBadgeProps) {
  const [copied, setCopied] = useState(false);
  const cleanId = typeof jobId === 'string' ? jobId.trim() : '';

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!cleanId) return;
    const ok = await copyTextToClipboard(cleanId);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (!cleanId) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap ${
          variant === 'compact' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
        } ${className}`}
      >
        <Hash className={variant === 'compact' ? 'w-2.5 h-2.5 opacity-70' : 'w-3 h-3 opacity-70'} />
        <span>{lang === 'bn' ? 'জব আইডি নাই' : 'No Job ID'}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors max-w-full ${
        copied
          ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
          : 'border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
      } ${variant === 'compact' ? 'pl-2 pr-1 py-0.5 text-[10px]' : 'pl-2.5 pr-1 py-1 text-[11px]'} ${className}`}
    >
      <Hash className={variant === 'compact' ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
      <span className="font-mono font-bold truncate max-w-[160px]" title={cleanId}>
        {cleanId}
      </span>
      <button
        type="button"
        onClick={(e) => void handleCopy(e)}
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold transition-colors shrink-0 ${
          copied
            ? 'bg-emerald-600 text-white'
            : 'bg-white/90 dark:bg-slate-900/80 hover:bg-indigo-600 hover:text-white text-indigo-700 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800/70'
        }`}
        title={lang === 'bn' ? 'জব আইডি কপি করুন' : 'Copy Job ID'}
        aria-label={lang === 'bn' ? 'জব আইডি কপি করুন' : 'Copy Job ID'}
      >
        {copied ? (
          <>
            <Check className="w-3 h-3" />
            <span className="text-[9px]">{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3" />
            {variant !== 'compact' && (
              <span className="text-[9px]">{lang === 'bn' ? 'কপি' : 'Copy'}</span>
            )}
          </>
        )}
      </button>
    </span>
  );
}
