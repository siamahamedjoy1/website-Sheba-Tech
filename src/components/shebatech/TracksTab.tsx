import React, { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { MapPin, Clock, Sparkles, Compass } from 'lucide-react';
import { ShebaTechUser } from '../../types/shebatech';
import { getTrackDoc } from '../../firebase/shebatechService';
import { st } from '../../i18n/shebatechTranslations';
import { AnimatedSelect, SelectOption } from '../AnimatedSelect';
import { AnimatedDatePicker } from '../AnimatedDatePicker';
import { Tilt3DCard, FloatingIsoCube3D, AnimatedCounter3D } from './Motion3DPrimitives';

interface TracksTabProps {
  lang: 'bn' | 'en';
  users: ShebaTechUser[];
}

export function TracksTab({ lang, users }: TracksTabProps) {
  const [selectedUser, setSelectedUser] = useState(users[0]?.userId || '');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().split('T')[0]);
  const [hourStr, setHourStr] = useState('12');
  const [points, setPoints] = useState<Array<{ lat: number; lng: number; t: number; acc?: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleFetchTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !dateStr || !hourStr) return;
    setLoading(true);
    setSearched(true);
    const doc = await getTrackDoc(selectedUser, dateStr, hourStr);
    setPoints(doc?.points || []);
    setLoading(false);
  };

  const workerOptions: SelectOption[] = users.map((u) => ({
    value: u.userId,
    label: u.name,
    subLabel: u.userId,
    avatarUrl: u.photoUrl || undefined,
    badge: u.role || 'Tech',
  }));

  const hourOptions: SelectOption[] = Array.from({ length: 24 }).map((_, i) => {
    const h = String(i).padStart(2, '0');
    return {
      value: h,
      label: `${h}:00 - ${h}:59`,
      badge: `Hour ${h}`,
    };
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-8">
        <div className="flex items-center gap-3.5">
          <div className="hidden sm:flex items-center justify-center">
            <FloatingIsoCube3D size={36} accent="theme" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] text-[11px] font-bold mb-1">
              <Sparkles className="w-3 h-3" />
              <span>{lang === 'bn' ? 'রুট ও ট্র্যাকিং আর্কাইভ' : '3D Route & GPS Playback'}</span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {st(lang, 'trackRoute')}
            </h2>
          </div>
        </div>

        <Tilt3DCard
          disableTilt
          hoverLift={-2}
          className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl p-5 shadow-sm"
        >
          <form onSubmit={handleFetchTrack} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end text-xs">
            <div>
              <AnimatedSelect
                label="Worker"
                value={selectedUser}
                onChange={setSelectedUser}
                options={workerOptions}
                placeholder="Select worker..."
                searchable={users.length > 5}
              />
            </div>

            <div>
              <AnimatedDatePicker
                label="Date"
                value={dateStr}
                onChange={setDateStr}
                placeholder="Select date..."
              />
            </div>

            <div>
              <AnimatedSelect
                label="Hour (00 - 23)"
                value={hourStr}
                onChange={setHourStr}
                options={hourOptions}
                placeholder="Select hour..."
              />
            </div>

            <div>
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ y: -1.5, scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                className="w-full h-10 px-5 rounded-xl bg-[linear-gradient(135deg,var(--theme-hero-from),var(--theme-hero-to))] text-white font-bold hover:opacity-95 shadow-md transition-all"
              >
                {loading ? 'Loading...' : st(lang, 'viewRoute')}
              </motion.button>
            </div>
          </form>
        </Tilt3DCard>

        {/* Points result list */}
        <Tilt3DCard
          delay={0.08}
          maxTilt={2.5}
          hoverLift={-2}
          className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-3xl p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--theme-accent-text)]" />
              <span>
                Track Coordinates (<AnimatedCounter3D value={points.length} /> points recorded in hour {hourStr}:00)
              </span>
            </h3>
          </div>

          <AnimatePresence mode="wait">
            {points.length > 0 ? (
              <motion.div
                key={`${selectedUser}-${dateStr}-${hourStr}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs custom-scrollbar pr-1"
              >
                {points.map((pt, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.35) }}
                    className="py-2.5 px-2 rounded-xl hover:bg-[var(--theme-muted)]/60 transition-colors flex items-center justify-between gap-3"
                  >
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] font-bold text-[11px]">
                      #{idx + 1}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-500" />
                      Lat: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{pt.lat.toFixed(6)}</strong>
                    </span>
                    <span>
                      Lng: <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{pt.lng.toFixed(6)}</strong>
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {new Date(pt.t).toLocaleTimeString()}
                    </span>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="empty-tracks"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-10 text-xs text-slate-400"
              >
                {searched ? 'No GPS track points found for this worker & hour.' : 'Select worker and date, then click View Route.'}
              </motion.div>
            )}
          </AnimatePresence>
        </Tilt3DCard>
      </div>
    </MotionConfig>
  );
}
