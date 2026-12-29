import React, { useEffect, useState } from 'react';
import { X, Pause, Timer, Hourglass, CheckCircle2, StickyNote } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { formatHMS, hexToRgba } from '../utils/time';

const POMODORO_PRESETS = [25, 45, 50, 60, 90];

export default function FocusModeOverlay() {
  const {
    focusOpen,
    setFocusOpen,
    activeTimer,
    activeSubject,
    activeElapsedMs,
    todayBreakdown,
    stopTimer,
    updateActiveTimerMeta,
  } = useStudy();

  const [showNote, setShowNote] = useState(false);

  // Close with Escape
  useEffect(() => {
    if (!focusOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setFocusOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusOpen, setFocusOpen]);

  if (!focusOpen || !activeTimer || !activeSubject) return null;

  const color = activeSubject.color;
  const isPomodoro = activeTimer.mode === 'pomodoro';
  const targetMs = activeTimer.pomodoroDurationMs || 50 * 60000;
  const remainingMs = Math.max(0, targetMs - activeElapsedMs);
  const overtimeMs = isPomodoro ? Math.max(0, activeElapsedMs - targetMs) : 0;
  const isComplete = isPomodoro && activeElapsedMs >= targetMs;

  const progress = isPomodoro ? Math.min(1, activeElapsedMs / targetMs) : 0;
  const radius = 126;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const subjectTotalToday = todayBreakdown.bySubject[activeSubject.id] || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-5 py-6 sm:py-8 overflow-y-auto"
      style={{
        backgroundColor: '#07070c',
      }}
    >
      {/* Ambient glowing backdrop */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[120px] animate-pulse-glow"
          style={{ backgroundColor: hexToRgba(color, 0.2) }}
        />
      </div>

      {/* Top Bar */}
      <div className="relative z-10 w-full max-w-xl flex items-center justify-between gap-3">
        <button
          onClick={() => setFocusOpen(false)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white text-xs font-medium border border-white/[0.08] transition cursor-pointer"
        >
          <X className="w-4 h-4" />
          Minimize
        </button>

        {/* Mode Switcher: Stopwatch / Pomodoro */}
        <div className="flex items-center p-1 rounded-xl bg-white/[0.06] border border-white/[0.08]">
          <button
            onClick={() => updateActiveTimerMeta({ mode: 'stopwatch' })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              !isPomodoro ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            Stopwatch
          </button>
          <button
            onClick={() => updateActiveTimerMeta({ mode: 'pomodoro' })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              isPomodoro ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5" />
            Pomodoro
          </button>
        </div>
      </div>

      {/* Center Clock Section */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center my-6">
        {/* Subject Badge */}
        <div
          className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border mb-3"
          style={{
            backgroundColor: hexToRgba(color, 0.14),
            borderColor: hexToRgba(color, 0.4),
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-full animate-pulse"
            style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
          />
          <span className="text-sm font-semibold text-white">{activeSubject.name}</span>
        </div>

        {activeTimer.taskTitle && (
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mb-5 px-4 truncate">
            Task: <span className="text-slate-200">{activeTimer.taskTitle}</span>
          </p>
        )}

        {/* Clock Ring */}
        <div className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] mt-2">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 280 280"
          >
            <circle
              cx="140"
              cy="140"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.07)"
              strokeWidth="8"
            />
            <circle
              cx="140"
              cy="140"
              r={radius}
              fill="none"
              stroke={isComplete ? '#10b981' : color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={isPomodoro ? dashOffset : circumference * 0.25}
              style={{
                transition: 'stroke-dashoffset 0.35s linear',
                filter: `drop-shadow(0 0 10px ${hexToRgba(isComplete ? '#10b981' : color, 0.65)})`,
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
            <span className="text-[11px] uppercase tracking-[0.22em] text-slate-400 font-semibold mb-2">
              {isPomodoro
                ? isComplete
                  ? 'Target Complete'
                  : 'Time Remaining'
                : 'Elapsed Time'}
            </span>
            <div className="font-mono text-4xl sm:text-5xl font-bold tabular-nums tracking-tight text-white">
              {isPomodoro
                ? isComplete
                  ? `+${formatHMS(overtimeMs)}`
                  : formatHMS(remainingMs)
                : formatHMS(activeElapsedMs)}
            </div>

            {isPomodoro && (
              <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-400 font-mono tabular-nums">
                {isComplete && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{formatHMS(activeElapsedMs)} elapsed</span>
              </div>
            )}

            <div className="mt-4 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.07] text-[11px] text-slate-300 font-mono tabular-nums">
              Today: {formatHMS(subjectTotalToday)}
            </div>
          </div>
        </div>

        {/* Pomodoro preset pills */}
        {isPomodoro && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
            {POMODORO_PRESETS.map((mins) => {
              const selected = Math.round(targetMs / 60000) === mins;
              return (
                <button
                  key={mins}
                  onClick={() => updateActiveTimerMeta({ pomodoroDurationMs: mins * 60000 })}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition cursor-pointer border ${
                    selected
                      ? 'text-white'
                      : 'bg-white/[0.04] border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                  style={
                    selected
                      ? {
                          backgroundColor: hexToRgba(color, 0.22),
                          borderColor: hexToRgba(color, 0.55),
                        }
                      : undefined
                  }
                >
                  {mins}m
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 w-full max-w-sm flex flex-col items-center gap-3">
        {showNote && (
          <input
            type="text"
            value={activeTimer.note || ''}
            onChange={(e) => updateActiveTimerMeta({ note: e.target.value })}
            placeholder="Session note (e.g., 2024 Mains DI set)..."
            className="w-full px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-white/30"
          />
        )}

        <div className="flex items-center gap-3 w-full">
          <button
            onClick={() => setShowNote((v) => !v)}
            className="p-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-slate-300 hover:text-white transition cursor-pointer"
            title="Add session note"
          >
            <StickyNote className="w-5 h-5" />
          </button>

          <button
            onClick={() => stopTimer()}
            className="flex-1 flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-2xl text-sm font-bold text-white transition active:scale-[0.98] cursor-pointer shadow-xl"
            style={{
              backgroundColor: color,
              boxShadow: `0 10px 30px ${hexToRgba(color, 0.45)}`,
            }}
          >
            <Pause className="w-5 h-5 fill-current" />
            Pause &amp; Save Session
          </button>
        </div>

        <p className="text-[11px] text-slate-500 text-center">
          Timestamp-synced timer — stays accurate even when your screen locks.
        </p>
      </div>
    </div>
  );
}
