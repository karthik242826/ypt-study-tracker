import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useStudy } from '../context/StudyContext';

export default function Toast() {
  const { toast } = useStudy();
  if (!toast) return null;

  const toneStyles =
    toast.tone === 'success'
      ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
      : toast.tone === 'error'
      ? 'bg-red-950/95 border-red-500/40 text-red-100'
      : 'bg-[#171a27]/95 border-white/15 text-slate-100';

  const Icon =
    toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] pointer-events-none px-4 w-full max-w-sm flex justify-center">
      <div
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border shadow-2xl backdrop-blur-xl text-xs font-medium animate-modal-in ${toneStyles}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
