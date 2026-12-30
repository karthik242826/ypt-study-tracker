import React, { useMemo, useState } from 'react';
import { X, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { EXAM_CATEGORIES } from '../store/defaults';
import { getDateKey } from '../utils/time';

export default function MockTestModal({ mock, onClose, onSaved }) {
  const { subjects, addMock, updateMock, deleteMock } = useStudy();
  const isEditing = Boolean(mock);

  // Exclude the meta "Mock Tests & Analysis" subject from section-wise inputs
  const sectionSubjects = useMemo(
    () => subjects.filter((s) => s.id !== 'subj_mocks'),
    [subjects]
  );

  const [title, setTitle] = useState(mock?.title || '');
  const [examCategory, setExamCategory] = useState(mock?.examCategory || 'IBPS SO IT Officer');
  const [platform, setPlatform] = useState(mock?.platform || '');
  const [date, setDate] = useState(mock?.date || getDateKey());
  const [score, setScore] = useState(mock?.score ?? '');
  const [maxScore, setMaxScore] = useState(mock?.maxScore ?? 100);
  const [percentile, setPercentile] = useState(mock?.percentile ?? '');
  const [accuracy, setAccuracy] = useState(mock?.accuracy ?? '');
  const [attempted, setAttempted] = useState(mock?.attempted ?? '');
  const [correct, setCorrect] = useState(mock?.correct ?? '');
  const [wrong, setWrong] = useState(mock?.wrong ?? '');
  const [timeTakenMin, setTimeTakenMin] = useState(mock?.timeTakenMin ?? '');
  const [summaryNote, setSummaryNote] = useState(mock?.summaryNote || '');
  const [showSections, setShowSections] = useState(
    Boolean(mock?.sections && mock.sections.length > 0)
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [sectionInputs, setSectionInputs] = useState(() => {
    const map = {};
    for (const s of sectionSubjects) {
      const existing = mock?.sections?.find((sec) => sec.subjectId === s.id);
      map[s.id] = {
        score: existing ? existing.score : '',
        maxScore: existing ? existing.maxScore : '',
      };
    }
    return map;
  });

  const pct =
    Number(maxScore) > 0 && score !== ''
      ? ((Number(score) / Number(maxScore)) * 100).toFixed(1)
      : null;

  const handleSectionChange = (subjId, field, value) => {
    setSectionInputs((prev) => ({
      ...prev,
      [subjId]: { ...prev[subjId], [field]: value },
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const sections = Object.entries(sectionInputs)
      .filter(([, val]) => Number(val.maxScore) > 0)
      .map(([subjectId, val]) => ({
        subjectId,
        score: Number(val.score) || 0,
        maxScore: Number(val.maxScore),
      }));

    // Auto-calculate accuracy if not entered manually
    let finalAccuracy = accuracy;
    if (finalAccuracy === '' && Number(attempted) > 0 && correct !== '') {
      finalAccuracy = Number(((Number(correct) / Number(attempted)) * 100).toFixed(1));
    }

    const payload = {
      title: title.trim(),
      examCategory,
      platform: platform.trim(),
      date,
      score: Number(score) || 0,
      maxScore: Math.max(1, Number(maxScore) || 100),
      percentile: percentile === '' ? null : Number(percentile),
      accuracy: finalAccuracy === '' ? null : Number(finalAccuracy),
      attempted: attempted === '' ? null : Number(attempted),
      correct: correct === '' ? null : Number(correct),
      wrong: wrong === '' ? null : Number(wrong),
      timeTakenMin: timeTakenMin === '' ? null : Number(timeTakenMin),
      sections,
      summaryNote,
    };

    if (isEditing) {
      updateMock(mock.id, payload);
      onSaved?.(mock.id);
    } else {
      const id = addMock(payload);
      onSaved?.(id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#121520] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-modal-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-white">
              {isEditing ? 'Edit Mock Test' : 'Log Mock Test'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Record score, percentile, section breakdown &amp; analysis note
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
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Mock Test Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., IBPS SO IT Prelims Mock #4"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-pink-500/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Exam Category
              </label>
              <select
                value={examCategory}
                onChange={(e) => setExamCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#181c2b] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-pink-500/60"
              >
                {EXAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-pink-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Score *</label>
              <input
                type="number"
                step="0.25"
                required
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder="64.25"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-pink-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Out of *</label>
              <input
                type="number"
                step="1"
                min="1"
                required
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                placeholder="100"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-pink-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Score %</label>
              <div className="h-[38px] px-3 rounded-xl bg-pink-500/10 border border-pink-500/25 flex items-center justify-center font-mono text-sm font-bold text-pink-300 tabular-nums">
                {pct !== null ? `${pct}%` : '—'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Percentile %
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={percentile}
                onChange={(e) => setPercentile(e.target.value)}
                placeholder="89.5"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs font-mono text-white tabular-nums focus:outline-none focus:border-pink-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Accuracy %
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={accuracy}
                onChange={(e) => setAccuracy(e.target.value)}
                placeholder="Auto"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs font-mono text-white tabular-nums focus:outline-none focus:border-pink-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Time (min)
              </label>
              <input
                type="number"
                min="0"
                value={timeTakenMin}
                onChange={(e) => setTimeTakenMin(e.target.value)}
                placeholder="60"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs font-mono text-white tabular-nums focus:outline-none focus:border-pink-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Attempted</label>
              <input
                type="number"
                min="0"
                value={attempted}
                onChange={(e) => setAttempted(e.target.value)}
                placeholder="72"
                className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.09] text-xs font-mono text-white tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Correct</label>
              <input
                type="number"
                min="0"
                value={correct}
                onChange={(e) => setCorrect(e.target.value)}
                placeholder="66"
                className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.09] text-xs font-mono text-emerald-300 tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Wrong</label>
              <input
                type="number"
                min="0"
                value={wrong}
                onChange={(e) => setWrong(e.target.value)}
                placeholder="6"
                className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.09] text-xs font-mono text-red-300 tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Platform</label>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Oliveboard"
                className="w-full px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.09] text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Section-wise scores accordion */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSections((v) => !v)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.04] cursor-pointer"
            >
              <span>Section-wise Scores (optional)</span>
              {showSections ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {showSections && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-white/[0.06]">
                {sectionSubjects.map((s) => (
                  <div
                    key={s.id}
                    className="grid grid-cols-[1fr_72px_72px] gap-2 items-center"
                  >
                    <span className="flex items-center gap-2 text-xs text-slate-300 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.shortName}</span>
                    </span>
                    <input
                      type="number"
                      step="0.25"
                      placeholder="Score"
                      value={sectionInputs[s.id]?.score ?? ''}
                      onChange={(e) => handleSectionChange(s.id, 'score', e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.09] text-xs font-mono text-white tabular-nums focus:outline-none"
                    />
                    <input
                      type="number"
                      step="1"
                      placeholder="Max"
                      value={sectionInputs[s.id]?.maxScore ?? ''}
                      onChange={(e) => handleSectionChange(s.id, 'maxScore', e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.09] text-xs font-mono text-slate-300 tabular-nums focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Key Takeaway / Analysis Note
            </label>
            <textarea
              rows={2}
              value={summaryNote}
              onChange={(e) => setSummaryNote(e.target.value)}
              placeholder="Overall feel, speed bottlenecks, what to revise before next mock..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-pink-500/60 resize-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
            {isEditing ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    deleteMock(mock.id);
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer"
                >
                  Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )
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
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-pink-600 hover:bg-pink-500 shadow-lg shadow-pink-600/25 cursor-pointer"
              >
                {isEditing ? 'Save Mock' : 'Log Mock Test'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
