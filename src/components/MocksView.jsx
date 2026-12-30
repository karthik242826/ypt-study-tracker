import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trophy,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  ClipboardCheck,
  Target,
  BarChart3,
  NotebookPen,
  Sparkles,
  FileDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { useStudy } from '../context/StudyContext';
import { LAG_TYPES } from '../store/defaults';
import { formatReadableDate, hexToRgba } from '../utils/time';
import MockTestModal from './MockTestModal';
import LagNoteModal from './LagNoteModal';
import MonthlyReportModal from './MonthlyReportModal';

const LAG_MAP = Object.fromEntries(LAG_TYPES.map((l) => [l.id, l]));

export default function MocksView() {
  const { mocks, lags, subjects, subjectMap, toggleLagResolved, deleteLag } = useStudy();

  const [section, setSection] = useState('mocks'); // 'mocks' | 'lags' | 'analytics'
  const [mockModal, setMockModal] = useState({ open: false, mock: null });
  const [lagModal, setLagModal] = useState({ open: false, lag: null, defaultMockId: '' });
  const [reportOpen, setReportOpen] = useState(false);

  // Lag filters
  const [lagStatusFilter, setLagStatusFilter] = useState('open'); // 'all' | 'open' | 'resolved'
  const [lagSubjectFilter, setLagSubjectFilter] = useState('all');
  const [lagTypeFilter, setLagTypeFilter] = useState('all');

  const mockMap = useMemo(() => Object.fromEntries(mocks.map((m) => [m.id, m])), [mocks]);

  // Core KPI stats
  const stats = useMemo(() => {
    const pcts = mocks.map((m) => (m.maxScore > 0 ? (m.score / m.maxScore) * 100 : 0));
    const avgPct = pcts.length > 0 ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
    const bestPct = pcts.length > 0 ? Math.max(...pcts) : 0;

    const percentiles = mocks.filter((m) => m.percentile !== null).map((m) => m.percentile);
    const avgPercentile =
      percentiles.length > 0 ? percentiles.reduce((a, b) => a + b, 0) / percentiles.length : null;

    const accuracies = mocks.filter((m) => m.accuracy !== null).map((m) => m.accuracy);
    const avgAccuracy =
      accuracies.length > 0 ? accuracies.reduce((a, b) => a + b, 0) / accuracies.length : null;

    const openLags = lags.filter((l) => !l.resolved);
    const openMarksLost = openLags.reduce((sum, l) => sum + (Number(l.marksLost) || 0), 0);
    const totalMarksLost = lags.reduce((sum, l) => sum + (Number(l.marksLost) || 0), 0);

    return {
      totalMocks: mocks.length,
      avgPct,
      bestPct,
      avgPercentile,
      avgAccuracy,
      openLagsCount: openLags.length,
      resolvedCount: lags.length - openLags.length,
      openMarksLost,
      totalMarksLost,
    };
  }, [mocks, lags]);

  // Score & Percentile trend series
  const trendData = useMemo(() => {
    return mocks.map((m, idx) => ({
      name: `#${idx + 1}`,
      title: m.title,
      date: m.date,
      scorePct: Number(((m.score / Math.max(1, m.maxScore)) * 100).toFixed(1)),
      percentile: m.percentile,
    }));
  }, [mocks]);

  // Lag breakdown by lag type
  const lagByType = useMemo(() => {
    const map = {};
    for (const lt of LAG_TYPES) map[lt.id] = { ...lt, count: 0, openCount: 0, marksLost: 0 };
    for (const l of lags) {
      if (!map[l.lagType]) continue;
      map[l.lagType].count++;
      if (!l.resolved) map[l.lagType].openCount++;
      map[l.lagType].marksLost += Number(l.marksLost) || 0;
    }
    return Object.values(map).sort((a, b) => b.marksLost - a.marksLost || b.count - a.count);
  }, [lags]);

  // Lag breakdown by subject
  const lagBySubject = useMemo(() => {
    const map = {};
    for (const s of subjects) {
      map[s.id] = { id: s.id, name: s.shortName, color: s.color, count: 0, openCount: 0, marksLost: 0 };
    }
    for (const l of lags) {
      if (!map[l.subjectId]) continue;
      map[l.subjectId].count++;
      if (!l.resolved) map[l.subjectId].openCount++;
      map[l.subjectId].marksLost += Number(l.marksLost) || 0;
    }
    return Object.values(map)
      .filter((item) => item.count > 0)
      .sort((a, b) => b.marksLost - a.marksLost || b.count - a.count);
  }, [lags, subjects]);

  // Section-wise average percentage across mocks
  const sectionAverages = useMemo(() => {
    const buckets = {};
    for (const m of mocks) {
      for (const sec of m.sections || []) {
        if (!sec.maxScore) continue;
        if (!buckets[sec.subjectId]) buckets[sec.subjectId] = [];
        buckets[sec.subjectId].push((sec.score / sec.maxScore) * 100);
      }
    }
    return subjects
      .filter((s) => buckets[s.id]?.length > 0)
      .map((s) => {
        const arr = buckets[s.id];
        const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
        return {
          id: s.id,
          name: s.shortName,
          color: s.color,
          avgPct: Number(avg.toFixed(1)),
          count: arr.length,
        };
      })
      .sort((a, b) => b.avgPct - a.avgPct);
  }, [mocks, subjects]);

  // Filtered lag notes
  const filteredLags = useMemo(() => {
    return lags.filter((l) => {
      if (lagStatusFilter === 'open' && l.resolved) return false;
      if (lagStatusFilter === 'resolved' && !l.resolved) return false;
      if (lagSubjectFilter !== 'all' && l.subjectId !== lagSubjectFilter) return false;
      if (lagTypeFilter !== 'all' && l.lagType !== lagTypeFilter) return false;
      return true;
    });
  }, [lags, lagStatusFilter, lagSubjectFilter, lagTypeFilter]);

  const sortedMocksNewest = useMemo(() => [...mocks].reverse(), [mocks]);

  return (
    <div className="space-y-5">
      {/* Header + Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="hidden md:block text-2xl font-bold tracking-tight text-white">
            Mocks &amp; Lag Notebook
          </h2>
          <p className="text-xs text-slate-400">
            Track mock scores, percentiles, mistake patterns &amp; weak-area fixes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-slate-100 transition cursor-pointer"
            title="Preview & download finalized monthly PDF"
          >
            <FileDown className="w-3.5 h-3.5 text-blue-400" />
            PDF
          </button>
          <button
            onClick={() => setLagModal({ open: true, lag: null, defaultMockId: '' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 transition cursor-pointer"
          >
            <NotebookPen className="w-3.5 h-3.5" />
            Note Lag
          </button>
          <button
            onClick={() => setMockModal({ open: true, mock: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-pink-600 hover:bg-pink-500 text-white shadow-lg shadow-pink-600/25 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Log Mock
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Mocks Taken</span>
            <ClipboardCheck className="w-4 h-4 text-pink-400" />
          </div>
          <div className="font-mono text-xl font-bold text-white tabular-nums">
            {stats.totalMocks}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.avgAccuracy !== null ? `Avg acc: ${stats.avgAccuracy.toFixed(1)}%` : 'Log a mock to track'}
          </div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Avg Score</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="font-mono text-xl font-bold text-white tabular-nums">
            {stats.totalMocks > 0 ? `${stats.avgPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.avgPercentile !== null
              ? `Avg %ile: ${stats.avgPercentile.toFixed(1)}`
              : 'Add percentile in mocks'}
          </div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Best Score</span>
            <Trophy className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {stats.totalMocks > 0 ? `${stats.bestPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Personal highest</div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Open Lags</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">
            {stats.openLagsCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {stats.openMarksLost > 0
              ? `${stats.openMarksLost.toFixed(2).replace(/\.00$/, '')} marks lost`
              : `${stats.resolvedCount} resolved`}
          </div>
        </div>
      </div>

      {/* View Switcher Pills */}
      <div className="flex items-center p-1 rounded-2xl bg-white/[0.04] border border-white/[0.07] w-full sm:w-fit">
        {[
          { id: 'mocks', label: `Mock Tests (${mocks.length})`, icon: ClipboardCheck },
          { id: 'lags', label: `Lag Notes (${stats.openLagsCount})`, icon: NotebookPen },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSection(tab.id)}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* --- SECTION 1: MOCK TESTS --- */}
      {section === 'mocks' && (
        <div className="space-y-3">
          {sortedMocksNewest.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-500/25 flex items-center justify-center mx-auto mb-3">
                <Target className="w-6 h-6 text-pink-400" />
              </div>
              <h3 className="text-sm font-bold text-white mb-1">No Mock Tests Logged Yet</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
                Record your IBPS SO IT, IBPS PO, SBI PO or sectional mock scores to track percentiles, section accuracy, and repeated lags.
              </p>
              <button
                onClick={() => setMockModal({ open: true, mock: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-pink-600 hover:bg-pink-500 text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Log Your First Mock
              </button>
            </div>
          ) : (
            sortedMocksNewest.map((m) => {
              const scorePct = m.maxScore > 0 ? (m.score / m.maxScore) * 100 : 0;
              const linkedLags = lags.filter((l) => l.mockId === m.id);
              const openLinked = linkedLags.filter((l) => !l.resolved).length;

              return (
                <div
                  key={m.id}
                  className="card-surface rounded-2xl p-4 sm:p-5 border hover:border-white/[0.14] transition space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-white truncate">
                          {m.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-500/15 text-pink-300 border border-pink-500/25">
                          {m.examCategory}
                        </span>
                        {m.platform && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] text-slate-300">
                            {m.platform}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {formatReadableDate(m.date, { month: 'short', year: 'numeric' })}
                        {m.timeTakenMin ? ` • ${m.timeTakenMin} min` : ''}
                        {m.attempted !== null
                          ? ` • ${m.attempted} att (${m.correct ?? 0}✓ / ${m.wrong ?? 0}✗)`
                          : ''}
                      </p>
                    </div>

                    {/* Score Pill */}
                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg sm:text-xl font-extrabold text-white tabular-nums leading-none">
                        {m.score}
                        <span className="text-xs font-medium text-slate-400">
                          /{m.maxScore}
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-2 mt-1 text-[11px] font-mono tabular-nums">
                        <span className="text-pink-300 font-semibold">{scorePct.toFixed(1)}%</span>
                        {m.percentile !== null && (
                          <span className="text-emerald-400">{m.percentile}%ile</span>
                        )}
                        {m.accuracy !== null && (
                          <span className="text-blue-300">{m.accuracy}% acc</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Section-wise Chips */}
                  {m.sections && m.sections.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.sections.map((sec) => {
                        const subj = subjectMap[sec.subjectId];
                        const color = subj?.color || '#3b82f6';
                        return (
                          <span
                            key={sec.subjectId}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border tabular-nums"
                            style={{
                              backgroundColor: hexToRgba(color, 0.1),
                              borderColor: hexToRgba(color, 0.3),
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-slate-200">{subj?.shortName || 'Sec'}</span>
                            <span className="font-mono font-bold text-white">
                              {sec.score}/{sec.maxScore}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {m.summaryNote && (
                    <p className="text-xs text-slate-300 bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-2 leading-relaxed">
                      {m.summaryNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setLagModal({ open: true, lag: null, defaultMockId: m.id })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/25 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Add Lag Note
                      </button>
                      {linkedLags.length > 0 && (
                        <button
                          onClick={() => {
                            setLagStatusFilter('all');
                            setSection('lags');
                          }}
                          className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                        >
                          {linkedLags.length} lag{linkedLags.length > 1 ? 's' : ''}
                          {openLinked > 0 ? ` (${openLinked} open)` : ' (all fixed)'}
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => setMockModal({ open: true, mock: m })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* --- SECTION 2: LAG NOTEBOOK --- */}
      {section === 'lags' && (
        <div className="space-y-3">
          {/* Filter controls */}
          <div className="card-surface rounded-2xl p-3 flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 rounded-xl bg-white/[0.05] border border-white/[0.07]">
              {[
                { id: 'open', label: 'Open' },
                { id: 'resolved', label: 'Fixed' },
                { id: 'all', label: 'All' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setLagStatusFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    lagStatusFilter === opt.id
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={lagSubjectFilter}
              onChange={(e) => setLagSubjectFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#181c2b] border border-white/[0.08] text-[11px] text-slate-200 focus:outline-none"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>

            <select
              value={lagTypeFilter}
              onChange={(e) => setLagTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#181c2b] border border-white/[0.08] text-[11px] text-slate-200 focus:outline-none"
            >
              <option value="all">All Lag Types</option>
              {LAG_TYPES.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => setLagModal({ open: true, lag: null, defaultMockId: '' })}
              className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Lag
            </button>
          </div>

          {filteredLags.length === 0 ? (
            <div className="card-surface rounded-3xl p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center mx-auto mb-3">
                <Sparkles className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-sm font-bold text-white mb-1">
                {lags.length === 0 ? 'No Lag Notes Yet' : 'No matching lags'}
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {lags.length === 0
                  ? 'Whenever you lose marks due to concept gaps, silly mistakes, or slow puzzles, log it here so you never repeat the same mistake.'
                  : 'Try switching the status, subject, or lag type filter.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLags.map((l) => {
                const subj = subjectMap[l.subjectId];
                const lt = LAG_MAP[l.lagType] || LAG_TYPES[0];
                const linkedMock = l.mockId ? mockMap[l.mockId] : null;

                return (
                  <div
                    key={l.id}
                    className={`card-surface rounded-2xl p-4 border transition ${
                      l.resolved ? 'opacity-65 border-white/[0.04]' : 'border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleLagResolved(l.id)}
                        className="mt-0.5 shrink-0 cursor-pointer hover:scale-110 transition"
                        title={l.resolved ? 'Mark open again' : 'Mark fixed / revised'}
                      >
                        {l.resolved ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-500 hover:text-emerald-400" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                            style={{
                              backgroundColor: hexToRgba(subj?.color || '#3b82f6', 0.14),
                              borderColor: hexToRgba(subj?.color || '#3b82f6', 0.35),
                              color: '#f1f5f9',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: subj?.color || '#3b82f6' }}
                            />
                            {subj?.shortName || 'Subject'}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                            style={{
                              backgroundColor: hexToRgba(lt.color, 0.14),
                              borderColor: hexToRgba(lt.color, 0.35),
                              color: lt.color,
                            }}
                          >
                            {lt.label}
                          </span>
                          {l.topic && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] text-slate-300">
                              {l.topic}
                            </span>
                          )}
                          {l.marksLost > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-500/15 text-red-300 border border-red-500/25 tabular-nums">
                              -{l.marksLost}m
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-sm leading-relaxed ${
                            l.resolved ? 'line-through text-slate-400' : 'text-slate-100'
                          }`}
                        >
                          {l.note}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{l.date}</span>
                            {linkedMock && (
                              <span className="text-pink-300/90">• {linkedMock.title}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() =>
                                setLagModal({ open: true, lag: l, defaultMockId: '' })
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                              title="Edit lag note"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteLag(l.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                              title="Delete lag note"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --- SECTION 3: ANALYTICS --- */}
      {section === 'analytics' && (
        <div className="space-y-4">
          {/* Score & Percentile Trend Chart */}
          <section className="card-surface rounded-3xl p-4 sm:p-6">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-white">Mock Score &amp; Percentile Trend</h3>
              <p className="text-xs text-slate-400">Progression across all logged mock tests</p>
            </div>
            {trendData.length === 0 ? (
              <div className="h-[200px] flex items-center justify-center text-xs text-slate-500">
                Log at least 1 mock test to see your score progression chart.
              </div>
            ) : (
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: '#121520',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#fff',
                      }}
                      labelFormatter={(_label, items) => items?.[0]?.payload?.title || ''}
                    />
                    <Line
                      type="monotone"
                      dataKey="scorePct"
                      name="Score %"
                      stroke="#ec4899"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#ec4899' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="percentile"
                      name="Percentile"
                      stroke="#10b981"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      connectNulls
                      dot={{ r: 3.5, fill: '#10b981' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Lags by Mistake Type */}
            <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Where Marks Are Lost (Lag Types)</h3>
                <p className="text-xs text-slate-400">
                  Total tracked loss:{' '}
                  <span className="font-mono text-red-300 font-semibold">
                    {stats.totalMarksLost.toFixed(2).replace(/\.00$/, '')} marks
                  </span>
                </p>
              </div>
              {lags.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Add lag notes to identify your biggest score leaks.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {lagByType
                    .filter((item) => item.count > 0)
                    .map((item) => {
                      const maxCount = Math.max(...lagByType.map((x) => x.count), 1);
                      const barPct = Math.round((item.count / maxCount) * 100);
                      return (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-200 font-medium">{item.label}</span>
                            <span className="font-mono text-slate-300 tabular-nums">
                              {item.count} lag{item.count > 1 ? 's' : ''}
                              {item.marksLost > 0 ? ` • -${item.marksLost.toFixed(1)}m` : ''}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${barPct}%`, backgroundColor: item.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            {/* Lags by Subject */}
            <section className="card-surface rounded-3xl p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Weakest Subjects by Lags</h3>
                <p className="text-xs text-slate-400">Sorted by marks lost &amp; frequency</p>
              </div>
              {lagBySubject.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No subject lag stats yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {lagBySubject.map((item) => {
                    const maxCount = Math.max(...lagBySubject.map((x) => x.count), 1);
                    const barPct = Math.round((item.count / maxCount) * 100);
                    return (
                      <div key={item.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 text-slate-200 font-medium">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.name}
                          </span>
                          <span className="font-mono text-slate-300 tabular-nums">
                            {item.openCount} open / {item.count}
                            {item.marksLost > 0 ? ` • -${item.marksLost.toFixed(1)}m` : ''}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${barPct}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Section-wise Average Comparison */}
          {sectionAverages.length > 0 && (
            <section className="card-surface rounded-3xl p-4 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Section-wise Average Score %</h3>
                <p className="text-xs text-slate-400">
                  Average performance across mocks with section scores entered
                </p>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sectionAverages} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <RechartsTooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      formatter={(val, _name, item) => [
                        `${val}% (from ${item.payload.count} mocks)`,
                        item.payload.name,
                      ]}
                      contentStyle={{
                        backgroundColor: '#121520',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="avgPct" radius={[8, 8, 2, 2]} maxBarSize={44}>
                      {sectionAverages.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
      )}

      {mockModal.open && (
        <MockTestModal
          mock={mockModal.mock}
          onClose={() => setMockModal({ open: false, mock: null })}
        />
      )}

      {lagModal.open && (
        <LagNoteModal
          lag={lagModal.lag}
          defaultMockId={lagModal.defaultMockId}
          onClose={() => setLagModal({ open: false, lag: null, defaultMockId: '' })}
        />
      )}

      {reportOpen && (
        <MonthlyReportModal
          initialYear={new Date().getFullYear()}
          initialMonth={new Date().getMonth()}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}
