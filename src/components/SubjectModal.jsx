import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { SUBJECT_COLORS } from '../store/defaults';
import { useStudy } from '../context/StudyContext';

export default function SubjectModal({ subject, onClose }) {
  const { addSubject, updateSubject, deleteSubject, subjects } = useStudy();
  const isEditing = Boolean(subject);

  const [name, setName] = useState(subject?.name || '');
  const [shortName, setShortName] = useState(subject?.shortName || '');
  const [color, setColor] = useState(subject?.color || '#3b82f6');
  const [targetMinutes, setTargetMinutes] = useState(subject?.targetMinutesPerDay ?? 60);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (isEditing) {
      updateSubject(subject.id, {
        name: name.trim(),
        shortName: shortName.trim() || name.trim().slice(0, 14),
        color,
        targetMinutesPerDay: Math.max(0, Number(targetMinutes) || 0),
      });
    } else {
      addSubject({
        name: name.trim(),
        shortName: shortName.trim() || name.trim().slice(0, 14),
        color,
        targetMinutesPerDay: Math.max(0, Number(targetMinutes) || 0),
      });
    }
    onClose();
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
            {isEditing ? 'Edit Subject' : 'Add New Subject'}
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
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Subject Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Computer Networks & Security"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Short Label
              </label>
              <input
                type="text"
                maxLength={14}
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g., Networks"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Daily Target (min)
              </label>
              <input
                type="number"
                min={0}
                max={720}
                step={15}
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white tabular-nums focus:outline-none focus:border-blue-500/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">
              Colour Code
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  className={`w-8 h-8 rounded-xl transition cursor-pointer ${
                    color.toLowerCase() === c.hex.toLowerCase()
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121520] scale-105'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
              <label className="w-8 h-8 rounded-xl border border-white/20 overflow-hidden cursor-pointer flex items-center justify-center bg-white/5" title="Custom color">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-10 cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
            {isEditing && subjects.length > 1 ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    deleteSubject(subject.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-500 text-white cursor-pointer"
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
                className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
                style={{ backgroundColor: color }}
              >
                {isEditing ? 'Save Changes' : 'Add Subject'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
