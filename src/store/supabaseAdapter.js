import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, INITIAL_SUBJECTS, SCHEMA_VERSION } from './defaults';
import { normalizeState } from './storageAdapter';

// --- Row mappers (camelCase app model <-> snake_case Postgres schema) ---

function subjectToRow(userId, s) {
  return {
    user_id: userId,
    id: s.id,
    name: s.name,
    short_name: s.shortName || s.name.slice(0, 14),
    color: s.color,
    target_minutes_per_day: Math.max(0, Number(s.targetMinutesPerDay) || 0),
    sort_order: Number(s.sortOrder) || 0,
    created_at: s.createdAt || new Date().toISOString(),
  };
}

function rowToSubject(r) {
  return {
    id: r.id,
    name: r.name,
    shortName: r.short_name,
    color: r.color,
    targetMinutesPerDay: r.target_minutes_per_day,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
  };
}

function sessionToRow(userId, s) {
  return {
    user_id: userId,
    id: s.id,
    subject_id: s.subjectId,
    start_time: Math.round(Number(s.startTime)),
    end_time: Math.round(Number(s.endTime)),
    duration_ms: Math.round(Number(s.endTime) - Number(s.startTime)),
    date_key: s.dateKey,
    mode: ['stopwatch', 'pomodoro', 'manual'].includes(s.mode) ? s.mode : 'stopwatch',
    task_id: s.taskId || null,
    task_title: s.taskTitle || null,
    note: s.note || '',
    created_at: s.createdAt || new Date(s.endTime).toISOString(),
  };
}

function rowToSession(r) {
  return {
    id: r.id,
    subjectId: r.subject_id,
    startTime: Number(r.start_time),
    endTime: Number(r.end_time),
    durationMs: Number(r.duration_ms),
    dateKey: r.date_key,
    mode: r.mode,
    taskId: r.task_id || null,
    taskTitle: r.task_title || null,
    note: r.note || '',
    createdAt: r.created_at,
  };
}

function timerToRow(userId, t) {
  return {
    user_id: userId,
    subject_id: t.subjectId,
    active_start_time: Math.round(Number(t.activeStartTime)),
    mode: t.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch',
    pomodoro_duration_ms: Math.max(60000, Math.round(Number(t.pomodoroDurationMs) || 3000000)),
    task_id: t.taskId || null,
    task_title: t.taskTitle || null,
    note: t.note || '',
    chime_played: Boolean(t.chimePlayed),
  };
}

function rowToTimer(r) {
  if (!r) return null;
  return {
    subjectId: r.subject_id,
    activeStartTime: Number(r.active_start_time),
    mode: r.mode,
    pomodoroDurationMs: Number(r.pomodoro_duration_ms),
    taskId: r.task_id || null,
    taskTitle: r.task_title || null,
    note: r.note || '',
    chimePlayed: Boolean(r.chime_played),
  };
}

function examToRow(userId, e) {
  return {
    user_id: userId,
    id: e.id,
    name: e.name,
    subtitle: e.subtitle || '',
    date: e.date,
    color: e.color || '#3b82f6',
    pinned: e.pinned !== false,
  };
}

function rowToExam(r) {
  return {
    id: r.id,
    name: r.name,
    subtitle: r.subtitle || '',
    date: r.date,
    color: r.color,
    pinned: r.pinned,
  };
}

function taskToRow(userId, t) {
  return {
    user_id: userId,
    id: t.id,
    subject_id: t.subjectId,
    title: t.title,
    priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
    completed: Boolean(t.completed),
    completed_at: t.completedAt || null,
    created_at: t.createdAt || new Date().toISOString(),
  };
}

function rowToTask(r) {
  return {
    id: r.id,
    subjectId: r.subject_id,
    title: r.title,
    priority: r.priority,
    completed: r.completed,
    completedAt: r.completed_at || null,
    createdAt: r.created_at,
  };
}

function settingsToRow(userId, s) {
  return {
    user_id: userId,
    daily_goal_minutes: Math.max(0, Number(s.dailyGoalMinutes) || 480),
    day_start_hour: Math.min(23, Math.max(0, Number(s.dayStartHour) || 0)),
    day_end_hour: Math.min(24, Math.max(1, Number(s.dayEndHour) || 24)),
    pomodoro_minutes: Math.min(240, Math.max(1, Number(s.pomodoroMinutes) || 50)),
    sound_enabled: s.soundEnabled !== false,
    auto_open_focus_on_task_play: Boolean(s.autoOpenFocusOnTaskPlay),
  };
}

function rowToSettings(r) {
  if (!r) return { ...DEFAULT_SETTINGS };
  return {
    dailyGoalMinutes: r.daily_goal_minutes,
    dayStartHour: r.day_start_hour,
    dayEndHour: r.day_end_hour,
    pomodoroMinutes: r.pomodoro_minutes,
    soundEnabled: r.sound_enabled,
    autoOpenFocusOnTaskPlay: r.auto_open_focus_on_task_play,
  };
}

async function upsertInChunks(table, rows, onConflict, chunkSize = 200) {
  if (!rows.length) return;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict });
    if (error) throw error;
  }
}

async function deleteByIds(userId, table, ids) {
  if (!ids.length) return;
  const { error } = await supabase
    .from(table)
    .delete()
    .eq('user_id', userId)
    .in('id', ids);
  if (error) throw error;
}

function diffById(prevArr = [], nextArr = []) {
  const prevMap = new Map(prevArr.map((item) => [item.id, JSON.stringify(item)]));
  const nextIds = new Set(nextArr.map((item) => item.id));

  const toUpsert = nextArr.filter((item) => prevMap.get(item.id) !== JSON.stringify(item));
  const toDelete = prevArr.filter((item) => !nextIds.has(item.id)).map((item) => item.id);

  return { toUpsert, toDelete };
}

export async function fetchCloudState(userId) {
  if (!supabase || !userId) throw new Error('Supabase client not ready');

  const [subjRes, sessRes, timerRes, examRes, taskRes, settingsRes] = await Promise.all([
    supabase
      .from('subjects')
      .select('id,name,short_name,color,target_minutes_per_day,sort_order,created_at')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true }),
    supabase
      .from('study_sessions')
      .select('id,subject_id,start_time,end_time,duration_ms,date_key,mode,task_id,task_title,note,created_at')
      .eq('user_id', userId)
      .order('start_time', { ascending: true }),
    supabase
      .from('active_timers')
      .select('subject_id,active_start_time,mode,pomodoro_duration_ms,task_id,task_title,note,chime_played')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('exams')
      .select('id,name,subtitle,date,color,pinned')
      .eq('user_id', userId)
      .order('date', { ascending: true }),
    supabase
      .from('tasks')
      .select('id,subject_id,title,priority,completed,completed_at,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('user_settings')
      .select('daily_goal_minutes,day_start_hour,day_end_hour,pomodoro_minutes,sound_enabled,auto_open_focus_on_task_play')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  const firstErr =
    subjRes.error ||
    sessRes.error ||
    timerRes.error ||
    examRes.error ||
    taskRes.error ||
    settingsRes.error;
  if (firstErr) throw firstErr;

  const subjects = (subjRes.data || []).map(rowToSubject);
  const study_sessions = (sessRes.data || []).map(rowToSession);
  const exams = (examRes.data || []).map(rowToExam);
  const tasks = (taskRes.data || []).map(rowToTask);
  const active_timer = rowToTimer(timerRes.data);
  const settings = rowToSettings(settingsRes.data);

  const hasCloudData =
    subjects.length > 0 ||
    study_sessions.length > 0 ||
    exams.length > 0 ||
    tasks.length > 0 ||
    Boolean(settingsRes.data);

  const state = normalizeState({
    version: SCHEMA_VERSION,
    subjects: subjects.length > 0 ? subjects : INITIAL_SUBJECTS,
    study_sessions,
    active_timer,
    exams,
    tasks,
    settings,
    updatedAt: new Date().toISOString(),
  });

  return { state, hasCloudData };
}

export async function pushFullStateToCloud(userId, state) {
  if (!supabase || !userId) throw new Error('Supabase client not ready');

  // 1. Parent subjects first (FK requirement)
  await upsertInChunks(
    'subjects',
    state.subjects.map((s) => subjectToRow(userId, s)),
    'user_id,id'
  );

  // 2. Dependent tables & user settings in parallel
  await Promise.all([
    upsertInChunks(
      'study_sessions',
      state.study_sessions.map((s) => sessionToRow(userId, s)),
      'user_id,id'
    ),
    upsertInChunks(
      'exams',
      state.exams.map((e) => examToRow(userId, e)),
      'user_id,id'
    ),
    upsertInChunks(
      'tasks',
      state.tasks.map((t) => taskToRow(userId, t)),
      'user_id,id'
    ),
    supabase.from('user_settings').upsert(settingsToRow(userId, state.settings), {
      onConflict: 'user_id',
    }).then(({ error }) => {
      if (error) throw error;
    }),
    state.active_timer
      ? supabase
          .from('active_timers')
          .upsert(timerToRow(userId, state.active_timer), { onConflict: 'user_id' })
          .then(({ error }) => {
            if (error) throw error;
          })
      : supabase
          .from('active_timers')
          .delete()
          .eq('user_id', userId)
          .then(({ error }) => {
            if (error) throw error;
          }),
  ]);
}

export async function syncStateDiffToCloud(userId, prevState, nextState) {
  if (!supabase || !userId) return;

  const subjDiff = diffById(prevState.subjects, nextState.subjects);
  const sessDiff = diffById(prevState.study_sessions, nextState.study_sessions);
  const examDiff = diffById(prevState.exams, nextState.exams);
  const taskDiff = diffById(prevState.tasks, nextState.tasks);

  const settingsChanged =
    JSON.stringify(prevState.settings) !== JSON.stringify(nextState.settings);
  const timerChanged =
    JSON.stringify(prevState.active_timer) !== JSON.stringify(nextState.active_timer);

  const nothingChanged =
    !subjDiff.toUpsert.length &&
    !subjDiff.toDelete.length &&
    !sessDiff.toUpsert.length &&
    !sessDiff.toDelete.length &&
    !examDiff.toUpsert.length &&
    !examDiff.toDelete.length &&
    !taskDiff.toUpsert.length &&
    !taskDiff.toDelete.length &&
    !settingsChanged &&
    !timerChanged;

  if (nothingChanged) return;

  // 1. Upsert parent subjects before dependent inserts
  if (subjDiff.toUpsert.length) {
    await upsertInChunks(
      'subjects',
      subjDiff.toUpsert.map((s) => subjectToRow(userId, s)),
      'user_id,id'
    );
  }

  // 2. Sync children (deletes + upserts), settings, and active_timer
  const ops = [];
  if (sessDiff.toDelete.length) ops.push(deleteByIds(userId, 'study_sessions', sessDiff.toDelete));
  if (sessDiff.toUpsert.length) {
    ops.push(
      upsertInChunks(
        'study_sessions',
        sessDiff.toUpsert.map((s) => sessionToRow(userId, s)),
        'user_id,id'
      )
    );
  }
  if (examDiff.toDelete.length) ops.push(deleteByIds(userId, 'exams', examDiff.toDelete));
  if (examDiff.toUpsert.length) {
    ops.push(
      upsertInChunks(
        'exams',
        examDiff.toUpsert.map((e) => examToRow(userId, e)),
        'user_id,id'
      )
    );
  }
  if (taskDiff.toDelete.length) ops.push(deleteByIds(userId, 'tasks', taskDiff.toDelete));
  if (taskDiff.toUpsert.length) {
    ops.push(
      upsertInChunks(
        'tasks',
        taskDiff.toUpsert.map((t) => taskToRow(userId, t)),
        'user_id,id'
      )
    );
  }
  if (settingsChanged) {
    ops.push(
      supabase
        .from('user_settings')
        .upsert(settingsToRow(userId, nextState.settings), { onConflict: 'user_id' })
        .then(({ error }) => {
          if (error) throw error;
        })
    );
  }
  if (timerChanged) {
    ops.push(
      nextState.active_timer
        ? supabase
            .from('active_timers')
            .upsert(timerToRow(userId, nextState.active_timer), { onConflict: 'user_id' })
            .then(({ error }) => {
              if (error) throw error;
            })
        : supabase
            .from('active_timers')
            .delete()
            .eq('user_id', userId)
            .then(({ error }) => {
              if (error) throw error;
            })
    );
  }

  await Promise.all(ops);

  // 3. Delete removed parent subjects last (after child deletes)
  if (subjDiff.toDelete.length) {
    await deleteByIds(userId, 'subjects', subjDiff.toDelete);
  }
}
