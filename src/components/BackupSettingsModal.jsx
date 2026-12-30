import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
  Database,
  Smartphone,
  ChevronRight,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';

export default function BackupSettingsModal({ onClose, onOpenSync }) {
  const {
    settings,
    updateSettings,
    exportJson,
    importJson,
    resetAllData,
    sessions,
    subjects,
    tasks,
    exams,
    syncCode,
    syncStatus,
    showToast,
  } = useStudy();

  const fileRef = useRef(null);
  const [importMode, setImportMode] = useState('replace'); // replace | merge
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importJson(String(reader.result || ''), importMode);
      } catch (err) {
        showToast(err.message || 'Could not import JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#121520] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-modal-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-bold text-white">Backup &amp; Settings</h3>
            <p className="text-[11px] text-slate-400">
              Offline-first localStorage • Supabase-ready schema
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Phone <-> Laptop Sync Shortcut */}
          {onOpenSync && (
            <button
              type="button"
              onClick={onOpenSync}
              className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-blue-500/[0.12] to-purple-500/[0.08] border border-blue-500/25 hover:border-blue-400/45 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4 text-blue-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">
                    {syncCode ? 'Phone & Laptop Sync Active' : 'Sync Phone & Laptop'}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {syncCode
                      ? `${syncStatus === 'synced' ? 'Live' : syncStatus} • ${syncCode}`
                      : 'Keep mobile and laptop synced automatically — no sign-in'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          )}

          {/* Preferences */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-blue-400" />
              Study Preferences
            </h4>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-300 font-medium">Daily Study Goal</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {(settings.dailyGoalMinutes / 60).toFixed(1).replace(/\.0$/, '')} hrs (
                  {settings.dailyGoalMinutes} min)
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={840}
                step={30}
                value={settings.dailyGoalMinutes}
                onChange={(e) => updateSettings({ dailyGoalMinutes: Number(e.target.value) })}
                className="w-full accent-blue-500 cursor-pointer"
              />
              <div className="flex justify-between gap-1.5 mt-2">
                {[4, 6, 8, 10, 12].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => updateSettings({ dailyGoalMinutes: h * 60 })}
                    className={`flex-1 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      settings.dailyGoalMinutes === h * 60
                        ? 'bg-blue-500/20 border-blue-500/50 text-blue-200'
                        : 'bg-white/[0.04] border-white/[0.06] text-slate-400 hover:text-white'
                    }`}
                  >
                    {h}h
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
              <div>
                <div className="text-xs font-medium text-slate-200">Default Pomodoro Length</div>
                <div className="text-[11px] text-slate-500">Used when starting Pomodoro mode</div>
              </div>
              <div className="flex items-center gap-1">
                {[25, 45, 50, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateSettings({ pomodoroMinutes: m })}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      settings.pomodoroMinutes === m
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:bg-white/[0.06]'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
              <div className="flex items-center gap-2">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500" />
                )}
                <span className="text-xs font-medium text-slate-200">
                  Pomodoro completion chime
                </span>
              </div>
              <button
                type="button"
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`w-11 h-6 rounded-full transition p-0.5 cursor-pointer ${
                  settings.soundEnabled ? 'bg-emerald-500' : 'bg-white/15'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* JSON Export / Import */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                Data Backup (JSON)
              </h4>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {sessions.length} sessions • {subjects.length} subjects
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={exportJson}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-200 text-xs font-semibold cursor-pointer transition"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/35 text-blue-200 text-xs font-semibold cursor-pointer transition"
              >
                <Upload className="w-4 h-4" />
                Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Import mode:</span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer font-medium ${
                    importMode === 'replace' ? 'bg-white/15 text-white' : 'text-slate-400'
                  }`}
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer font-medium ${
                    importMode === 'merge' ? 'bg-white/15 text-white' : 'text-slate-400'
                  }`}
                >
                  Merge
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Stored locally ({subjects.length} subjects, {exams.length} exams, {tasks.length} tasks,{' '}
              {sessions.length} sessions) with offline-first persistence. Use Export/Import JSON anytime for backups.
            </p>
          </div>

          {/* Reset */}
          <div className="flex justify-end">
            {confirmReset ? (
              <button
                type="button"
                onClick={() => {
                  resetAllData();
                  setConfirmReset(false);
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset Everything
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white/[0.04] hover:bg-red-500/15 border border-white/[0.08] hover:border-red-500/30 text-slate-300 hover:text-red-300 text-xs font-semibold cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reset All Data
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
