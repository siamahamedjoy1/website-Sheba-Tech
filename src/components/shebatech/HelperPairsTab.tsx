import React, { useState, useEffect, useMemo } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useSpring,
} from 'motion/react';
import {
  Users,
  Save,
  Check,
  Link2,
  Unlink,
  Wrench,
  UserCheck,
  Calendar,
  Search,
  Shuffle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  X,
  Phone,
  Loader2,
} from 'lucide-react';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { ShebaTechUser } from '../../types/shebatech';
import { getHelperAssignment, saveHelperAssignment } from '../../firebase/shebatechService';
import { Tilt3DCard, FloatingIsoCube3D } from './Motion3DPrimitives';

interface HelperPairsTabProps {
  lang: 'bn' | 'en';
  users: ShebaTechUser[];
}

function AnimatedCount({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 90, damping: 20, mass: 0.6 });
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

  return <span className="font-mono tabular-nums">{display}</span>;
}

function WorkerAvatar({
  name,
  photoUrl,
  sizeClass = 'w-12 h-12',
  textClass = 'text-sm',
  variant = 'primary',
}: {
  name: string;
  photoUrl?: string;
  sizeClass?: string;
  textClass?: string;
  variant?: 'primary' | 'secondary';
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
        className={`${sizeClass} rounded-2xl overflow-hidden shrink-0 ring-2 ${
          variant === 'primary'
            ? 'ring-[var(--theme-accent-soft)]'
            : 'ring-sky-500/25'
        } bg-[var(--theme-muted)]`}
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
      className={`${sizeClass} rounded-2xl shrink-0 ring-2 ${
        variant === 'primary'
          ? 'ring-[var(--theme-accent-soft)] bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))]'
          : 'ring-sky-500/25 bg-gradient-to-br from-sky-600 to-indigo-700'
      } text-white flex items-center justify-center font-extrabold ${textClass} select-none`}
    >
      {initials}
    </div>
  );
}

function resolveUserPhoto(u?: ShebaTechUser): string | undefined {
  if (!u) return undefined;
  const raw = u as unknown as Record<string, unknown>;
  return (
    u.photoUrl ||
    (typeof raw.avatarUrl === 'string' ? raw.avatarUrl : undefined) ||
    (typeof raw.photo === 'string' ? raw.photo : undefined)
  );
}

export function HelperPairsTab({ lang, users }: HelperPairsTabProps) {
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [dateStr, setDateStr] = useState(todayStr);
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [savedSnapshot, setSavedSnapshot] = useState<string>('{}');
  const [loadingDate, setLoadingDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTechUid, setActiveTechUid] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const technicians = useMemo(
    () => users.filter((u) => u.role === 'technician' || !u.role),
    [users]
  );
  const helpers = useMemo(
    () => users.filter((u) => u.role === 'helper'),
    [users]
  );

  const helperMap = useMemo(() => {
    const map = new Map<string, ShebaTechUser>();
    helpers.forEach((h) => map.set(h.userId, h));
    return map;
  }, [helpers]);

  const techMap = useMemo(() => {
    const map = new Map<string, ShebaTechUser>();
    technicians.forEach((t) => map.set(t.userId, t));
    return map;
  }, [technicians]);

  useEffect(() => {
    let isMounted = true;
    setLoadingDate(true);
    getHelperAssignment(dateStr)
      .then((res) => {
        if (isMounted) {
          const loaded = res.pairs || {};
          setPairs(loaded);
          setSavedSnapshot(JSON.stringify(loaded));
        }
      })
      .finally(() => {
        if (isMounted) setLoadingDate(false);
      });
    return () => {
      isMounted = false;
    };
  }, [dateStr]);

  const isDirty = JSON.stringify(pairs) !== savedSnapshot;

  // Reverse lookup: which technician currently owns helperUid
  const helperAssignedToTech = useMemo(() => {
    const rev = new Map<string, ShebaTechUser>();
    Object.entries(pairs).forEach(([techUid, helperUid]) => {
      if (helperUid) {
        const tech = techMap.get(techUid);
        if (tech) rev.set(helperUid, tech);
      }
    });
    return rev;
  }, [pairs, techMap]);

  const pairedCount = useMemo(
    () => technicians.filter((t) => Boolean(pairs[t.userId])).length,
    [technicians, pairs]
  );

  const pairRatio = technicians.length > 0 ? pairedCount / technicians.length : 0;

  const filteredTechnicians = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return technicians;
    return technicians.filter((t) => {
      const assignedHelper = pairs[t.userId] ? helperMap.get(pairs[t.userId]) : undefined;
      const hay = `${t.name} ${t.phone} ${assignedHelper?.name || ''} ${assignedHelper?.phone || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [technicians, pairs, helperMap, searchQuery]);

  const handlePairChange = (techUid: string, helperUid: string) => {
    setPairs((prev) => {
      const next = { ...prev };
      if (!helperUid) {
        delete next[techUid];
      } else {
        // Ensure a helper isn't accidentally double-assigned to another tech on the same day
        Object.keys(next).forEach((k) => {
          if (k !== techUid && next[k] === helperUid) {
            delete next[k];
          }
        });
        next[techUid] = helperUid;
      }
      return next;
    });
  };

  const handleAssignFromHelperPool = (helperUid: string) => {
    // If a technician card is currently focused, assign directly to them; else pick first unpaired tech
    const targetTech =
      (activeTechUid && techMap.get(activeTechUid)) ||
      technicians.find((t) => !pairs[t.userId]);
    if (!targetTech) {
      setToast({
        text:
          lang === 'bn'
            ? 'সব টেকনিশিয়ানের পেয়ার পূর্ণ — আগে একটি টেকনিশিয়ান কার্ড সিলেক্ট করুন'
            : 'All technicians paired — select a technician card first to swap',
        tone: 'danger',
      });
      return;
    }
    handlePairChange(targetTech.userId, helperUid);
    setActiveTechUid(null);
  };

  const handleAutoPairRemaining = () => {
    const usedHelpers = new Set(Object.values(pairs).filter(Boolean));
    const freeHelpers = helpers.filter((h) => !usedHelpers.has(h.userId));
    const freeTechs = technicians.filter((t) => !pairs[t.userId]);

    if (freeTechs.length === 0 || freeHelpers.length === 0) {
      setToast({
        text:
          lang === 'bn'
            ? 'অটো-পেয়ার করার মতো ফাঁকা টেকনিশিয়ান বা হেল্পার নেই'
            : 'No unpaired technicians or free helpers available',
        tone: 'danger',
      });
      return;
    }

    const next = { ...pairs };
    const count = Math.min(freeTechs.length, freeHelpers.length);
    for (let i = 0; i < count; i++) {
      next[freeTechs[i].userId] = freeHelpers[i].userId;
    }
    setPairs(next);
    setToast({
      text:
        lang === 'bn'
          ? `${count}টি নতুন পেয়ার অটো-ম্যাচ করা হয়েছে (সংরক্ষণ করুন)`
          : `Auto-matched ${count} new pairs (remember to save)`,
      tone: 'success',
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const names: Record<string, string> = {};
      users.forEach((u) => {
        names[u.userId] = u.name;
      });
      await saveHelperAssignment({
        date: dateStr,
        pairs,
        names,
      });
      setSavedSnapshot(JSON.stringify(pairs));
      setToast({
        text:
          lang === 'bn'
            ? `${dateStr} তারিখের পেয়ারিং সফলভাবে সেভ হয়েছে!`
            : `Pairings saved for ${dateStr}!`,
        tone: 'success',
      });
    } catch {
      setToast({
        text: lang === 'bn' ? 'সংরক্ষণ করতে সমস্যা হয়েছে' : 'Failed to save pairings',
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        {/* Header Bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center">
              <FloatingIsoCube3D size={36} accent="theme" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
                {lang === 'bn'
                  ? 'দৈনিক টেকনিশিয়ান ও হেল্পার পেয়ারিং'
                  : 'Daily Technician & Helper Pairing'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'bn'
                  ? 'প্রতিদিনের ফিল্ড ডিউটির জন্য টেকনিশিয়ানের সাথে সহকারী (হেল্পার) জুটি তৈরি ও লাইভ সিঙ্ক করুন।'
                  : 'Pair field technicians with daily helpers using interactive visual team cards.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-52">
              <AnimatedDatePicker
                value={dateStr}
                onChange={setDateStr}
                placeholder="Select date..."
              />
            </div>
            {dateStr !== todayStr && (
              <button
                type="button"
                onClick={() => setDateStr(todayStr)}
                className="px-3 py-2 rounded-xl bg-[var(--theme-card)] border border-[var(--theme-border)] text-xs font-bold text-[var(--theme-accent-text)] hover:opacity-90"
              >
                {lang === 'bn' ? 'আজ' : 'Today'}
              </button>
            )}

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleAutoPairRemaining}
              className="px-4 py-2 rounded-full bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" />
              <span>{lang === 'bn' ? 'অটো পেয়ার' : 'Auto Pair'}</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2.5 rounded-full bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white text-xs font-bold flex items-center gap-2 shadow-lg disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {saving
                  ? lang === 'bn'
                    ? 'সেভ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'পেয়ারিং সংরক্ষণ করুন'
                    : 'Save Pairings'}
              </span>
            </motion.button>
          </div>
        </motion.div>

        {/* 3 Animated Summary Bento Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1: Active Pairs Hero */}
          <Tilt3DCard
            delay={0.03}
            maxTilt={5}
            className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-via),var(--theme-hero-to))] text-white p-5 flex flex-col justify-between min-h-[144px] h-full shadow-lg"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/85">
                {lang === 'bn' ? 'গঠিত জুটি (পেয়ার)' : 'Active Team Pairs'}
              </span>
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Link2 className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-3xl font-extrabold tracking-tight leading-none">
                <AnimatedCount value={pairedCount} />{' '}
                <span className="text-base font-semibold text-white/75 font-mono">
                  / {technicians.length}
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pairRatio }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full bg-white rounded-full"
                />
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 2: Technicians & Helpers Count */}
          <Tilt3DCard
            delay={0.08}
            maxTilt={5}
            className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 flex flex-col justify-between min-h-[144px] h-full"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'মোট টেকনিশিয়ান ও হেল্পার' : 'Technicians & Helpers'}
              </span>
              <span className="w-8 h-8 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-4">
              <div>
                <div className="text-2xl font-extrabold text-slate-950 dark:text-white leading-none">
                  <AnimatedCount value={technicians.length} />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'bn' ? 'টেকনিশিয়ান' : 'Technicians'}
                </div>
              </div>
              <div className="h-8 w-px bg-[var(--theme-border)]" />
              <div>
                <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 leading-none">
                  <AnimatedCount value={helpers.length} />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'bn' ? 'সহকারী (হেল্পার)' : 'Helpers'}
                </div>
              </div>
            </div>
          </Tilt3DCard>

          {/* Card 3: Sync Status */}
          <Tilt3DCard
            delay={0.13}
            maxTilt={5}
            className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 flex flex-col justify-between min-h-[144px] h-full"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'bn' ? 'তারিখ ও সিঙ্ক অবস্থা' : 'Date & Sync Status'}
              </span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  isDirty
                    ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isDirty ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              </span>
            </div>
            <div className="mt-3">
              <div className="text-xl font-extrabold font-mono tabular-nums text-slate-950 dark:text-white leading-none">
                {dateStr}
              </div>
              <div className="mt-2 text-xs font-semibold">
                {loadingDate ? (
                  <span className="text-slate-400">
                    {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading pairings...'}
                  </span>
                ) : isDirty ? (
                  <span className="text-amber-600 dark:text-amber-400">
                    {lang === 'bn'
                      ? 'পরিবর্তন সেভ বাকি — উপরে সংরক্ষণ করুন'
                      : 'Unsaved changes — click Save Pairings'}
                  </span>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {lang === 'bn' ? 'জয় এজেন্টে সংরক্ষিত রয়েছে' : 'All pairings synced'}
                  </span>
                )}
              </div>
            </div>
          </Tilt3DCard>
        </div>

        {/* 2-Column Interactive Pairing Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left 8 Cols: Animated Technician ↔ Helper Visual Pair Cards */}
          <div className="xl:col-span-8 space-y-4">
            {/* Search Filter */}
            <div className="rounded-2xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-3 flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'টেকনিশিয়ান বা হেল্পারের নাম/ফোন খুঁজুন...'
                      : 'Search technician or helper...'
                  }
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--theme-muted)] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/40"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {activeTechUid && (
                <button
                  type="button"
                  onClick={() => setActiveTechUid(null)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] text-xs font-bold whitespace-nowrap"
                >
                  {lang === 'bn' ? 'সিলেকশন বাতিল' : 'Clear Focus'}
                </button>
              )}
            </div>

            {/* Pair Cards List */}
            <div className="space-y-3.5">
                {filteredTechnicians.map((tech, idx) => {
                  const currentHelperUid = pairs[tech.userId] || '';
                  const assignedHelper = currentHelperUid ? helperMap.get(currentHelperUid) : undefined;
                  const isFocused = activeTechUid === tech.userId;

                  return (
                    <Tilt3DCard
                      key={tech.userId}
                      delay={Math.min(idx * 0.04, 0.25)}
                      maxTilt={2.5}
                      hoverLift={-3}
                      onClick={() => setActiveTechUid(isFocused ? null : tech.userId)}
                      className={`cursor-pointer rounded-3xl bg-[var(--theme-card)] border p-4 sm:p-5 transition-colors ${
                        isFocused
                          ? 'border-[var(--theme-accent)] ring-2 ring-[var(--theme-accent)]/25'
                          : assignedHelper
                            ? 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]/50'
                            : 'border-[var(--theme-border)] hover:border-amber-500/50'
                      }`}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        {/* Technician Profile (5 cols) */}
                        <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                          <WorkerAvatar
                            name={tech.name}
                            photoUrl={resolveUserPhoto(tech)}
                            sizeClass="w-12 h-12"
                            textClass="text-sm"
                            variant="primary"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-slate-950 dark:text-white truncate">
                              {tech.name}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent-text)]">
                                <Wrench className="w-3 h-3" />
                                {lang === 'bn' ? 'টেকনিশিয়ান' : 'Technician'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums truncate">{tech.phone}</span>
                            </div>
                          </div>
                        </div>

                        {/* Animated Center Connector (2 cols) */}
                        <div className="md:col-span-2 flex items-center justify-center gap-1.5">
                          <div
                            className={`hidden md:block h-0.5 flex-1 rounded-full transition-colors ${
                              assignedHelper
                                ? 'bg-[var(--theme-accent)]'
                                : 'bg-[var(--theme-border)]'
                            }`}
                          />
                          <motion.div
                            animate={assignedHelper ? { scale: [1, 1.12, 1] } : undefined}
                            transition={{ duration: 0.4 }}
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              assignedHelper
                                ? 'bg-[var(--theme-accent)] text-white shadow-sm'
                                : 'bg-[var(--theme-muted)] text-slate-400'
                            }`}
                          >
                            {assignedHelper ? (
                              <Link2 className="w-4 h-4" />
                            ) : (
                              <ArrowRight className="w-4 h-4" />
                            )}
                          </motion.div>
                          <div
                            className={`hidden md:block h-0.5 flex-1 rounded-full transition-colors ${
                              assignedHelper
                                ? 'bg-[var(--theme-accent)]'
                                : 'bg-[var(--theme-border)]'
                            }`}
                          />
                        </div>

                        {/* Assigned Helper Slot + Dropdown (5 cols) */}
                        <div
                          className="md:col-span-5 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <AnimatePresence mode="wait">
                            {assignedHelper ? (
                              <motion.div
                                key={assignedHelper.userId}
                                initial={{ opacity: 0, x: 12, scale: 0.97 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: -10, scale: 0.97 }}
                                transition={{ duration: 0.22 }}
                                className="p-2.5 rounded-2xl bg-[var(--theme-muted)] flex items-center justify-between gap-2.5"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <WorkerAvatar
                                    name={assignedHelper.name}
                                    photoUrl={resolveUserPhoto(assignedHelper)}
                                    sizeClass="w-9 h-9"
                                    textClass="text-xs"
                                    variant="secondary"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                                      {assignedHelper.name}
                                    </div>
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                                      {assignedHelper.phone}
                                    </div>
                                  </div>
                                </div>
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  type="button"
                                  onClick={() => handlePairChange(tech.userId, '')}
                                  className="p-1.5 rounded-xl hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 transition-colors shrink-0"
                                  title={lang === 'bn' ? 'পেয়ার সরান' : 'Unlink helper'}
                                >
                                  <Unlink className="w-3.5 h-3.5" />
                                </motion.button>
                              </motion.div>
                            ) : (
                              <motion.div
                                key="no-helper"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="p-2.5 rounded-2xl border border-dashed border-[var(--theme-border)] text-[11px] text-slate-400 text-center"
                              >
                                {lang === 'bn'
                                  ? 'সহকারী নির্ধারিত নয় — নিচ থেকে বাছাই করুন'
                                  : 'No helper paired yet'}
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {(() => {
                            const helperOptions: SelectOption[] = [
                              { value: '', label: lang === 'bn' ? '-- হেল্পার নেই --' : '-- No Helper --' },
                              ...helpers.map((h) => {
                                const takenBy = helperAssignedToTech.get(h.userId);
                                const takenLabel = takenBy && takenBy.userId !== tech.userId ? ` [${takenBy.name}]` : '';
                                return {
                                  value: h.userId,
                                  label: `${h.name}${takenLabel}`,
                                  subLabel: h.phone || undefined,
                                  avatarUrl: h.photoUrl || undefined,
                                  badge: takenBy && takenBy.userId !== tech.userId ? 'Busy' : 'Available',
                                };
                              }),
                            ];
                            return (
                              <AnimatedSelect
                                value={currentHelperUid}
                                onChange={(val) => handlePairChange(tech.userId, val)}
                                options={helperOptions}
                                placeholder={lang === 'bn' ? '-- হেল্পার নেই --' : '-- No Helper --'}
                                searchable={helpers.length > 5}
                              />
                            );
                          })()}
                        </div>
                      </div>
                    </Tilt3DCard>
                  );
                })}

              {filteredTechnicians.length === 0 && (
                <div className="rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] py-12 text-center text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'কোনো টেকনিশিয়ান পাওয়া যায়নি।'
                    : 'No technicians found.'}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Cols: Helper Roster Pool (Click-to-Assign!) */}
          <motion.div
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.15 }}
            className="xl:col-span-4 rounded-3xl bg-[var(--theme-card)] border border-[var(--theme-border)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--theme-accent-text)]" />
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  {lang === 'bn' ? 'সহকারী (হেল্পার) তালিকা' : 'Available Helpers Pool'}
                </h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {helpers.length} {lang === 'bn' ? 'জন' : 'total'}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {activeTechUid
                ? lang === 'bn'
                  ? `${techMap.get(activeTechUid)?.name}-এর সাথে যুক্ত করতে নিচের হেল্পারে ক্লিক করুন।`
                  : `Click a helper below to pair with ${techMap.get(activeTechUid)?.name}.`
                : lang === 'bn'
                  ? 'যেকোনো হেল্পারে ক্লিক করলে ফাঁকা টেকনিশিয়ানের সাথে দ্রুত পেয়ার হবে।'
                  : 'Click any helper to quick-pair with the next available technician.'}
            </p>

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {helpers.map((h) => {
                const ownerTech = helperAssignedToTech.get(h.userId);
                return (
                  <motion.button
                    key={h.userId}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => handleAssignFromHelperPool(h.userId)}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                      ownerTech
                        ? 'bg-[var(--theme-muted)]/60 border-[var(--theme-border)]'
                        : 'bg-[var(--theme-card)] border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <WorkerAvatar
                        name={h.name}
                        photoUrl={resolveUserPhoto(h)}
                        sizeClass="w-10 h-10"
                        textClass="text-xs"
                        variant="secondary"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                          {h.name}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span className="truncate">{h.phone}</span>
                        </div>
                      </div>
                    </div>

                    {ownerTech ? (
                      <span className="text-[11px] font-semibold text-[var(--theme-accent-text)] truncate max-w-[110px] shrink-0">
                        → {ownerTech.name}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {lang === 'bn' ? 'প্রস্তুত' : 'Free'}
                      </span>
                    )}
                  </motion.button>
                );
              })}

              {helpers.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'কোনো হেল্পার কর্মী পাওয়া যায়নি।'
                    : 'No helpers registered yet.'}
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Floating Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold flex items-center gap-2.5 ${
                toast.tone === 'success'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-rose-600 border-rose-500 text-white'
              }`}
            >
              {toast.tone === 'success' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
