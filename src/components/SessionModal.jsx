import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  combineDateAndTime,
  formatCompactDuration,
  formatTimeInputValue,
  pad2,
} from '../utils/time';

function addMinutesToTimeStr(timeStr, minsToAdd) {
  const [h, m] = timeStr.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, (h || 0) * 60 + (m || 0) + minsToAdd);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

export default function SessionModal({ dateKey, session, prefillTime, onClose }) {
  const { subjects, addManualSession, updateSession, deleteSession } = useStudy();
  const isEditing = Boolean(session);

  const defaultStart = isEditing
    ? formatTimeInputValue(session.startTime)
    : prefillTime || '09:00';
  const defaultEnd = isEditing
    ? formatTimeInputValue(session.endTime)
    : addMinutesToTimeStr(defaultStart, 60);

  const [subjectId, setSubjectId] = useState(
    session?.subjectId || subjects[0]?.id || ''
  );
  const [date, setDate] = useState(dateKey);
  const [startTimeStr, setStartTimeStr] = useState(defaultStart);
  const [endTimeStr, setEndTimeStr] = useState(defaultEnd);
  const [note, setNote] = useState(session?.note || '');
  const [error, setError] = useState('');

  const startMs = combineDateAndTime(date, startTimeStr);
  const endMs = combineDateAndTime(date, endTimeStr);
  const previewDuration = endMs > startMs ? endMs - startMs : 0;

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  const handleQuickDuration = (mins) => {
    setEndTimeStr(addMinutesToTimeStr(startTimeStr, mins));
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subjectId) return;
    if (endMs <= startMs) {
      setError('End time must be later than start time.');
      return;
    }

    const ok = isEditing
      ? updateSession(session.id, { subjectId, startTime: startMs, endTime: endMs, note })
      : addManualSession({ subjectId, startTime: startMs, endTime: endMs, note });

    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121520] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-modal-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-white">
            {isEditing ? 'Edit Study Session' : 'Manual Session Logger'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Subject</label>
            <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
              {subjects.map((subj) => {
                const selected = subj.id === subjectId;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setSubjectId(subj.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-left border transition cursor-pointer ${
                      selected
                        ? 'text-white border-white/30 bg-white/10'
                        : 'text-slate-300 border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: subj.color }}
                    />
                    <span className="truncate">{subj.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-blue-500/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startTimeStr}
                onChange={(e) => {
                  setStartTimeStr(e.target.value);
                  setError('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white font-mono focus:outline-none focus:border-blue-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                End Time
              </label>
              <input
                type="time"
                required
                value={endTimeStr}
                onChange={(e) => {
                  setEndTimeStr(e.target.value);
                  setError('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white font-mono focus:outline-none focus:border-blue-500/60"
              />
            </div>
          </div>

          {/* Quick Duration Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[20, 30, 45, 60, 90, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleQuickDuration(m)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.12] text-slate-300 border border-white/[0.06] cursor-pointer"
                >
                  +{m >= 60 ? `${m / 60}h` : `${m}m`}
                </button>
              ))}
            </div>
            <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
              {previewDuration > 0 ? formatCompactDuration(previewDuration) : '—'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., IBPS SO IT SQL Joins practice"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
            {isEditing ? (
              <button
                type="button"
                onClick={() => {
                  deleteSession(session.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/[0.07] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
                style={{ backgroundColor: selectedSubject?.color || '#3b82f6' }}
              >
                {isEditing ? 'Save Changes' : 'Log Session'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
