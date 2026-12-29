import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Pencil,
  Trash2,
  Calendar,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  addDays,
  formatClockLabel,
  formatCompactDuration,
  formatHMS,
  formatHourLabel,
  formatReadableDate,
  hexToRgba,
  pad2,
  startOfDayMs,
} from '../utils/time';
import SessionModal from './SessionModal';

export default function PlannerView() {
  const {
    plannerDate,
    setPlannerDate,
    todayKey,
    subjectMap,
    subjects,
    getSessionsForDate,
    settings,
    updateSettings,
    deleteSession,
    now,
  } = useStudy();

  const [showFull24, setShowFull24] = useState(settings.dayStartHour === 0);
  const [modalState, setModalState] = useState({
    open: false,
    session: null,
    prefillTime: null,
  });
  const [selectedSession, setSelectedSession] = useState(null);

  const startHour = showFull24 ? 0 : 5;
  const endHour = 24;
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  const daySessions = useMemo(
    () => getSessionsForDate(plannerDate, true),
    [getSessionsForDate, plannerDate]
  );

  const dayTotalMs = useMemo(
    () => daySessions.reduce((sum, s) => sum + s.clippedDurationMs, 0),
    [daySessions]
  );

  // Build subject summary for the selected date
  const subjectTotals = useMemo(() => {
    const map = {};
    for (const s of daySessions) {
      map[s.subjectId] = (map[s.subjectId] || 0) + s.clippedDurationMs;
    }
    return subjects
      .filter((subj) => map[subj.id] > 0)
      .map((subj) => ({ ...subj, totalMs: map[subj.id] }))
      .sort((a, b) => b.totalMs - a.totalMs);
  }, [daySessions, subjects]);

  const dayStartMs = startOfDayMs(plannerDate);
  const isToday = plannerDate === todayKey;

  // Compute current time indicator position if viewing today
  const currentTimeInfo = useMemo(() => {
    if (!isToday) return null;
    const d = new Date(now);
    return { hour: d.getHours(), minute: d.getMinutes() };
  }, [isToday, now]);

  // Compute overlapping segments for a specific 10-minute slot
  const getSlotSegments = (hour, slotIdx) => {
    const slotStart = dayStartMs + (hour * 60 + slotIdx * 10) * 60000;
    const slotEnd = slotStart + 10 * 60000;
    const segments = [];

    for (const sess of daySessions) {
      const ovStart = Math.max(slotStart, sess.clippedStart);
      const ovEnd = Math.min(slotEnd, sess.clippedEnd);
      if (ovEnd > ovStart) {
        const leftPct = ((ovStart - slotStart) / (10 * 60000)) * 100;
        const widthPct = ((ovEnd - ovStart) / (10 * 60000)) * 100;
        const subj = subjectMap[sess.subjectId];
        segments.push({
          key: `${sess.id}_${slotStart}`,
          leftPct,
          widthPct,
          color: subj?.color || '#3b82f6',
          subjectName: subj?.name || 'Study',
          session: sess,
          isLive: sess.isLive,
        });
      }
    }
    return segments;
  };

  const handleToggleRange = () => {
    const next = !showFull24;
    setShowFull24(next);
    updateSettings({ dayStartHour: next ? 0 : 5 });
  };

  const handleSlotClick = (hour, slotIdx, segments) => {
    if (segments.length > 0) {
      const lastSeg = segments[segments.length - 1];
      setSelectedSession(lastSeg.session);
      return;
    }
    const prefill = `${pad2(hour)}:${pad2(slotIdx * 10)}`;
    setModalState({ open: true, session: null, prefillTime: prefill });
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="hidden md:block text-2xl font-bold tracking-tight text-white">
            10-Minute Timeline Planner
          </h2>
          <p className="text-xs text-slate-400 md:mt-0.5">
            Every completed &amp; active session automatically fills its exact 10-minute blocks.
          </p>
        </div>
        <button
          onClick={() => setModalState({ open: true, session: null, prefillTime: null })}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/25 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Log Session
        </button>
      </div>

      {/* Date Switcher Bar */}
      <div className="card-surface rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedSession(null);
              setPlannerDate(addDays(plannerDate, -1));
            }}
            className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 transition cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <label className="relative flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-sm font-semibold text-white whitespace-nowrap">
              {formatReadableDate(plannerDate, { relative: true, weekday: 'short', month: 'short' })}
            </span>
            {!isToday && (
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                ({plannerDate})
              </span>
            )}
            <input
              type="date"
              value={plannerDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedSession(null);
                  setPlannerDate(e.target.value);
                }
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label="Pick date"
            />
          </label>

          <button
            onClick={() => {
              setSelectedSession(null);
              setPlannerDate(addDays(plannerDate, 1));
            }}
            className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 transition cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {!isToday && (
            <button
              onClick={() => {
                setSelectedSession(null);
                setPlannerDate(todayKey);
              }}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/25 hover:bg-blue-500/25 transition cursor-pointer"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleToggleRange}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-slate-300 cursor-pointer transition"
          >
            {showFull24 ? 'Show 5 AM–12 AM' : 'Show Full 24h'}
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.08]">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono text-xs font-bold tabular-nums text-white">
              {formatHMS(dayTotalMs)}
            </span>
          </div>
        </div>
      </div>

      {/* Subject Legend Strip for Selected Day */}
      {subjectTotals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subjectTotals.map((subj) => (
            <div
              key={subj.id}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs border"
              style={{
                backgroundColor: hexToRgba(subj.color, 0.12),
                borderColor: hexToRgba(subj.color, 0.3),
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: subj.color }}
              />
              <span className="font-medium text-slate-200">{subj.shortName}</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {formatCompactDuration(subj.totalMs)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Inspected Session Quick Bar */}
      {selectedSession && (
        <div
          className="rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-3 animate-modal-in"
          style={{
            backgroundColor: hexToRgba(subjectMap[selectedSession.subjectId]?.color || '#3b82f6', 0.12),
            borderColor: hexToRgba(subjectMap[selectedSession.subjectId]?.color || '#3b82f6', 0.4),
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: subjectMap[selectedSession.subjectId]?.color || '#3b82f6',
                }}
              />
              <span className="text-sm font-semibold text-white">
                {subjectMap[selectedSession.subjectId]?.name || 'Study Session'}
              </span>
              {selectedSession.isLive && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300">
                  Live
                </span>
              )}
            </div>
            <div className="text-xs text-slate-300 mt-1 tabular-nums">
              {formatClockLabel(selectedSession.clippedStart)} –{' '}
              {formatClockLabel(selectedSession.clippedEnd)} •{' '}
              <span className="font-mono font-semibold text-white">
                {formatCompactDuration(selectedSession.clippedDurationMs)}
              </span>
              {selectedSession.note ? ` • ${selectedSession.note}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!selectedSession.isLive && (
              <>
                <button
                  onClick={() => {
                    setModalState({ open: true, session: selectedSession, prefillTime: null });
                    setSelectedSession(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => {
                    deleteSession(selectedSession.id);
                    setSelectedSession(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </>
            )}
            <button
              onClick={() => setSelectedSession(null)}
              className="px-2.5 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* 10-Minute Timeline Grid */}
      <div className="card-surface rounded-3xl p-3 sm:p-5 overflow-hidden">
        {/* Column Header: Minute Markers */}
        <div className="grid grid-cols-[56px_1fr] sm:grid-cols-[72px_1fr] gap-2 mb-2 px-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 self-end">
            Hour
          </div>
          <div className="grid grid-cols-6 gap-1 text-center">
            {['00', '10', '20', '30', '40', '50'].map((min) => (
              <div key={min} className="text-[10px] font-mono font-semibold text-slate-500">
                :{min}
              </div>
            ))}
          </div>
        </div>

        {/* Hour Rows */}
        <div className="space-y-1">
          {hours.map((hour) => {
            const isCurrentHour = currentTimeInfo && currentTimeInfo.hour === hour;
            return (
              <div
                key={hour}
                className="grid grid-cols-[56px_1fr] sm:grid-cols-[72px_1fr] gap-2 items-center"
              >
                {/* Hour Label */}
                <div
                  className={`text-[11px] sm:text-xs font-mono tabular-nums text-right pr-1.5 ${
                    isCurrentHour ? 'text-blue-400 font-bold' : 'text-slate-400'
                  }`}
                >
                  {formatHourLabel(hour)}
                </div>

                {/* Six 10-minute blocks */}
                <div className="grid grid-cols-6 gap-1">
                  {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                    const segments = getSlotSegments(hour, slotIdx);
                    const hasFill = segments.length > 0;
                    const isNowSlot =
                      isCurrentHour && Math.floor(currentTimeInfo.minute / 10) === slotIdx;

                    const tooltip = hasFill
                      ? segments
                          .map(
                            (seg) =>
                              `${seg.subjectName} (${formatClockLabel(
                                seg.session.clippedStart
                              )}–${formatClockLabel(seg.session.clippedEnd)})`
                          )
                          .join(' | ')
                      : `Log session at ${formatHourLabel(hour).split(' ')[0]}:${pad2(
                          slotIdx * 10
                        )}`;

                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        title={tooltip}
                        onClick={() => handleSlotClick(hour, slotIdx, segments)}
                        className={`relative h-7 sm:h-8 rounded-md overflow-hidden transition-all cursor-pointer border ${
                          hasFill
                            ? 'border-transparent hover:brightness-115'
                            : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.04]'
                        } ${isNowSlot ? 'ring-1 ring-blue-400/80' : ''}`}
                      >
                        {segments.map((seg) => (
                          <span
                            key={seg.key}
                            className={`absolute top-0 bottom-0 ${
                              seg.isLive ? 'animate-pulse' : ''
                            }`}
                            style={{
                              left: `${seg.leftPct}%`,
                              width: `${Math.max(seg.widthPct, 12)}%`,
                              backgroundColor: seg.color,
                              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22)`,
                            }}
                          />
                        ))}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-[11px] text-slate-500 text-center">
          Tip: Tap any empty 10-minute slot to log a missed session, or tap a coloured block to edit/delete it.
        </p>
      </div>

      {/* Session List for Selected Day */}
      <div className="card-surface rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">
            Sessions on {formatReadableDate(plannerDate, { relative: true, month: 'short' })}
          </h3>
          <span className="text-xs text-slate-400 tabular-nums">
            {daySessions.length} {daySessions.length === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        {daySessions.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-slate-400 mb-3">No sessions recorded for this day yet.</p>
            <button
              onClick={() => setModalState({ open: true, session: null, prefillTime: '09:00' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.08] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Manual Session
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {daySessions.map((sess) => {
              const subj = subjectMap[sess.subjectId];
              return (
                <div
                  key={sess.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: subj?.color || '#3b82f6',
                        boxShadow: sess.isLive
                          ? `0 0 10px ${subj?.color || '#3b82f6'}`
                          : 'none',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-white truncate">
                          {subj?.name || 'Subject'}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400">
                          {sess.isLive ? 'Live' : sess.mode}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate tabular-nums">
                        {formatClockLabel(sess.clippedStart)} – {formatClockLabel(sess.clippedEnd)}
                        {sess.note ? ` • ${sess.note}` : sess.taskTitle ? ` • ${sess.taskTitle}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-100 tabular-nums">
                      {formatCompactDuration(sess.clippedDurationMs)}
                    </span>
                    {!sess.isLive && (
                      <>
                        <button
                          onClick={() =>
                            setModalState({ open: true, session: sess, prefillTime: null })
                          }
                          className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                          title="Edit session"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteSession(sess.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                          title="Delete session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Session Logger / Editor Modal */}
      {modalState.open && (
        <SessionModal
          dateKey={plannerDate}
          session={modalState.session}
          prefillTime={modalState.prefillTime}
          onClose={() => setModalState({ open: false, session: null, prefillTime: null })}
        />
      )}
    </div>
  );
}
