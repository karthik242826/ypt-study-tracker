import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Clock,
  CalendarDays,
  BarChart3,
  ClipboardCheck,
  Target,
  Database,
  Smartphone,
  Cloud,
  CloudOff,
  Pause,
  Maximize2,
  Flame,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { formatHMS, hexToRgba } from '../utils/time';

const NAV_ITEMS = [
  { id: 'timer', path: '/', label: 'Timer', icon: Clock, end: true },
  { id: 'planner', path: '/planner', label: 'Planner', icon: CalendarDays },
  { id: 'stats', path: '/stats', label: 'Stats', icon: BarChart3 },
  { id: 'mocks', path: '/mocks', label: 'Mocks & Lags', shortLabel: 'Mocks', icon: ClipboardCheck },
  { id: 'exams', path: '/exams', label: 'Exams & Tasks', shortLabel: 'Exams', icon: Target },
];

export default function AppShell({ children, onOpenBackup, onOpenSync }) {
  const { pathname } = useLocation();
  const {
    activeTimer,
    activeSubject,
    activeElapsedMs,
    setFocusOpen,
    stopTimer,
    todayBreakdown,
    settings,
    dailyTotalsMap,
    todayKey,
    syncCode,
    syncStatus,
  } = useStudy();

  const currentPage =
    pathname === '/planner'
      ? 'planner'
      : pathname === '/stats'
      ? 'stats'
      : pathname === '/mocks'
      ? 'mocks'
      : pathname === '/exams'
      ? 'exams'
      : 'timer';

  const dailyGoalMs = settings.dailyGoalMinutes * 60000;
  const goalPct = dailyGoalMs > 0 ? Math.min(100, Math.round((todayBreakdown.totalMs / dailyGoalMs) * 100)) : 0;

  // Quick streak calculation for sidebar badge
  const streak = React.useMemo(() => {
    let count = 0;
    const d = new Date();
    const todayTotal = dailyTotalsMap[todayKey] || 0;
    if (todayTotal > 0) {
      count = 1;
      d.setDate(d.getDate() - 1);
    } else {
      d.setDate(d.getDate() - 1);
    }
    for (let i = 0; i < 365; i++) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      if ((dailyTotalsMap[k] || 0) > 0) {
        count++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return count;
  }, [dailyTotalsMap, todayKey]);

  const activeColor = activeSubject?.color || '#3b82f6';

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 border-r border-white/[0.07] bg-[#0d0f17]/95 sticky top-0 h-screen px-4 py-5 select-none">
        {/* Brand */}
        <div className="flex items-center gap-3 px-2 mb-7">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 via-purple-500/20 to-pink-500/20 border border-white/10 flex items-center justify-center shadow-lg">
            <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="YPT" className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight text-white truncate">
              YPT Study Tracker
            </h1>
            <p className="text-[11px] text-slate-400 truncate">Banking &amp; IT Officer Prep</p>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex flex-col gap-1.5 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-[18px] h-[18px] transition-colors ${
                        isActive ? 'text-blue-400' : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    />
                    <span>{item.label}</span>
                    {item.id === 'timer' && activeTimer && (
                      <span
                        className="ml-auto w-2 h-2 rounded-full animate-pulse"
                        style={{
                          backgroundColor: activeColor,
                          boxShadow: `0 0 10px ${activeColor}`,
                        }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Live active timer card in sidebar */}
        {activeTimer && activeSubject && (
          <div
            className="mb-3 p-3.5 rounded-2xl border transition-all cursor-pointer hover:brightness-110"
            onClick={() => setFocusOpen(true)}
            style={{
              backgroundColor: hexToRgba(activeColor, 0.1),
              borderColor: hexToRgba(activeColor, 0.35),
              boxShadow: `0 0 24px ${hexToRgba(activeColor, 0.15)}`,
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full animate-pulse shrink-0"
                  style={{ backgroundColor: activeColor }}
                />
                <span className="text-xs font-medium text-slate-200 truncate">
                  {activeSubject.shortName}
                </span>
              </div>
              <Maximize2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-lg font-bold tabular-nums text-white">
                {formatHMS(activeElapsedMs)}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  stopTimer();
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                title="Stop timer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Daily snapshot card */}
        <div className="rounded-2xl bg-[#131622] border border-white/[0.06] p-3.5 mb-3">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-slate-400 font-medium">Daily Goal</span>
            <span className="font-semibold text-slate-200 tabular-nums">{goalPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden mb-2.5">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${goalPct}%`,
                background: activeSubject
                  ? activeColor
                  : 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
                boxShadow: `0 0 12px ${hexToRgba(activeSubject ? activeColor : '#3b82f6', 0.6)}`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono tabular-nums text-slate-200">
              {formatHMS(todayBreakdown.totalMs)}
            </span>
            <span className="flex items-center gap-1 text-amber-400 font-medium">
              <Flame className="w-3.5 h-3.5" />
              {streak}d streak
            </span>
          </div>
        </div>

        {/* Device Sync button */}
        <button
          onClick={onOpenSync}
          className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 mb-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white bg-blue-500/[0.08] hover:bg-blue-500/[0.14] border border-blue-500/20 transition cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            {syncCode ? (
              syncStatus === 'offline' || syncStatus === 'error' ? (
                <CloudOff className="w-4 h-4 text-amber-400" />
              ) : (
                <Cloud className="w-4 h-4 text-emerald-400" />
              )
            ) : (
              <Smartphone className="w-4 h-4 text-blue-400" />
            )}
            <span>{syncCode ? 'Devices Synced' : 'Sync Phone & Laptop'}</span>
          </span>
          {syncCode && (
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                syncStatus === 'synced'
                  ? 'bg-emerald-400'
                  : syncStatus === 'syncing'
                  ? 'bg-blue-400 animate-pulse'
                  : syncStatus === 'offline'
                  ? 'bg-amber-400'
                  : 'bg-red-400'
              }`}
              title={`Sync status: ${syncStatus}`}
            />
          )}
        </button>

        {/* Backup & Settings button */}
        <button
          onClick={onOpenBackup}
          className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] transition cursor-pointer"
        >
          <Database className="w-4 h-4 text-emerald-400" />
          <span>Backup &amp; Settings</span>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top subtle header */}
        <header className="md:hidden sticky top-0 z-30 bg-[#0a0a0f]/85 backdrop-blur-xl border-b border-white/[0.06] safe-top">
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="YPT" className="w-7 h-7 rounded-lg" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-white leading-tight truncate">
                  {currentPage === 'timer'
                    ? 'YPT Study'
                    : currentPage === 'planner'
                    ? 'Timeline Planner'
                    : currentPage === 'stats'
                    ? 'Stats & Heatmap'
                    : currentPage === 'mocks'
                    ? 'Mocks & Lags'
                    : 'Exams & Tasks'}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight">
                  Banking &amp; IT Officer
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {streak > 0 && (
                <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-[11px] font-semibold text-amber-400 tabular-nums">
                  <Flame className="w-3 h-3" />
                  {streak}d
                </div>
              )}
              <button
                onClick={onOpenSync}
                className="relative p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-slate-300 cursor-pointer"
                aria-label="Sync Phone and Laptop"
              >
                {syncCode ? (
                  syncStatus === 'offline' || syncStatus === 'error' ? (
                    <CloudOff className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Cloud className="w-4 h-4 text-emerald-400" />
                  )
                ) : (
                  <Smartphone className="w-4 h-4 text-blue-400" />
                )}
              </button>
              <button
                onClick={onOpenBackup}
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-slate-300 cursor-pointer"
                aria-label="Backup and Settings"
              >
                <Database className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-4 md:py-7 pb-32 md:pb-10">
          {children}
        </main>
      </div>

      {/* Floating Mini Active Timer Bar on mobile / non-timer tabs */}
      {activeTimer && activeSubject && currentPage !== 'timer' && (
        <div className="fixed left-3 right-3 bottom-[76px] md:hidden z-30">
          <div
            onClick={() => setFocusOpen(true)}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border backdrop-blur-xl cursor-pointer shadow-2xl"
            style={{
              backgroundColor: 'rgba(13, 15, 23, 0.92)',
              borderColor: hexToRgba(activeColor, 0.45),
              boxShadow: `0 8px 28px ${hexToRgba(activeColor, 0.25)}`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0"
                style={{
                  backgroundColor: activeColor,
                  boxShadow: `0 0 10px ${activeColor}`,
                }}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {activeSubject.name}
                </div>
                <div className="text-[11px] font-mono font-bold tabular-nums text-slate-300">
                  {formatHMS(activeElapsedMs)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusOpen(true);
                }}
                className="p-2 rounded-xl bg-white/[0.08] text-slate-200"
                aria-label="Open Focus Mode"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  stopTimer();
                }}
                className="p-2 rounded-xl text-white"
                style={{ backgroundColor: activeColor }}
                aria-label="Pause timer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0d0f17]/92 backdrop-blur-xl border-t border-white/[0.08] safe-bottom">
        <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition cursor-pointer ${
                    isActive ? 'text-white' : 'text-slate-500'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute top-0 w-7 h-0.5 rounded-full"
                        style={{
                          backgroundColor: activeSubject ? activeColor : '#3b82f6',
                          boxShadow: `0 0 10px ${activeSubject ? activeColor : '#3b82f6'}`,
                        }}
                      />
                    )}
                    <Icon
                      className="w-5 h-5"
                      style={isActive ? { color: activeSubject ? activeColor : '#60a5fa' } : undefined}
                    />
                    <span className="text-[10px] font-medium leading-none">
                      {item.shortLabel || item.label}
                    </span>
                    {item.id === 'timer' && activeTimer && !isActive && (
                      <span
                        className="absolute top-1.5 right-[28%] w-2 h-2 rounded-full animate-pulse"
                        style={{ backgroundColor: activeColor }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
