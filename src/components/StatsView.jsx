import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Clock,
  Trophy,
  TrendingUp,
  ArrowUpRight,
  FileDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { useStudy } from '../context/StudyContext';
import MonthlyReportModal from './MonthlyReportModal';
import {
  addDays,
  clipSessionToDate,
  formatCompactDuration,
  formatMonthTitle,
  formatReadableDate,
  getLastNDates,
  getMonthDaysMatrix,
  getWeekDateKeys,
  hexToRgba,
  pad2,
  parseDateKey,
} from '../utils/time';

function getHeatmapStyle(ms, goalMs) {
  if (!ms || ms <= 0) {
    return { bg: 'rgba(255,255,255,0.035)', border: 'rgba(255,255,255,0.05)', level: 0 };
  }
  const ratio = goalMs > 0 ? ms / goalMs : ms / (8 * 3600000);
  if (ratio < 0.25) {
    return { bg: 'rgba(59, 130, 246, 0.22)', border: 'rgba(59, 130, 246, 0.35)', level: 1 };
  }
  if (ratio < 0.5) {
    return { bg: 'rgba(59, 130, 246, 0.42)', border: 'rgba(59, 130, 246, 0.55)', level: 2 };
  }
  if (ratio < 0.85) {
    return { bg: 'rgba(99, 102, 241, 0.65)', border: 'rgba(129, 140, 248, 0.75)', level: 3 };
  }
  return { bg: 'rgba(16, 185, 129, 0.82)', border: 'rgba(52, 211, 153, 0.9)', level: 4 };
}

export default function StatsView() {
  const navigate = useNavigate();
  const {
    subjects,
    sessions,
    activeTimer,
    todayKey,
    now,
    settings,
    dailyTotalsMap,
    setPlannerDate,
    getSessionsForDate,
  } = useStudy();

  const [range, setRange] = useState('weekly'); // daily | weekly | monthly
  const todayDate = parseDateKey(todayKey);
  const [viewMonth, setViewMonth] = useState({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  });
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [reportOpen, setReportOpen] = useState(false);

  const dailyGoalMs = settings.dailyGoalMinutes * 60000;

  // Compute date keys included in the selected breakdown range
  const rangeDateKeys = useMemo(() => {
    if (range === 'daily') return [selectedDay];
    if (range === 'weekly') return getWeekDateKeys(selectedDay);
    const totalDays = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    return Array.from(
      { length: totalDays },
      (_, i) => `${viewMonth.year}-${pad2(viewMonth.month + 1)}-${pad2(i + 1)}`
    );
  }, [range, selectedDay, viewMonth]);

  // Subject breakdown across selected range
  const breakdownData = useMemo(() => {
    const bySubj = {};
    for (const s of subjects) bySubj[s.id] = 0;

    for (const dk of rangeDateKeys) {
      for (const sess of sessions) {
        const clip = clipSessionToDate(sess.startTime, sess.endTime, dk);
        if (clip) {
          bySubj[sess.subjectId] = (bySubj[sess.subjectId] || 0) + clip.durationMs;
        }
      }
      if (activeTimer) {
        const liveClip = clipSessionToDate(activeTimer.activeStartTime, now, dk);
        if (liveClip) {
          bySubj[activeTimer.subjectId] =
            (bySubj[activeTimer.subjectId] || 0) + liveClip.durationMs;
        }
      }
    }

    const totalMs = Object.values(bySubj).reduce((a, b) => a + b, 0);
    const rows = subjects
      .map((s) => ({
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        color: s.color,
        ms: bySubj[s.id] || 0,
        hours: Number(((bySubj[s.id] || 0) / 3600000).toFixed(2)),
        pct: totalMs > 0 ? Math.round(((bySubj[s.id] || 0) / totalMs) * 100) : 0,
      }))
      .sort((a, b) => b.ms - a.ms);

    return { rows, totalMs, nonZeroRows: rows.filter((r) => r.ms > 0) };
  }, [subjects, sessions, activeTimer, now, rangeDateKeys]);

  // KPI metrics
  const kpis = useMemo(() => {
    // Current streak
    let streak = 0;
    let cursor = todayKey;
    if ((dailyTotalsMap[cursor] || 0) <= 0) {
      cursor = addDays(cursor, -1);
    }
    while ((dailyTotalsMap[cursor] || 0) > 0) {
      streak++;
      cursor = addDays(cursor, -1);
    }

    // Monthly totals & goal hit days
    const totalDaysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    let monthTotalMs = 0;
    let activeDays = 0;
    let goalDays = 0;
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const k = `${viewMonth.year}-${pad2(viewMonth.month + 1)}-${pad2(d)}`;
      const ms = dailyTotalsMap[k] || 0;
      if (ms > 0) {
        monthTotalMs += ms;
        activeDays++;
      }
      if (dailyGoalMs > 0 && ms >= dailyGoalMs) goalDays++;
    }

    const avgMs = activeDays > 0 ? monthTotalMs / activeDays : 0;

    return { streak, monthTotalMs, avgMs, goalDays, activeDays };
  }, [dailyTotalsMap, todayKey, viewMonth, dailyGoalMs]);

  // Calendar Heatmap matrix
  const monthCells = useMemo(
    () => getMonthDaysMatrix(viewMonth.year, viewMonth.month),
    [viewMonth]
  );

  // Selected day breakdown card
  const selectedDaySessions = useMemo(
    () => getSessionsForDate(selectedDay, true),
    [getSessionsForDate, selectedDay]
  );

  const selectedDayBySubject = useMemo(() => {
    const map = {};
    let total = 0;
    for (const s of selectedDaySessions) {
      map[s.subjectId] = (map[s.subjectId] || 0) + s.clippedDurationMs;
      total += s.clippedDurationMs;
    }
    return {
      total,
      items: subjects
        .filter((subj) => map[subj.id] > 0)
        .map((subj) => ({ ...subj, ms: map[subj.id] }))
        .sort((a, b) => b.ms - a.ms),
    };
  }, [selectedDaySessions, subjects]);

  // Last 7 days bar chart data
  const last7Data = useMemo(() => {
    return getLastNDates(todayKey, 7).map((dk) => {
      const d = parseDateKey(dk);
      const ms = dailyTotalsMap[dk] || 0;
      return {
        dateKey: dk,
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        hours: Number((ms / 3600000).toFixed(2)),
        ms,
      };
    });
  }, [todayKey, dailyTotalsMap]);

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <div className="space-y-5">
      {/* Page title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="hidden md:block text-2xl font-bold tracking-tight text-white">
            Stats &amp; Heatmap
          </h2>
          <p className="text-xs text-slate-400">
            Track consistency, daily goal streaks, and Banking &amp; IT subject balance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/25 transition cursor-pointer"
        >
          <FileDown className="w-4 h-4" />
          Monthly PDF Report
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Month Total</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <div className="font-mono text-xl font-bold text-white tabular-nums">
            {formatCompactDuration(kpis.monthTotalMs)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {kpis.activeDays} active {kpis.activeDays === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Daily Average</span>
            <TrendingUp className="w-4 h-4 text-purple-400" />
          </div>
          <div className="font-mono text-xl font-bold text-white tabular-nums">
            {formatCompactDuration(kpis.avgMs)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Goal {formatCompactDuration(dailyGoalMs)}/day
          </div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Current Streak</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">
            {kpis.streak} {kpis.streak === 1 ? 'day' : 'days'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Consecutive study days</div>
        </div>

        <div className="card-surface rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
            <span>Goal Hit Days</span>
            <Trophy className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {kpis.goalDays}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            ≥ {formatCompactDuration(dailyGoalMs)} in month
          </div>
        </div>
      </div>

      {/* Monthly Calendar Heatmap + Selected Day Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
        <section className="card-surface rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Monthly Study Heatmap</h3>
              <p className="text-[11px] text-slate-400">Tap any day to view its breakdown</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-white min-w-[116px] text-center">
                {formatMonthTitle(viewMonth.year, viewMonth.month)}
              </span>
              <button
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-semibold uppercase tracking-wider text-slate-500"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Heatmap Days */}
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="aspect-square" />;
              const ms = dailyTotalsMap[cell.dateKey] || 0;
              const style = getHeatmapStyle(ms, dailyGoalMs);
              const isSelected = cell.dateKey === selectedDay;
              const isToday = cell.dateKey === todayKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateKey)}
                  title={`${cell.dateKey}: ${formatCompactDuration(ms)}`}
                  className={`aspect-square rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer border relative ${
                    isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12141e] scale-[1.03]' : ''
                  }`}
                  style={{
                    backgroundColor: style.bg,
                    borderColor: isToday ? '#f8fafc' : style.border,
                  }}
                >
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      style.level >= 2 ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {ms > 0 && (
                    <span className="text-[9px] font-mono text-white/85 leading-none mt-0.5 tabular-nums">
                      {(ms / 3600000).toFixed(1)}h
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 flex items-center justify-end gap-2 text-[10px] text-slate-400">
            <span>Less</span>
            {[0, 0.15, 0.35, 0.65, 1].map((lvl, i) => {
              const s = getHeatmapStyle(lvl * dailyGoalMs, dailyGoalMs);
              return (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-sm border"
                  style={{ backgroundColor: s.bg, borderColor: s.border }}
                />
              );
            })}
            <span>Goal+</span>
          </div>
        </section>

        {/* Tapped Day Breakdown Card */}
        <section className="card-surface rounded-3xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                  Day Breakdown
                </p>
                <h3 className="text-base font-bold text-white mt-0.5">
                  {formatReadableDate(selectedDay, {
                    relative: true,
                    weekday: 'short',
                    month: 'short',
                    year: 'numeric',
                  })}
                </h3>
              </div>
              <button
                onClick={() => {
                  setPlannerDate(selectedDay);
                  navigate('/planner');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 cursor-pointer shrink-0"
              >
                Timeline
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="font-mono text-3xl font-bold text-white tabular-nums">
                {formatCompactDuration(selectedDayBySubject.total)}
              </span>
              <span className="text-xs text-slate-400">
                / {formatCompactDuration(dailyGoalMs)} goal
              </span>
            </div>

            {selectedDayBySubject.items.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.05] p-5 text-center text-xs text-slate-500">
                No study sessions recorded on this day.
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayBySubject.items.map((item) => {
                  const pct =
                    selectedDayBySubject.total > 0
                      ? Math.round((item.ms / selectedDayBySubject.total) * 100)
                      : 0;
                  return (
                    <div key={item.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="flex items-center gap-2 text-slate-200 font-medium truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-mono font-semibold text-white tabular-nums shrink-0 ml-2">
                          {formatCompactDuration(item.ms)}{' '}
                          <span className="text-slate-500">({pct}%)</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="mt-4 pt-3 border-t border-white/[0.06] text-[11px] text-slate-500">
            {selectedDaySessions.length} logged{' '}
            {selectedDaySessions.length === 1 ? 'session' : 'sessions'} on {selectedDay}
          </p>
        </section>
      </div>

      {/* Subject Breakdown Donut + Sorted Bars */}
      <section className="card-surface rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-sm font-semibold text-white">Subject Distribution</h3>
            <p className="text-xs text-slate-400">
              {range === 'daily'
                ? formatReadableDate(selectedDay, { relative: true, month: 'short' })
                : range === 'weekly'
                ? `Week of ${formatReadableDate(rangeDateKeys[0], { month: 'short' })}`
                : formatMonthTitle(viewMonth.year, viewMonth.month)}
            </p>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-white/[0.05] border border-white/[0.07]">
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  range === opt.id ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-center">
          {/* Donut Chart */}
          <div className="relative h-[230px] flex items-center justify-center">
            {breakdownData.nonZeroRows.length === 0 ? (
              <div className="w-[180px] h-[180px] rounded-full border-[14px] border-white/[0.06] flex flex-col items-center justify-center text-center">
                <span className="font-mono text-xl font-bold text-slate-400">0m</span>
                <span className="text-[11px] text-slate-500 mt-0.5">No data yet</span>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdownData.nonZeroRows}
                      dataKey="ms"
                      nameKey="name"
                      innerRadius={68}
                      outerRadius={96}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {breakdownData.nonZeroRows.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val, _name, item) => [
                        `${formatCompactDuration(val)} (${item.payload.pct}%)`,
                        item.payload.shortName,
                      ]}
                      contentStyle={{
                        backgroundColor: '#121520',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#fff',
                      }}
                      itemStyle={{ color: '#f8fafc' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400">
                    Total
                  </span>
                  <span className="font-mono text-xl font-bold text-white tabular-nums">
                    {formatCompactDuration(breakdownData.totalMs)}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Horizontal Bar Breakdown List */}
          <div className="space-y-3">
            {breakdownData.rows.map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="flex items-center gap-2 text-slate-200 font-medium truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: row.color,
                        boxShadow: row.ms > 0 ? `0 0 8px ${hexToRgba(row.color, 0.7)}` : 'none',
                      }}
                    />
                    <span className="truncate">{row.name}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-200 shrink-0">
                    {formatCompactDuration(row.ms)}{' '}
                    <span className="text-slate-500">({row.pct}%)</span>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${row.pct}%`,
                      backgroundColor: row.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Last 7 Days Trend Bar Chart */}
      <section className="card-surface rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Last 7 Days Focus Trend</h3>
            <p className="text-xs text-slate-400">
              Daily hours studied vs {formatCompactDuration(dailyGoalMs)} goal
            </p>
          </div>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={last7Data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                unit="h"
              />
              <RechartsTooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                formatter={(_val, _name, item) => [
                  formatCompactDuration(item.payload.ms),
                  item.payload.dateKey,
                ]}
                contentStyle={{
                  backgroundColor: '#121520',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#fff',
                }}
                labelStyle={{ color: '#94a3b8' }}
              />
              {dailyGoalMs > 0 && (
                <ReferenceLine
                  y={Number((dailyGoalMs / 3600000).toFixed(2))}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
              )}
              <Bar dataKey="hours" radius={[8, 8, 2, 2]} maxBarSize={42}>
                {last7Data.map((entry) => (
                  <Cell
                    key={entry.dateKey}
                    fill={
                      entry.ms >= dailyGoalMs && dailyGoalMs > 0
                        ? '#10b981'
                        : entry.dateKey === todayKey
                        ? '#8b5cf6'
                        : '#3b82f6'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {reportOpen && (
        <MonthlyReportModal
          initialYear={viewMonth.year}
          initialMonth={viewMonth.month}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}
