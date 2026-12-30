import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { LAG_TYPES } from '../store/defaults';
import { getDateKey, hexToRgba } from '../utils/time';

export default function LagNoteModal({ lag, defaultMockId = '', onClose }) {
  const { subjects, mocks, addLag, updateLag, deleteLag } = useStudy();
  const isEditing = Boolean(lag);

  const [subjectId, setSubjectId] = useState(
    lag?.subjectId || subjects.find((s) => s.id !== 'subj_mocks')?.id || subjects[0]?.id || ''
  );
  const [mockId, setMockId] = useState(lag?.mockId ?? defaultMockId ?? '');
  const [lagType, setLagType] = useState(lag?.lagType || 'concept');
  const [topic, setTopic] = useState(lag?.topic || '');
  const [marksLost, setMarksLost] = useState(lag?.marksLost ?? '');
  const [date, setDate] = useState(lag?.date || getDateKey());
  const [note, setNote] = useState(lag?.note || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!note.trim() || !subjectId) return;

    const payload = {
      subjectId,
      mockId: mockId || null,
      lagType,
      topic: topic.trim(),
      marksLost: marksLost === '' ? 0 : Math.max(0, Number(marksLost) || 0),
      date,
      note: note.trim(),
    };

    if (isEditing) {
      updateLag(lag.id, payload);
    } else {
      addLag(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#121520] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-modal-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-white">
              {isEditing ? 'Edit Lag / Mistake Note' : 'Note a Lag / Mistake'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Capture why marks were lost &amp; how to fix it next time
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Subject Picker */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Subject</label>
            <div className="grid grid-cols-2 gap-1.5">
              {subjects.map((s) => {
                const selected = s.id === subjectId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjectId(s.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                      selected
                        ? 'text-white'
                        : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: hexToRgba(s.color, 0.2),
                            borderColor: hexToRgba(s.color, 0.55),
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate">{s.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lag Type Picker */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Lag Type</label>
            <div className="flex flex-wrap gap-1.5">
              {LAG_TYPES.map((lt) => {
                const selected = lt.id === lagType;
                return (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() => setLagType(lt.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${
                      selected
                        ? 'text-white'
                        : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: hexToRgba(lt.color, 0.22),
                            borderColor: hexToRgba(lt.color, 0.6),
                          }
                        : undefined
                    }
                  >
                    {lt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Topic Tag
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., B+ Trees, Floor Puzzle"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Marks Lost
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={marksLost}
                  onChange={(e) => setMarksLost(e.target.value)}
                  placeholder="2.5"
                  className="w-full px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs font-mono text-red-300 tabular-nums focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-[11px] text-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {mocks.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Link to Mock Test (optional)
              </label>
              <select
                value={mockId}
                onChange={(e) => setMockId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#181c2b] border border-white/[0.1] text-xs text-white focus:outline-none"
              >
                <option value="">Standalone lag note (not tied to a mock)</option>
                {[...mocks].reverse().map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.date})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              What went wrong &amp; Fix Action *
            </label>
            <textarea
              required
              rows={3}
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Spent 8 min stuck on caselet DI without skipping. Next time mark for review after 2.5 min."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60 resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
            {isEditing ? (
              <button
                type="button"
                onClick={() => {
                  deleteLag(lag.id);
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
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 shadow-lg shadow-amber-600/25 cursor-pointer"
              >
                {isEditing ? 'Save Lag Note' : 'Save Lag Note'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
