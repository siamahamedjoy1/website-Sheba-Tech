import React, { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface AnimatedMonthPickerProps {
  value: string; // YYYY-MM
  onChange: (monthStr: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

export function AnimatedMonthPicker({
  value,
  onChange,
  label,
  placeholder = 'Select month...',
  className = '',
}: AnimatedMonthPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialDate = value ? new Date(`${value}-01`) : new Date();
  const [currentYear, setCurrentYear] = useState(initialDate.getFullYear());

  useEffect(() => {
    if (value) {
      const parts = value.split('-');
      if (parts.length === 2) {
        setCurrentYear(Number(parts[0]));
      }
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const months = [
    { name: 'January', val: '01' },
    { name: 'February', val: '02' },
    { name: 'March', val: '03' },
    { name: 'April', val: '04' },
    { name: 'May', val: '05' },
    { name: 'June', val: '06' },
    { name: 'July', val: '07' },
    { name: 'August', val: '08' },
    { name: 'September', val: '09' },
    { name: 'October', val: '10' },
    { name: 'November', val: '11' },
    { name: 'December', val: '12' },
  ];

  const handleMonthSelect = (monthVal: string) => {
    onChange(`${currentYear}-${monthVal}`);
    setIsOpen(false);
  };

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-sm transition-all duration-200 hover:border-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${
          isOpen ? 'ring-2 ring-emerald-500/40 border-emerald-500 shadow-lg' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 truncate">
          <CalendarIcon className="w-4 h-4 text-emerald-500 flex-shrink-0" />
          <span className="font-medium truncate font-mono">
            {value ? value : placeholder}
          </span>
        </div>
        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono">
          📅 Month
        </span>
      </button>

      {/* Popup Month Picker Modal */}
      {isOpen && (
        <div className="absolute z-50 left-0 mt-2 w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl shadow-slate-950/30 p-4 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200">
          {/* Header Year Switcher */}
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="font-bold text-xs text-slate-800 dark:text-slate-100 font-mono">
              Year: {currentYear}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentYear(currentYear - 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentYear(currentYear + 1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Months Grid */}
          <div className="grid grid-cols-3 gap-2">
            {months.map((m) => {
              const monthKey = `${currentYear}-${m.val}`;
              const isSelected = value === monthKey;
              return (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => handleMonthSelect(m.val)}
                  className={`py-2 px-1 text-center text-xs rounded-xl font-medium transition-all duration-150 ${
                    isSelected
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/30 scale-105'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m.name.slice(0, 3)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const m = String(now.getMonth() + 1).padStart(2, '0');
                onChange(`${now.getFullYear()}-${m}`);
                setIsOpen(false);
              }}
              className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
