import React, { useMemo, useState } from 'react';
import {
  Plus,
  Play,
  Pause,
  Pin,
  Pencil,
  Trash2,
  Check,
  X,
  Calendar,
  Flag,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { SUBJECT_COLORS } from '../store/defaults';
import { daysUntil, formatReadableDate, getDateKey, hexToRgba } from '../utils/time';

function ExamModal({ exam, onClose }) {
  const { addExam, updateExam, deleteExam } = useStudy();
  const isEditing = Boolean(exam);

  const [name, setName] = useState(exam?.name || '');
  const [subtitle, setSubtitle] = useState(exam?.subtitle || '');
  const [date, setDate] = useState(exam?.date || getDateKey());
  const [color, setColor] = useState(exam?.color || '#ef4444');
  const [pinned, setPinned] = useState(exam?.pinned !== false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !date) return;
    if (isEditing) {
      updateExam(exam.id, { name: name.trim(), subtitle: subtitle.trim(), date, color, pinned });
    } else {
      addExam({ name: name.trim(), subtitle: subtitle.trim(), date, color, pinned });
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
            {isEditing ? 'Edit Exam D-Day' : 'Add Exam D-Day'}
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
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Exam Name</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., IBPS SO IT Officer"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Stage / Subtitle
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Mains Exam"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Exam Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-blue-500/60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">Accent Colour</label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.slice(0, 8).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  className={`w-7 h-7 rounded-lg transition cursor-pointer ${
                    color === c.hex ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121520]' : 'opacity-80'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-white/20 bg-white/10 accent-blue-500"
            />
            Pin to top (shows nearest exam badge on Timer tab)
          </label>

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
            {isEditing ? (
              <button
                type="button"
                onClick={() => {
                  deleteExam(exam.id);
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
                className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
                style={{ backgroundColor: color }}
              >
                {isEditing ? 'Save' : 'Add Exam'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

const PRIORITY_META = {
  high: { label: 'High', cls: 'text-red-400 bg-red-500/10 border-red-500/20' },
  medium: { label: 'Med', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  low: { label: 'Low', cls: 'text-slate-400 bg-white/[0.05] border-white/[0.08]' },
};

export default function ExamsTasksView() {
  const {
    exams,
    tasks,
    subjects,
    subjectMap,
    activeTimer,
    startTimer,
    stopTimer,
    addTask,
    toggleTask,
    deleteTask,
    updateExam,
    setFocusOpen,
    settings,
  } = useStudy();

  const [examModal, setExamModal] = useState({ open: false, exam: null });
  const [filterSubject, setFilterSubject] = useState('all');
  const [hideCompleted, setHideCompleted] = useState(false);

  // Add Task inline state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubject, setNewTaskSubject] = useState(subjects[0]?.id || '');
  const [newTaskPriority, setNewTaskPriority] = useState('medium');

  const resolvedTaskSubject = subjectMap[newTaskSubject]
    ? newTaskSubject
    : subjects[0]?.id || '';

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return a.date.localeCompare(b.date);
    });
  }, [exams]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterSubject !== 'all' && t.subjectId !== filterSubject) return false;
      if (hideCompleted && t.completed) return false;
      return true;
    });
  }, [tasks, filterSubject, hideCompleted]);

  // Group tasks by subject order
  const groupedTasks = useMemo(() => {
    const groups = [];
    for (const subj of subjects) {
      if (filterSubject !== 'all' && filterSubject !== subj.id) continue;
      const list = filteredTasks.filter((t) => t.subjectId === subj.id);
      if (list.length > 0) {
        groups.push({
          subject: subj,
          tasks: list.sort((a, b) => Number(a.completed) - Number(b.completed)),
        });
      }
    }
    return groups;
  }, [subjects, filteredTasks, filterSubject]);

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !resolvedTaskSubject) return;
    addTask({
      subjectId: resolvedTaskSubject,
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
    });
    setNewTaskTitle('');
  };

  const handlePlayTask = (task) => {
    const isThisTaskRunning =
      activeTimer && activeTimer.subjectId === task.subjectId && activeTimer.taskId === task.id;
    if (isThisTaskRunning) {
      stopTimer();
      return;
    }
    startTimer(task.subjectId, {
      forceStart: true,
      taskId: task.id,
      taskTitle: task.title,
      openFocus: settings.autoOpenFocusOnTaskPlay,
    });
  };

  const openTasksCount = tasks.filter((t) => !t.completed).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="hidden md:block text-2xl font-bold tracking-tight text-white">
            Exams (D-Day) &amp; Tasks
          </h2>
          <p className="text-xs text-slate-400">
            Keep exam deadlines visible and jump straight into any subject&apos;s timer from your to-do list.
          </p>
        </div>
      </div>

      {/* D-Day Countdown Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold text-white">Pinned Exam Countdowns</h3>
          <button
            onClick={() => setExamModal({ open: true, exam: null })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-slate-100 cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Exam
          </button>
        </div>

        {sortedExams.length === 0 ? (
          <div className="card-surface rounded-2xl p-6 text-center text-sm text-slate-400">
            No exam targets added yet. Add IBPS SO IT Officer, SBI PO, or any upcoming exam.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedExams.map((exam) => {
              const diff = daysUntil(exam.date);
              const dLabel =
                diff === 0 ? 'D-DAY' : diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
              const isUrgent = diff >= 0 && diff <= 30;
              const isPast = diff < 0;

              return (
                <div
                  key={exam.id}
                  className="relative overflow-hidden rounded-2xl p-4 border transition-all hover:border-white/20"
                  style={{
                    background: `radial-gradient(circle at 100% 0%, ${hexToRgba(
                      exam.color,
                      0.18
                    )} 0%, rgba(16, 19, 30, 0.96) 72%)`,
                    borderColor: hexToRgba(exam.color, exam.pinned ? 0.36 : 0.14),
                  }}
                >
                  {/* Accent left stripe */}
                  <div
                    className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
                    style={{ backgroundColor: exam.color }}
                  />

                  <div className="flex items-start justify-between gap-2 pl-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-bold text-white truncate">{exam.name}</h4>
                      </div>
                      {exam.subtitle && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {exam.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => updateExam(exam.id, { pinned: !exam.pinned })}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          exam.pinned
                            ? 'text-amber-400 bg-amber-500/10'
                            : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.06]'
                        }`}
                        title={exam.pinned ? 'Unpin exam' : 'Pin exam'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setExamModal({ open: true, exam })}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                        title="Edit exam"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-2 mt-4 pl-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formatReadableDate(exam.date, { month: 'short', year: 'numeric' })}</span>
                    </div>

                    <div className="text-right">
                      <div
                        className={`font-mono text-2xl font-extrabold leading-none tabular-nums ${
                          isPast ? 'text-slate-500' : isUrgent ? 'text-white' : 'text-white'
                        }`}
                        style={!isPast ? { color: exam.color } : undefined}
                      >
                        {dLabel}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {diff === 0
                          ? 'Exam is today!'
                          : diff > 0
                          ? `${diff} ${diff === 1 ? 'day' : 'days'} left`
                          : 'Completed'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Subject-wise To-Do List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 className="text-sm font-semibold text-white">Subject-wise To-Do List</h3>
            <p className="text-xs text-slate-400">
              {openTasksCount} pending • Tap Play on a task to launch its subject timer
            </p>
          </div>
          <button
            onClick={() => setHideCompleted((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-medium bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.07] text-slate-300 cursor-pointer"
          >
            {hideCompleted ? 'Show Completed' : 'Hide Completed'}
          </button>
        </div>

        {/* Quick Add Task Bar */}
        <form onSubmit={handleAddTask} className="card-surface rounded-2xl p-3 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a study task (e.g., Solve 30 SQL joins & normalization MCQs)..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.09] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0 cursor-pointer transition shadow-lg shadow-blue-600/20"
            >
              Add
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={resolvedTaskSubject}
              onChange={(e) => setNewTaskSubject(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#181c2b] border border-white/[0.09] text-xs text-slate-200 focus:outline-none"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.07]">
              {['high', 'medium', 'low'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setNewTaskPriority(p)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition cursor-pointer ${
                    newTaskPriority === p
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Flag className="w-3 h-3" />
                  {p}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Subject Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setFilterSubject('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
              filterSubject === 'all'
                ? 'bg-white/15 text-white border-white/25'
                : 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:text-white'
            }`}
          >
            All ({tasks.length})
          </button>
          {subjects.map((s) => {
            const count = tasks.filter((t) => t.subjectId === s.id && !t.completed).length;
            const active = filterSubject === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setFilterSubject(s.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                  active ? 'text-white' : 'bg-white/[0.03] text-slate-400 border-white/[0.06] hover:text-white'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: hexToRgba(s.color, 0.2),
                        borderColor: hexToRgba(s.color, 0.5),
                      }
                    : undefined
                }
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.shortName}
                {count > 0 && <span className="text-[10px] opacity-80">({count})</span>}
              </button>
            );
          })}
        </div>

        {/* Grouped Task Lists */}
        {groupedTasks.length === 0 ? (
          <div className="card-surface rounded-2xl p-8 text-center text-sm text-slate-500">
            No tasks match your filter. Add one above to get started!
          </div>
        ) : (
          <div className="space-y-3">
            {groupedTasks.map(({ subject, tasks: subjTasks }) => (
              <div key={subject.id} className="card-surface rounded-2xl overflow-hidden">
                <div
                  className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.06]"
                  style={{
                    background: `linear-gradient(90deg, ${hexToRgba(
                      subject.color,
                      0.14
                    )} 0%, transparent 70%)`,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="text-xs font-bold text-white">{subject.name}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {subjTasks.filter((t) => !t.completed).length} left
                  </span>
                </div>

                <div className="divide-y divide-white/[0.05]">
                  {subjTasks.map((task) => {
                    const isRunning =
                      activeTimer &&
                      activeTimer.subjectId === task.subjectId &&
                      activeTimer.taskId === task.id;
                    const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;

                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.025] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            onClick={() => toggleTask(task.id)}
                            className="shrink-0 cursor-pointer transition hover:scale-110"
                            aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                          >
                            {task.completed ? (
                              <CheckCircle2
                                className="w-5 h-5"
                                style={{ color: subject.color }}
                              />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-500 hover:text-slate-300" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm leading-snug ${
                                task.completed
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${pMeta.cls}`}
                              >
                                {pMeta.label}
                              </span>
                              {isRunning && (
                                <button
                                  onClick={() => setFocusOpen(true)}
                                  className="text-[10px] font-semibold cursor-pointer hover:underline"
                                  style={{ color: subject.color }}
                                >
                                  Active • Open Focus
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!task.completed && (
                            <button
                              onClick={() => handlePlayTask(task)}
                              className="w-9 h-9 rounded-xl flex items-center justify-center transition active:scale-95 cursor-pointer border"
                              style={{
                                backgroundColor: isRunning
                                  ? subject.color
                                  : hexToRgba(subject.color, 0.14),
                                borderColor: isRunning
                                  ? subject.color
                                  : hexToRgba(subject.color, 0.35),
                                color: isRunning ? '#fff' : subject.color,
                                boxShadow: isRunning
                                  ? `0 0 14px ${hexToRgba(subject.color, 0.55)}`
                                  : 'none',
                              }}
                              title={
                                isRunning
                                  ? 'Pause task timer'
                                  : `Start timer for ${subject.name}`
                              }
                            >
                              {isRunning ? (
                                <Pause className="w-4 h-4 fill-current" />
                              ) : (
                                <Play className="w-4 h-4 fill-current ml-0.5" />
                              )}
                            </button>
                          )}

                          <button
                            onClick={() => deleteTask(task.id)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            title="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {examModal.open && (
        <ExamModal
          exam={examModal.exam}
          onClose={() => setExamModal({ open: false, exam: null })}
        />
      )}
    </div>
  );
}
