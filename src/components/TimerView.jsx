import React, { useState } from 'react';
import {
  Play,
  Pause,
  Plus,
  Pencil,
  Maximize2,
  Target,
  Clock,
  Sparkles,
  CheckCircle2,
  Database,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  formatCompactDuration,
  formatHMS,
  formatReadableDate,
  hexToRgba,
} from '../utils/time';
import SubjectModal from './SubjectModal';

export default function TimerView({ onOpenBackup }) {
  const {
    subjects,
    activeTimer,
    activeSubject,
    activeElapsedMs,
    todayBreakdown,
    todayKey,
    settings,
    startTimer,
    stopTimer,
    setFocusOpen,
    exams,
  } = useStudy();

  const [subjectModal, setSubjectModal] = useState({ open: false, subject: null });

  const dailyGoalMs = settings.dailyGoalMinutes * 60000;
  const progressPct =
    dailyGoalMs > 0 ? Math.min(100, (todayBreakdown.totalMs / dailyGoalMs) * 100) : 0;
  const remainingMs = Math.max(0, dailyGoalMs - todayBreakdown.totalMs);
  const goalReached = dailyGoalMs > 0 && todayBreakdown.totalMs >= dailyGoalMs;

  const activeColor = activeSubject?.color || '#3b82f6';

  // Nearest pinned upcoming exam pill for motivation
  const nearestExam = React.useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return exams
      .filter((e) => e.pinned)
      .map((e) => {
        const [y, m, d] = e.date.split('-').map(Number);
        const target = new Date(y, m - 1, d);
        const diff = Math.round((target.getTime() - todayStart.getTime()) / 86400000);
        return { ...e, diff };
      })
      .filter((e) => e.diff >= 0)
      .sort((a, b) => a.diff - b.diff)[0];
  }, [exams]);

  return (
    <div className="space-y-5">
      {/* Desktop Top Row */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">
            {formatReadableDate(todayKey, { weekday: 'long', month: 'long', year: 'numeric' })}
          </p>
          <h2 className="hidden md:block text-2xl font-bold tracking-tight text-white mt-0.5">
            Focus Timer
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {nearestExam && (
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border"
              style={{
                backgroundColor: hexToRgba(nearestExam.color, 0.1),
                borderColor: hexToRgba(nearestExam.color, 0.28),
                color: '#f8fafc',
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: nearestExam.color }}
              />
              <span className="truncate max-w-[130px] sm:max-w-[200px]">{nearestExam.name}</span>
              <span className="font-mono tabular-nums" style={{ color: nearestExam.color }}>
                {nearestExam.diff === 0 ? 'D-DAY' : `D-${nearestExam.diff}`}
              </span>
            </div>
          )}
          <button
            onClick={onOpenBackup}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 cursor-pointer transition"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            Goal / Backup
          </button>
        </div>
      </div>

      {/* Central Hero Total Study Time Card (YPT style) */}
      <section
        onClick={() => {
          if (activeTimer) setFocusOpen(true);
        }}
        className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 border transition-all duration-500 ${
          activeTimer ? 'cursor-pointer hover:border-white/20' : ''
        }`}
        style={{
          background: activeTimer
            ? `radial-gradient(ellipse at 50% 0%, ${hexToRgba(activeColor, 0.22)} 0%, rgba(16, 19, 30, 0.96) 65%)`
            : 'linear-gradient(180deg, rgba(22, 26, 40, 0.95) 0%, rgba(13, 15, 24, 0.98) 100%)',
          borderColor: activeTimer ? hexToRgba(activeColor, 0.4) : 'rgba(255,255,255,0.08)',
          boxShadow: activeTimer
            ? `0 0 48px ${hexToRgba(activeColor, 0.16)}, inset 0 1px 0 ${hexToRgba(activeColor, 0.25)}`
            : '0 20px 50px rgba(0,0,0,0.35)',
        }}
      >
        {/* Top pill indicator */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            {activeTimer && activeSubject ? (
              <span
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: hexToRgba(activeColor, 0.15),
                  borderColor: hexToRgba(activeColor, 0.35),
                  color: '#fff',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ backgroundColor: activeColor, boxShadow: `0 0 8px ${activeColor}` }}
                />
                {activeSubject.name}
                {activeTimer.mode === 'pomodoro' ? ' • Pomodoro' : ''}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/[0.05] text-slate-400 border border-white/[0.06]">
                <Clock className="w-3.5 h-3.5" />
                Total Study Time Today
              </span>
            )}
          </div>

          {activeTimer && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFocusOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Focus Mode</span>
            </button>
          )}
        </div>

        {/* Giant Central Clock */}
        <div className="text-center my-3 sm:my-4">
          <div
            className="font-mono text-5xl sm:text-7xl font-bold tracking-tight tabular-nums text-white leading-none"
            style={
              activeTimer
                ? { textShadow: `0 0 36px ${hexToRgba(activeColor, 0.45)}` }
                : undefined
            }
          >
            {formatHMS(todayBreakdown.totalMs)}
          </div>

          {activeTimer ? (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
              <span>Current session:</span>
              <span
                className="font-mono font-bold tabular-nums px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: hexToRgba(activeColor, 0.16),
                  color: '#fff',
                }}
              >
                {formatHMS(activeElapsedMs)}
              </span>
              {activeTimer.taskTitle && (
                <span className="text-slate-400 truncate max-w-[260px]">
                  • {activeTimer.taskTitle}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">
              Tap Play on any subject below to start tracking
            </p>
          )}
        </div>

        {/* Daily Goal Progress Bar */}
        <div className="mt-6 pt-5 border-t border-white/[0.07]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium">
              {goalReached ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <Target className="w-4 h-4 text-slate-400" />
              )}
              Daily Goal ({formatCompactDuration(dailyGoalMs)})
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-200">
              {Math.round(progressPct)}%
              {!goalReached && (
                <span className="text-slate-400 font-sans font-normal ml-2">
                  {formatCompactDuration(remainingMs)} left
                </span>
              )}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progressPct}%`,
                background: goalReached
                  ? 'linear-gradient(90deg, #10b981, #34d399)'
                  : activeTimer
                  ? `linear-gradient(90deg, ${activeColor}, ${hexToRgba(activeColor, 0.7)})`
                  : 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
                boxShadow: `0 0 14px ${hexToRgba(
                  goalReached ? '#10b981' : activeTimer ? activeColor : '#3b82f6',
                  0.55
                )}`,
              }}
            />
          </div>
        </div>

        {/* Quick Stop button when active */}
        {activeTimer && (
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFocusOpen(true);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/10 transition cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open Focus Clock
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                stopTimer();
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition cursor-pointer flex items-center gap-1.5 shadow-lg"
              style={{
                backgroundColor: activeColor,
                boxShadow: `0 6px 20px ${hexToRgba(activeColor, 0.4)}`,
              }}
            >
              <Pause className="w-3.5 h-3.5" />
              Pause &amp; Save
            </button>
          </div>
        )}
      </section>

      {/* Subjects List Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-sm font-semibold text-white tracking-tight">Subjects</h3>
          <p className="text-xs text-slate-400">
            {subjects.length} subjects • Tap play to start or switch seamlessly
          </p>
        </div>
        <button
          onClick={() => setSubjectModal({ open: true, subject: null })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.11] text-slate-100 border border-white/[0.08] transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Subject
        </button>
      </div>

      {/* Subject Rows */}
      <div className="grid grid-cols-1 gap-2.5">
        {subjects.map((subj) => {
          const isRunning = activeTimer?.subjectId === subj.id;
          const subjTodayMs = todayBreakdown.bySubject[subj.id] || 0;
          const targetMs = (subj.targetMinutesPerDay || 60) * 60000;
          const subjPct = targetMs > 0 ? Math.min(100, (subjTodayMs / targetMs) * 100) : 0;

          return (
            <div
              key={subj.id}
              onClick={() => {
                if (isRunning) setFocusOpen(true);
              }}
              className={`group relative overflow-hidden flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border transition-all duration-300 ${
                isRunning ? 'cursor-pointer' : 'hover:border-white/[0.14]'
              }`}
              style={{
                background: isRunning
                  ? `linear-gradient(90deg, ${hexToRgba(subj.color, 0.16)} 0%, rgba(19, 22, 34, 0.96) 65%)`
                  : 'rgba(18, 20, 30, 0.88)',
                borderColor: isRunning ? hexToRgba(subj.color, 0.5) : 'rgba(255,255,255,0.06)',
                boxShadow: isRunning ? `0 0 28px ${hexToRgba(subj.color, 0.18)}` : 'none',
              }}
            >
              {/* Left side: play button + color dot + subject info */}
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    startTimer(subj.id);
                  }}
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer border"
                  style={{
                    backgroundColor: isRunning ? subj.color : hexToRgba(subj.color, 0.15),
                    borderColor: isRunning ? subj.color : hexToRgba(subj.color, 0.35),
                    color: isRunning ? '#fff' : subj.color,
                    boxShadow: isRunning ? `0 0 18px ${hexToRgba(subj.color, 0.55)}` : 'none',
                  }}
                  aria-label={isRunning ? `Pause ${subj.name}` : `Start ${subj.name}`}
                >
                  {isRunning ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isRunning ? 'animate-pulse' : ''
                      }`}
                      style={{
                        backgroundColor: subj.color,
                        boxShadow: isRunning ? `0 0 10px ${subj.color}` : 'none',
                      }}
                    />
                    <span className="text-sm sm:text-[15px] font-semibold text-white truncate">
                      {subj.name}
                    </span>
                  </div>

                  {/* Subtle daily subject target bar */}
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="w-24 sm:w-36 h-1 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${subjPct}%`,
                          backgroundColor: subj.color,
                        }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      Goal {formatCompactDuration(targetMs)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right side: today's duration + edit */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div
                    className={`font-mono text-sm sm:text-base font-bold tabular-nums ${
                      isRunning ? 'text-white' : subjTodayMs > 0 ? 'text-slate-100' : 'text-slate-500'
                    }`}
                  >
                    {formatHMS(subjTodayMs)}
                  </div>
                  {isRunning && (
                    <div
                      className="text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: subj.color }}
                    >
                      Studying • Tap
                    </div>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSubjectModal({ open: true, subject: subj });
                  }}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-white/[0.07] transition cursor-pointer"
                  aria-label={`Edit ${subj.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Subject Add/Edit Modal */}
      {subjectModal.open && (
        <SubjectModal
          subject={subjectModal.subject}
          onClose={() => setSubjectModal({ open: false, subject: null })}
        />
      )}
    </div>
  );
}
