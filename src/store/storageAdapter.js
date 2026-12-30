import {
  DEFAULT_SETTINGS,
  INITIAL_SUBJECTS,
  SCHEMA_VERSION,
  createInitialState,
} from './defaults';

/**
 * Storage key for offline-first localStorage persistence.
 * Active timer is also mirrored separately for ultra-fast synchronous recovery
 * on tab/phone wakeups.
 */
export const STORAGE_KEY = 'ypt_banking_it_state_v2';
export const ACTIVE_TIMER_KEY = 'ypt_banking_it_active_timer_v2';

/**
 * Normalizes and sanitizes any loaded or imported snapshot so the app
 * never crashes on partial backups or older schema versions.
 */
export function normalizeState(raw) {
  const fallback = createInitialState();
  if (!raw || typeof raw !== 'object') return fallback;

  const subjects =
    Array.isArray(raw.subjects) && raw.subjects.length > 0
      ? raw.subjects
          .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
          .map((s, idx) => ({
            id: s.id,
            name: s.name.trim(),
            shortName: (s.shortName || s.name).trim().slice(0, 14),
            color: /^#[0-9a-fA-F]{6}$/.test(s.color || '') ? s.color : '#3b82f6',
            targetMinutesPerDay:
              Number.isFinite(Number(s.targetMinutesPerDay)) && Number(s.targetMinutesPerDay) >= 0
                ? Number(s.targetMinutesPerDay)
                : 60,
            sortOrder: Number.isFinite(Number(s.sortOrder)) ? Number(s.sortOrder) : idx,
            createdAt: s.createdAt || new Date().toISOString(),
          }))
      : INITIAL_SUBJECTS;

  const subjectIds = new Set(subjects.map((s) => s.id));

  const study_sessions = Array.isArray(raw.study_sessions)
    ? raw.study_sessions
        .filter(
          (sess) =>
            sess &&
            typeof sess.id === 'string' &&
            typeof sess.subjectId === 'string' &&
            Number.isFinite(Number(sess.startTime)) &&
            Number.isFinite(Number(sess.endTime)) &&
            Number(sess.endTime) > Number(sess.startTime)
        )
        .map((sess) => {
          const startTime = Number(sess.startTime);
          const endTime = Number(sess.endTime);
          return {
            id: sess.id,
            subjectId: sess.subjectId,
            startTime,
            endTime,
            durationMs: endTime - startTime,
            dateKey: typeof sess.dateKey === 'string' ? sess.dateKey : '',
            mode: ['stopwatch', 'pomodoro', 'manual'].includes(sess.mode) ? sess.mode : 'stopwatch',
            taskId: sess.taskId || null,
            taskTitle: sess.taskTitle || null,
            note: typeof sess.note === 'string' ? sess.note : '',
            createdAt: sess.createdAt || new Date(endTime).toISOString(),
          };
        })
        .sort((a, b) => a.startTime - b.startTime)
    : [];

  let active_timer = null;
  if (
    raw.active_timer &&
    typeof raw.active_timer === 'object' &&
    subjectIds.has(raw.active_timer.subjectId) &&
    Number.isFinite(Number(raw.active_timer.activeStartTime))
  ) {
    active_timer = {
      subjectId: raw.active_timer.subjectId,
      activeStartTime: Number(raw.active_timer.activeStartTime),
      mode: raw.active_timer.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch',
      pomodoroDurationMs: Number.isFinite(Number(raw.active_timer.pomodoroDurationMs))
        ? Math.max(60000, Number(raw.active_timer.pomodoroDurationMs))
        : DEFAULT_SETTINGS.pomodoroMinutes * 60000,
      taskId: raw.active_timer.taskId || null,
      taskTitle: raw.active_timer.taskTitle || null,
      note: typeof raw.active_timer.note === 'string' ? raw.active_timer.note : '',
      chimePlayed: Boolean(raw.active_timer.chimePlayed),
    };
  }

  const exams = Array.isArray(raw.exams)
    ? raw.exams
        .filter((e) => e && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.date === 'string')
        .map((e) => ({
          id: e.id,
          name: e.name.trim(),
          subtitle: typeof e.subtitle === 'string' ? e.subtitle.trim() : '',
          date: e.date,
          color: /^#[0-9a-fA-F]{6}$/.test(e.color || '') ? e.color : '#3b82f6',
          pinned: e.pinned !== false,
        }))
    : fallback.exams;

  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string')
        .map((t) => ({
          id: t.id,
          subjectId: subjectIds.has(t.subjectId) ? t.subjectId : subjects[0].id,
          title: t.title.trim(),
          priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
          completed: Boolean(t.completed),
          createdAt: t.createdAt || new Date().toISOString(),
          updatedAt: t.updatedAt || t.createdAt || new Date().toISOString(),
          completedAt: t.completedAt || null,
        }))
    : [];

  const mocks = Array.isArray(raw.mocks)
    ? raw.mocks
        .filter((m) => m && typeof m.id === 'string' && typeof m.title === 'string')
        .map((m) => ({
          id: m.id,
          title: m.title.trim(),
          examCategory: typeof m.examCategory === 'string' ? m.examCategory : 'IBPS SO IT Officer',
          date: typeof m.date === 'string' ? m.date : '',
          platform: typeof m.platform === 'string' ? m.platform.trim() : '',
          score: Number.isFinite(Number(m.score)) ? Number(m.score) : 0,
          maxScore: Number.isFinite(Number(m.maxScore)) && Number(m.maxScore) > 0 ? Number(m.maxScore) : 100,
          percentile:
            m.percentile !== null && m.percentile !== '' && Number.isFinite(Number(m.percentile))
              ? Number(m.percentile)
              : null,
          accuracy:
            m.accuracy !== null && m.accuracy !== '' && Number.isFinite(Number(m.accuracy))
              ? Number(m.accuracy)
              : null,
          attempted: Number.isFinite(Number(m.attempted)) ? Math.max(0, Number(m.attempted)) : null,
          correct: Number.isFinite(Number(m.correct)) ? Math.max(0, Number(m.correct)) : null,
          wrong: Number.isFinite(Number(m.wrong)) ? Math.max(0, Number(m.wrong)) : null,
          timeTakenMin:
            m.timeTakenMin !== null && m.timeTakenMin !== '' && Number.isFinite(Number(m.timeTakenMin))
              ? Number(m.timeTakenMin)
              : null,
          sections: Array.isArray(m.sections)
            ? m.sections
                .filter((sec) => sec && typeof sec.subjectId === 'string')
                .map((sec) => ({
                  subjectId: sec.subjectId,
                  score: Number.isFinite(Number(sec.score)) ? Number(sec.score) : 0,
                  maxScore:
                    Number.isFinite(Number(sec.maxScore)) && Number(sec.maxScore) > 0
                      ? Number(sec.maxScore)
                      : 0,
                }))
            : [],
          summaryNote: typeof m.summaryNote === 'string' ? m.summaryNote : '',
          createdAt: m.createdAt || new Date().toISOString(),
          updatedAt: m.updatedAt || m.createdAt || new Date().toISOString(),
        }))
        .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || ''))
    : [];

  const lags = Array.isArray(raw.lags)
    ? raw.lags
        .filter((l) => l && typeof l.id === 'string' && typeof l.note === 'string')
        .map((l) => ({
          id: l.id,
          mockId: l.mockId || null,
          subjectId: subjectIds.has(l.subjectId) ? l.subjectId : subjects[0].id,
          lagType: ['concept', 'time', 'silly', 'guessing', 'reading', 'skipped'].includes(l.lagType)
            ? l.lagType
            : 'concept',
          topic: typeof l.topic === 'string' ? l.topic.trim() : '',
          note: l.note.trim(),
          marksLost:
            l.marksLost !== null && l.marksLost !== '' && Number.isFinite(Number(l.marksLost))
              ? Math.max(0, Number(l.marksLost))
              : 0,
          resolved: Boolean(l.resolved),
          resolvedAt: l.resolvedAt || null,
          date: typeof l.date === 'string' ? l.date : '',
          createdAt: l.createdAt || new Date().toISOString(),
          updatedAt: l.updatedAt || l.createdAt || new Date().toISOString(),
        }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    : [];

  const settings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
  };

  return {
    version: SCHEMA_VERSION,
    subjects,
    study_sessions,
    active_timer,
    activeTimerUpdatedAt: Number.isFinite(Number(raw.activeTimerUpdatedAt))
      ? Number(raw.activeTimerUpdatedAt)
      : 0,
    exams,
    tasks,
    mocks,
    lags,
    settings,
    settingsUpdatedAt: Number.isFinite(Number(raw.settingsUpdatedAt))
      ? Number(raw.settingsUpdatedAt)
      : 0,
    tombstones:
      raw.tombstones && typeof raw.tombstones === 'object' && !Array.isArray(raw.tombstones)
        ? raw.tombstones
        : {},
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/**
 * StorageAdapter interface.
 * Swap `localStorageAdapter` for a `supabaseAdapter` implementing
 * load(), save(state), saveActiveTimer(timer), and clear() to sync to Supabase.
 *
 * Suggested Supabase tables mirror keys 1:1:
 *   - subjects (id, user_id, name, short_name, color, target_minutes_per_day, sort_order)
 *   - study_sessions (id, user_id, subject_id, start_time, end_time, duration_ms, date_key, mode, note)
 *   - active_timers (user_id pk, subject_id, active_start_time, mode, pomodoro_duration_ms, task_id)
 *   - exams (id, user_id, name, subtitle, date, color, pinned)
 *   - tasks (id, user_id, subject_id, title, priority, completed, completed_at)
 *   - user_settings (user_id pk, daily_goal_minutes, day_start_hour, day_end_hour, pomodoro_minutes)
 */
export const localStorageAdapter = {
  name: 'localStorage',

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const activeRaw = localStorage.getItem(ACTIVE_TIMER_KEY);
      const parsed = raw ? JSON.parse(raw) : createInitialState();
      if (activeRaw) {
        try {
          parsed.active_timer = JSON.parse(activeRaw);
        } catch {
          // keep parsed.active_timer as-is
        }
      }
      return normalizeState(parsed);
    } catch {
      return createInitialState();
    }
  },

  save(state) {
    try {
      const payload = {
        ...state,
        version: SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      this.saveActiveTimer(state.active_timer);
    } catch (err) {
      console.error('Failed to persist study state to localStorage:', err);
    }
  },

  saveActiveTimer(activeTimer) {
    try {
      if (activeTimer) {
        localStorage.setItem(ACTIVE_TIMER_KEY, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(ACTIVE_TIMER_KEY);
      }
    } catch {
      // ignore quota error
    }
  },

  clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ACTIVE_TIMER_KEY);
    } catch {
      // ignore
    }
  },
};

export function buildExportPayload(state) {
  return {
    app: 'YPT Banking & IT Study Tracker',
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      subjects: state.subjects,
      study_sessions: state.study_sessions,
      active_timer: state.active_timer,
      exams: state.exams,
      tasks: state.tasks,
      mocks: state.mocks || [],
      lags: state.lags || [],
      settings: state.settings,
    },
  };
}

export function parseImportedJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  const candidate = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const hasKnownKey =
    Array.isArray(candidate.subjects) ||
    Array.isArray(candidate.study_sessions) ||
    Array.isArray(candidate.exams) ||
    Array.isArray(candidate.tasks) ||
    Array.isArray(candidate.mocks) ||
    Array.isArray(candidate.lags);
  if (!hasKnownKey) {
    throw new Error('No study tracker data found in this JSON file.');
  }
  return normalizeState(candidate);
}

export function mergeStates(current, incoming) {
  const mergeById = (existingArr, nextArr) => {
    const map = new Map();
    for (const item of existingArr) map.set(item.id, item);
    for (const item of nextArr) map.set(item.id, item);
    return Array.from(map.values());
  };

  return normalizeState({
    ...current,
    subjects: mergeById(current.subjects, incoming.subjects).sort(
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
    ),
    study_sessions: mergeById(current.study_sessions, incoming.study_sessions).sort(
      (a, b) => a.startTime - b.startTime
    ),
    exams: mergeById(current.exams, incoming.exams),
    tasks: mergeById(current.tasks, incoming.tasks),
    mocks: mergeById(current.mocks || [], incoming.mocks || []),
    lags: mergeById(current.lags || [], incoming.lags || []),
    settings: { ...current.settings, ...incoming.settings },
    active_timer: current.active_timer || incoming.active_timer,
    updatedAt: new Date().toISOString(),
  });
}
