import React, { useMemo, useState } from 'react';
import {
  X,
  Download,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Trophy,
  TrendingUp,
  Calendar,
  Loader2,
  Award,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import {
  buildMonthlyReportData,
  downloadMonthlyReportPdf,
} from '../utils/monthlyReport';
import { formatCompactDuration, hexToRgba } from '../utils/time';

export default function MonthlyReportModal({ initialYear, initialMonth, onClose }) {
  const { subjects, sessions, mocks, lags, activeTimer, now, settings, showToast } = useStudy();
  const [view, setView] = useState({ year: initialYear, month: initialMonth });
  const [pdfMode, setPdfMode] = useState('finalized'); // 'finalized' | 'full'
  const [downloading, setDownloading] = useState(false);

  const report = useMemo(
    () =>
      buildMonthlyReportData({
        year: view.year,
        monthIndex: view.month,
        subjects,
        sessions,
        mocks,
        lags,
        activeTimer,
        now,
        dailyGoalMinutes: settings.dailyGoalMinutes,
      }),
    [view, subjects, sessions, mocks, lags, activeTimer, now, settings.dailyGoalMinutes]
  );

  const shiftMonth = (delta) => {
    setView((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadMonthlyReportPdf(report, { mode: pdfMode });
      showToast(
        `Downloaded ${pdfMode === 'finalized' ? 'finalized' : 'full'} ${report.monthTitle} PDF`,
        'success'
      );
    } catch (err) {
      console.error('PDF export failed:', err);
      showToast(err?.message || 'Could not generate PDF report', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const displayLogRows = pdfMode === 'finalized' ? report.activeDailyRows : report.dailyRows;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#10131e] border border-white/[0.1] shadow-2xl animate-modal-in overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08] bg-[#0d1019]">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white truncate">
              Monthly Study Report
            </h3>
            <p className="text-[11px] text-slate-400">
              Preview full monthly work stats &amp; download as PDF
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg hover:bg-white/[0.1] text-slate-300 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-white min-w-[112px] text-center">
                {report.monthTitle}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg hover:bg-white/[0.1] text-slate-300 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              aria-label="Close report"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Preview Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.07] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Total Studied</span>
                <Clock className="w-3.5 h-3.5 text-blue-400" />
              </div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {formatCompactDuration(report.totalMs)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                {report.totalSessions} {report.totalSessions === 1 ? 'session' : 'sessions'}
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.07] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Active Days</span>
                <Calendar className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {report.activeDays} / {report.totalDaysInMonth}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Longest streak: {report.longestStreak}d
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.07] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Daily Avg</span>
                <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {formatCompactDuration(report.avgPerActiveDayMs)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Per active day
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.035] border border-white/[0.07] p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Goal Hit</span>
                <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {report.goalHitDays} days
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                {report.goalHitRate}% of active days
              </div>
            </div>
          </div>

          {/* Best day highlight */}
          {report.bestDay && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-amber-500/[0.08] border border-amber-500/25 text-xs">
              <span className="flex items-center gap-2 text-amber-200 font-medium">
                <Award className="w-4 h-4 text-amber-400 shrink-0" />
                Best Study Day: <strong className="text-white">{report.bestDay.dateKey}</strong> ({report.bestDay.weekday})
              </span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {formatCompactDuration(report.bestDay.ms)}
              </span>
            </div>
          )}

          {/* Subject Breakdown */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Subject-wise Breakdown
            </h4>
            <div className="space-y-2.5">
              {report.subjectRows.map((row) => (
                <div key={row.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 text-slate-200 font-medium truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate">{row.name}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {row.sessionCount} sess
                      </span>
                    </span>
                    <span className="font-mono text-white font-semibold tabular-nums shrink-0">
                      {formatCompactDuration(row.ms)}{' '}
                      <span className="text-slate-500 font-normal">({row.pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${row.pct}%`,
                        backgroundColor: row.color,
                        boxShadow: row.ms > 0 ? `0 0 8px ${hexToRgba(row.color, 0.5)}` : 'none',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Trend Mini Bars */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Daily Trend ({report.totalDaysInMonth} days)
              </h4>
              <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                <Flame className="w-3 h-3" />
                Goal {formatCompactDuration(report.dailyGoalMs)}/d
              </span>
            </div>

            <div className="relative h-28 flex items-end gap-[3px] pt-3 pb-5">
              {report.dailyGoalMs > 0 && (
                <div
                  className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-emerald-400/50"
                  style={{
                    bottom: `${20 + Math.min(1, report.dailyGoalMs / report.maxDailyMs) * 80}px`,
                  }}
                />
              )}
              {report.dailyRows.map((d) => {
                const heightPx =
                  d.ms > 0 ? Math.max(4, Math.round((d.ms / report.maxDailyMs) * 80)) : 2;
                const color =
                  d.goalStatus === 'Goal Hit'
                    ? '#10b981'
                    : d.ms > 0
                    ? '#3b82f6'
                    : 'rgba(255,255,255,0.08)';
                return (
                  <div
                    key={d.dateKey}
                    className="flex-1 flex flex-col items-center justify-end h-full relative group"
                    title={`${d.dateKey}: ${formatCompactDuration(d.ms)}`}
                  >
                    <div
                      className="w-full rounded-t-[3px] transition-all"
                      style={{ height: `${heightPx}px`, backgroundColor: color }}
                    />
                    {(d.day === 1 || d.day % 5 === 0 || d.day === report.totalDaysInMonth) && (
                      <span className="absolute bottom-0 text-[9px] font-mono text-slate-500">
                        {d.day}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Summary Table */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.06] text-xs font-semibold uppercase tracking-wider text-slate-400">
              Weekly Summary
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/[0.06]">
                    <th className="text-left px-4 py-2 font-semibold">Range</th>
                    <th className="text-right px-3 py-2 font-semibold">Time</th>
                    <th className="text-center px-3 py-2 font-semibold">Active</th>
                    <th className="text-center px-4 py-2 font-semibold">Goal Hits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {report.weeklyRows.map((w) => (
                    <tr key={w.label} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2 text-slate-200 font-medium">{w.label}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-white tabular-nums">
                        {formatCompactDuration(w.ms)}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-400 tabular-nums">
                        {w.activeDays}/{w.days}
                      </td>
                      <td className="px-4 py-2 text-center text-emerald-400 font-semibold tabular-nums">
                        {w.goalHits}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Finalized Mocks & Lags Summary */}
          {(report.mocksSummary.count > 0 || report.lagsSummary.total > 0) && (
            <div className="rounded-2xl bg-gradient-to-br from-pink-500/[0.06] to-amber-500/[0.04] border border-pink-500/20 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-pink-300">
                  Finalized Mocks &amp; Lags Summary
                </h4>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                  {report.mocksSummary.count} mock{report.mocksSummary.count !== 1 ? 's' : ''} •{' '}
                  {report.lagsSummary.openCount} open / {report.lagsSummary.resolvedCount} fixed lags
                  {report.lagsSummary.totalMarksLost > 0
                    ? ` • -${report.lagsSummary.totalMarksLost}m`
                    : ''}
                </span>
              </div>

              {report.mocksSummary.count > 0 && (
                <div className="overflow-x-auto rounded-xl border border-white/[0.06] bg-black/20">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="text-[9px] uppercase tracking-wider text-slate-500 border-b border-white/[0.06]">
                        <th className="text-left px-3 py-1.5 font-semibold">Date</th>
                        <th className="text-left px-2 py-1.5 font-semibold">Mock Test</th>
                        <th className="text-right px-2 py-1.5 font-semibold">Score</th>
                        <th className="text-right px-2 py-1.5 font-semibold">%</th>
                        <th className="text-right px-3 py-1.5 font-semibold">%ile</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {report.mocksSummary.rows.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-1.5 font-mono text-slate-400 whitespace-nowrap">
                            {m.date.slice(5)}
                          </td>
                          <td className="px-2 py-1.5 text-slate-100 font-medium max-w-[180px] truncate">
                            {m.title}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-bold text-white whitespace-nowrap tabular-nums">
                            {m.scoreLabel}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-pink-300 tabular-nums">
                            {m.pct}%
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-emerald-300 tabular-nums">
                            {m.percentile !== null && m.percentile !== undefined ? m.percentile : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {report.lagsSummary.topLagTypes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {report.lagsSummary.topLagTypes.map((lt) => (
                    <span
                      key={lt.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border"
                      style={{
                        backgroundColor: hexToRgba(lt.color, 0.14),
                        borderColor: hexToRgba(lt.color, 0.35),
                        color: lt.color,
                      }}
                    >
                      {lt.label}: {lt.count}
                      {lt.marksLost > 0 ? ` (-${lt.marksLost.toFixed(1)}m)` : ''}
                    </span>
                  ))}
                </div>
              )}

              {report.lagsSummary.notes.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {report.lagsSummary.notes.slice(0, 6).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-2 text-[11px] bg-white/[0.03] rounded-lg px-2.5 py-1.5"
                    >
                      <span className="text-slate-200 leading-snug">
                        <strong style={{ color: n.subjectColor }}>{n.subject}</strong>
                        {n.topic ? ` • ${n.topic}` : ''}: {n.note}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-semibold ${
                          n.resolved ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {n.resolved ? 'Fixed' : n.marksLost > 0 ? `-${n.marksLost}m` : 'Open'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Complete Daily Log */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {pdfMode === 'finalized'
                  ? `Active Days Log (${displayLogRows.length} days)`
                  : `Full Month Log (${displayLogRows.length} days)`}
              </span>
              <div className="flex items-center p-0.5 rounded-lg bg-white/[0.05] border border-white/[0.07] text-[10px]">
                <button
                  type="button"
                  onClick={() => setPdfMode('finalized')}
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                    pdfMode === 'finalized' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Finalized
                </button>
                <button
                  type="button"
                  onClick={() => setPdfMode('full')}
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                    pdfMode === 'full' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Full Month
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#141826] z-10">
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-white/[0.06]">
                    <th className="text-left px-3 py-2 font-semibold">Date</th>
                    <th className="text-right px-2 py-2 font-semibold">Total</th>
                    <th className="text-left px-3 py-2 font-semibold">Subjects</th>
                    <th className="text-center px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {displayLogRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-500">
                        No active study days recorded for this month yet.
                      </td>
                    </tr>
                  ) : (
                    displayLogRows.map((d) => (
                    <tr key={d.dateKey} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-1.5 font-mono text-slate-300 whitespace-nowrap">
                        {d.dateKey.slice(5)}{' '}
                        <span className="text-slate-500 font-sans">{d.weekday}</span>
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono font-semibold text-white whitespace-nowrap tabular-nums">
                        {d.ms > 0 ? formatCompactDuration(d.ms) : '—'}
                      </td>
                      <td className="px-3 py-1.5 text-slate-400 max-w-[240px] truncate">
                        {d.subjectsSummary || '—'}
                      </td>
                      <td className="px-3 py-1.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            d.goalStatus === 'Goal Hit'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : d.goalStatus === 'Partial'
                              ? 'bg-blue-500/15 text-blue-300'
                              : 'text-slate-500'
                          }`}
                        >
                          {d.goalStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sticky Footer Download Action */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-white/[0.08] bg-[#0d1019] safe-bottom">
          <div className="text-[11px] text-slate-400 hidden sm:block">
            Exports{' '}
            <code className="text-slate-300">
              ypt-monthly-report-{report.monthKey}-{pdfMode}.pdf
            </code>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/[0.08] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {downloading ? 'Generating PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
