import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  Copy,
  Check,
  Link2,
  Smartphone,
  Share2,
  Unlink,
  CloudOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { buildPairUrl, isValidSyncCode, normalizeSyncCode } from '../store/deviceSync';

export default function DeviceSyncModal({ onClose }) {
  const {
    syncCode,
    syncStatus,
    lastSyncedAt,
    syncError,
    enableNewSync,
    connectSyncCode,
    disconnectSync,
    syncNow,
    showToast,
  } = useStudy();

  const [inputCode, setInputCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  const pairUrl = syncCode ? buildPairUrl(syncCode) : '';

  const handleCopy = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      showToast(field === 'link' ? 'Pair link copied!' : 'Sync code copied!', 'success');
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      showToast('Could not copy automatically — select and copy manually', 'error');
    }
  };

  const handleShare = async () => {
    if (!pairUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'YPT Study Tracker Sync Link',
          text: 'Open this link on your other device to sync your study tracker automatically.',
          url: pairUrl,
        });
        return;
      } catch {
        // user canceled share sheet
      }
    }
    handleCopy(pairUrl, 'link');
  };

  const handleEnableNew = async () => {
    setFormError('');
    setBusy(true);
    try {
      await enableNewSync();
    } catch (err) {
      setFormError(err?.message || 'Could not enable sync.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async (e) => {
    e.preventDefault();
    setFormError('');
    // Also accept a full pasted pair link!
    let candidate = inputCode.trim();
    try {
      if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
        const parsed = new URL(candidate);
        candidate = parsed.searchParams.get('sync') || candidate;
      }
    } catch {
      // treat as raw code
    }
    const normalized = normalizeSyncCode(candidate);
    if (!isValidSyncCode(normalized)) {
      setFormError('Enter a valid Sync Code (at least 12 characters) or paste the Pair Link.');
      return;
    }

    setBusy(true);
    try {
      await connectSyncCode(normalized);
      setInputCode('');
    } catch (err) {
      setFormError(err?.message || 'Could not connect with this sync code.');
    } finally {
      setBusy(false);
    }
  };

  const statusMeta = {
    synced: {
      label: 'Synced live',
      cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
      icon: CheckCircle2,
    },
    syncing: {
      label: 'Syncing...',
      cls: 'text-blue-300 bg-blue-500/15 border-blue-500/30',
      icon: RefreshCw,
    },
    offline: {
      label: 'Offline (queued)',
      cls: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
      icon: CloudOff,
    },
    error: {
      label: 'Sync error',
      cls: 'text-red-300 bg-red-500/15 border-red-500/30',
      icon: AlertCircle,
    },
  }[syncStatus] || {
    label: 'Connected',
    cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    icon: CheckCircle2,
  };

  const StatusIcon = statusMeta.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121520] border border-white/[0.1] p-5 sm:p-6 shadow-2xl animate-modal-in safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
              <Smartphone className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                Phone &amp; Laptop Sync
              </h3>
              <p className="text-[11px] text-slate-400">
                No sign-in required • Private sync code
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {syncCode ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusMeta.cls}`}
              >
                <StatusIcon
                  className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                {statusMeta.label}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {lastSyncedAt
                  ? `Updated ${new Date(lastSyncedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : 'Waiting...'}
              </span>
            </div>

            {syncError && (
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                {syncError}
              </p>
            )}

            {/* Sync Code box */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/[0.09] p-3.5 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Your Private Sync Code
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-sm sm:text-base font-bold text-white tracking-wider select-all">
                  {syncCode}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(syncCode, 'code')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer shrink-0"
                >
                  {copiedField === 'code' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedField === 'code' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Pair Link buttons */}
            <div className="rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/25 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-white">Pair your other device in 1 tap</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Send this link to your phone (or laptop) and open it once — both devices will stay synced automatically!
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(pairUrl, 'link')}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition"
                >
                  {copiedField === 'link' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  {copiedField === 'link' ? 'Copied!' : 'Copy Pair Link'}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer transition"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Link
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={syncNow}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                Sync Now
              </button>
              <button
                type="button"
                onClick={disconnectSync}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/[0.04] hover:bg-red-500/15 border border-white/[0.08] hover:border-red-500/30 text-slate-300 hover:text-red-300 text-xs font-semibold cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-400 leading-relaxed">
              Sync your timer, 10-min planner, heatmap, D-Days &amp; tasks between your phone and laptop — <strong className="text-slate-200">no account or login needed</strong>. Works offline and merges safely when back online.
            </p>

            {/* Step 1: Generate new code */}
            <button
              type="button"
              disabled={busy}
              onClick={handleEnableNew}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-blue-600/25 cursor-pointer transition"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Enable Sync on This Device (Generate Code)
            </button>

            <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-slate-500">
              <div className="flex-1 h-px bg-white/[0.07]" />
              <span>or link to another device</span>
              <div className="flex-1 h-px bg-white/[0.07]" />
            </div>

            {/* Step 2: Enter existing code */}
            <form onSubmit={handleConnect} className="space-y-2.5">
              <input
                type="text"
                value={inputCode}
                onChange={(e) => {
                  setInputCode(e.target.value);
                  setFormError('');
                }}
                placeholder="Paste Sync Code (YPT-XXXX-...) or Pair Link"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white font-mono placeholder:font-sans placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
              />
              {formError && <p className="text-xs text-red-400">{formError}</p>}
              <button
                type="submit"
                disabled={busy || !inputCode.trim()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 border border-white/[0.1] text-white text-xs font-semibold cursor-pointer transition"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Connect &amp; Sync
              </button>
            </form>

            <p className="text-[11px] text-slate-500 text-center">
              Only a SHA-256 hash of your code is stored on Supabase. Keep your code private.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
