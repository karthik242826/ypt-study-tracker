import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createInitialState } from '../store/defaults';
import {
  buildExportPayload,
  localStorageAdapter,
  mergeStates,
  normalizeState,
  parseImportedJson,
} from '../store/storageAdapter';
import {
  clearSyncMetadata,
  consumePairCodeFromUrl,
  generateSyncCode,
  getSavedRevision,
  getSavedSyncCode,
  isSyncDirty,
  normalizeSyncCode,
  pullSyncVault,
  pushSyncVault,
  saveRevision,
  saveSyncCode,
  setSyncDirty,
} from '../store/deviceSync';
import {
  clipSessionToDate,
  generateId,
  getDateKey,
  splitSessionByDate,
} from '../utils/time';
import { playCompletionChime } from '../utils/sound';

const StudyContext = createContext(null);

export function StudyProvider({ children, storageAdapter = localStorageAdapter }) {
  const [state, setState] = useState(() => storageAdapter.load());
  // `now` drives live timer display via exact Date.now() - activeStartTime math
  const [now, setNow] = useState(() => Date.now());
  const [focusOpen, setFocusOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('timer');
  const [plannerDate, setPlannerDate] = useState(() => getDateKey());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Zero-login Device Sync state (Phone <-> Laptop via private Sync Code)
  const [syncCode, setSyncCode] = useState(() => {
    const fromUrl = consumePairCodeFromUrl();
    if (fromUrl) {
      saveSyncCode(fromUrl);
      return fromUrl;
    }
    return getSavedSyncCode();
  });
  const [syncStatus, setSyncStatus] = useState(() => (getSavedSyncCode() ? 'syncing' : 'off'));
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncError, setSyncError] = useState('');

  const stateRef = useRef(state);
  const syncCodeRef = useRef(syncCode);
  const skipNextPushRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const pushDebounceRef = useRef(null);
  const pendingResetRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    syncCodeRef.current = syncCode;
  }, [syncCode]);

  const showToast = useCallback((message, tone = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist every state change immediately to localStorage & queue cloud sync if paired
  useEffect(() => {
    storageAdapter.save(state);

    if (!syncCodeRef.current) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    setSyncDirty(true);
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    if (pushDebounceRef.current) clearTimeout(pushDebounceRef.current);
    pushDebounceRef.current = setTimeout(() => {
      pushNowRef.current?.();
    }, 350);

    return () => {
      if (pushDebounceRef.current) clearTimeout(pushDebounceRef.current);
    };
  }, [state, storageAdapter]);

  const applyRemotePayload = useCallback((payload, revision) => {
    if (!payload || typeof payload !== 'object') return;
    const normalized = normalizeState(payload);
    skipNextPushRef.current = true;
    setState(normalized);
    stateRef.current = normalized;
    saveRevision(revision);
    setSyncDirty(false);
    setLastSyncedAt(Date.now());
    setSyncStatus('synced');
    setSyncError('');
  }, []);

  const pushNow = useCallback(
    async (overrideCode = null, { reset = false } = {}) => {
      const activeCode = normalizeSyncCode(overrideCode || syncCodeRef.current);
      if (!activeCode || syncInFlightRef.current) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }

      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const res = await pushSyncVault(activeCode, stateRef.current, { reset });
        pendingResetRef.current = false;
        applyRemotePayload(res.payload, res.revision);
      } catch (err) {
        console.error('Device sync push failed:', err);
        setSyncDirty(true);
        setSyncError(err?.message || 'Sync failed');
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applyRemotePayload]
  );

  const pushNowRef = useRef(pushNow);
  useEffect(() => {
    pushNowRef.current = pushNow;
  }, [pushNow]);

  const pullNow = useCallback(
    async (overrideCode = null, { forceFull = false } = {}) => {
      const activeCode = normalizeSyncCode(overrideCode || syncCodeRef.current);
      if (!activeCode || syncInFlightRef.current) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }

      syncInFlightRef.current = true;
      setSyncStatus((prev) => (prev === 'synced' ? prev : 'syncing'));
      setSyncError('');
      try {
        const sinceRev = forceFull ? null : getSavedRevision();
        const res = await pullSyncVault(activeCode, sinceRev);

        if (!res.exists) {
          // New vault on server — push local data up right away
          const pushed = await pushSyncVault(activeCode, stateRef.current);
          applyRemotePayload(pushed.payload, pushed.revision);
          return;
        }

        if (res.unchanged) {
          setSyncStatus('synced');
          setLastSyncedAt((prev) => prev || Date.now());
          return;
        }

        applyRemotePayload(res.payload, res.revision);
      } catch (err) {
        console.error('Device sync pull failed:', err);
        setSyncError(err?.message || 'Could not pull latest data');
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applyRemotePayload]
  );

  const syncNow = useCallback(async () => {
    if (!syncCodeRef.current) return;
    if (isSyncDirty() || pendingResetRef.current) {
      await pushNow(syncCodeRef.current, { reset: pendingResetRef.current });
    } else {
      await pullNow(syncCodeRef.current, { forceFull: false });
    }
  }, [pushNow, pullNow]);

  const enableNewSync = useCallback(async () => {
    const newCode = generateSyncCode();
    saveSyncCode(newCode);
    saveRevision(0);
    setSyncCode(newCode);
    syncCodeRef.current = newCode;
    setSyncStatus('syncing');
    setSyncError('');
    try {
      const res = await pushSyncVault(newCode, stateRef.current);
      applyRemotePayload(res.payload, res.revision);
      showToast('Sync enabled! Open the Pair Link on your other device.', 'success');
    } catch (err) {
      setSyncDirty(true);
      setSyncError(err?.message || 'Could not start sync');
      setSyncStatus('error');
      throw err;
    }
  }, [applyRemotePayload, showToast]);

  const connectSyncCode = useCallback(
    async (rawCode) => {
      const code = normalizeSyncCode(rawCode);
      saveSyncCode(code);
      saveRevision(0);
      setSyncCode(code);
      syncCodeRef.current = code;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        // Merge this device's data with the vault on the server
        const res = await pushSyncVault(code, stateRef.current);
        applyRemotePayload(res.payload, res.revision);
        showToast('Devices linked & synced!', 'success');
      } catch (err) {
        setSyncError(err?.message || 'Failed to connect');
        setSyncStatus('error');
        throw err;
      }
    },
    [applyRemotePayload, showToast]
  );

  const disconnectSync = useCallback(() => {
    if (pushDebounceRef.current) clearTimeout(pushDebounceRef.current);
    clearSyncMetadata();
    setSyncCode('');
    syncCodeRef.current = '';
    setSyncStatus('off');
    setSyncError('');
    setLastSyncedAt(null);
    showToast('Sync disconnected — local data kept safely', 'info');
  }, [showToast]);

  // Initial sync + periodic background check (every 10s when tab visible) + wake-up & online sync
  useEffect(() => {
    if (!syncCode) {
      setSyncStatus('off');
      return;
    }

    // On boot (or after opening a ?sync= pair link), push dirty edits or merge on first connect
    if (isSyncDirty() || getSavedRevision() === 0) {
      pushNow(syncCode);
    } else {
      pullNow(syncCode, { forceFull: false });
    }

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        if (isSyncDirty()) {
          pushNow(syncCode);
        } else {
          pullNow(syncCode, { forceFull: false });
        }
      }
    };
    const onOnline = () => {
      if (isSyncDirty()) {
        pushNow(syncCode);
      } else {
        pullNow(syncCode, { forceFull: false });
      }
    };
    const onOffline = () => setSyncStatus('offline');

    window.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const pollId = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isSyncDirty()) {
        pullNow(syncCode, { forceFull: false });
      }
    }, 10000);

    return () => {
      clearInterval(pollId);
      window.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncCode, pushNow, pullNow]);

  // High-accuracy timer refresh loop + immediate wake-up sync
  useEffect(() => {
    const syncClock = () => setNow(Date.now());

    // Immediately resync on return from locked phone screen or background tab
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncClock);
    window.addEventListener('pageshow', syncClock);

    // Tick every 250ms only while a timer is active so second transitions are crisp
    // and never drift even if the browser throttles timers
    let intervalId = null;
    if (state.active_timer) {
      syncClock();
      intervalId = setInterval(syncClock, 250);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncClock);
      window.removeEventListener('pageshow', syncClock);
    };
  }, [state.active_timer]);

  // Keep document title updated with live timer while studying
  useEffect(() => {
    if (!state.active_timer) {
      document.title = 'YPT Banking & IT Study Tracker';
      return;
    }
    const elapsed = Math.max(0, now - state.active_timer.activeStartTime);
    const totalSec = Math.floor(elapsed / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    const subj = state.subjects.find((item) => item.id === state.active_timer.subjectId);
    const prefix = h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
    document.title = `${prefix} • ${subj?.shortName || 'Studying'} | YPT`;
  }, [now, state.active_timer, state.subjects]);

  // Pomodoro completion soft chime
  useEffect(() => {
    const timer = state.active_timer;
    if (!timer || timer.mode !== 'pomodoro' || timer.chimePlayed) return;
    const elapsed = Math.max(0, now - timer.activeStartTime);
    if (elapsed >= timer.pomodoroDurationMs) {
      if (state.settings.soundEnabled) {
        playCompletionChime();
      }
      showToast('Pomodoro target reached! Take a break or keep going.', 'success');
      setState((prev) =>
        prev.active_timer
          ? { ...prev, active_timer: { ...prev.active_timer, chimePlayed: true } }
          : prev
      );
    }
  }, [now, state.active_timer, state.settings.soundEnabled, showToast]);

  const commitActiveToSessions = useCallback((currentState, endTime) => {
    const timer = currentState.active_timer;
    if (!timer) return currentState.study_sessions;

    const safeStart = timer.activeStartTime;
    const safeEnd = Math.max(endTime, safeStart);
    const duration = safeEnd - safeStart;

    // Ignore accidental micro-clicks shorter than 1 second
    if (duration < 1000) return currentState.study_sessions;

    const chunks = splitSessionByDate(safeStart, safeEnd);
    const newRecords = chunks.map((chunk) => ({
      id: generateId('sess'),
      subjectId: timer.subjectId,
      startTime: chunk.startTime,
      endTime: chunk.endTime,
      durationMs: chunk.durationMs,
      dateKey: chunk.dateKey,
      mode: timer.mode,
      taskId: timer.taskId || null,
      taskTitle: timer.taskTitle || null,
      note: timer.note || '',
      createdAt: new Date(safeEnd).toISOString(),
    }));

    return [...currentState.study_sessions, ...newRecords].sort((a, b) => a.startTime - b.startTime);
  }, []);

  const stopTimer = useCallback(
    (options = {}) => {
      const endTime = Date.now();
      let savedMs = 0;
      setState((prev) => {
        if (!prev.active_timer) return prev;
        savedMs = Math.max(0, endTime - prev.active_timer.activeStartTime);
        const nextSessions = commitActiveToSessions(prev, endTime);
        return {
          ...prev,
          study_sessions: nextSessions,
          active_timer: null,
          activeTimerUpdatedAt: endTime,
        };
      });
      if (!options.keepFocusOpen) {
        setFocusOpen(false);
      }
      if (savedMs >= 1000 && !options.silent) {
        const mins = Math.floor(savedMs / 60000);
        const secs = Math.floor((savedMs % 60000) / 1000);
        const label = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        showToast(`Session saved (${label})`, 'success');
      }
    },
    [commitActiveToSessions, showToast]
  );

  const startTimer = useCallback(
    (subjectId, options = {}) => {
      const startTime = Date.now();
      setNow(startTime);
      setState((prev) => {
        const exists = prev.subjects.some((s) => s.id === subjectId);
        if (!exists) return prev;

        // If already running the exact same subject without switching task, toggle pause/stop
        const isSameSubject =
          prev.active_timer &&
          prev.active_timer.subjectId === subjectId &&
          !options.forceStart;

        if (isSameSubject) {
          const nextSessions = commitActiveToSessions(prev, startTime);
          return {
            ...prev,
            study_sessions: nextSessions,
            active_timer: null,
            activeTimerUpdatedAt: startTime,
          };
        }

        // Auto-save previously running subject if switching seamlessly
        const nextSessions = prev.active_timer
          ? commitActiveToSessions(prev, startTime)
          : prev.study_sessions;

        const mode = options.mode || prev.active_timer?.mode || 'stopwatch';
        const pomodoroDurationMs =
          (options.pomodoroMinutes || prev.settings.pomodoroMinutes || 50) * 60000;

        return {
          ...prev,
          study_sessions: nextSessions,
          activeTimerUpdatedAt: startTime,
          active_timer: {
            subjectId,
            activeStartTime: startTime,
            mode,
            pomodoroDurationMs,
            taskId: options.taskId || null,
            taskTitle: options.taskTitle || null,
            note: options.note || '',
            chimePlayed: false,
          },
        };
      });

      if (options.openFocus) {
        setFocusOpen(true);
      }
    },
    [commitActiveToSessions]
  );

  const updateActiveTimerMeta = useCallback((patch) => {
    setState((prev) => {
      if (!prev.active_timer) return prev;
      return {
        ...prev,
        activeTimerUpdatedAt: Date.now(),
        active_timer: {
          ...prev.active_timer,
          ...patch,
          ...(patch.pomodoroDurationMs !== undefined ? { chimePlayed: false } : {}),
        },
      };
    });
  }, []);

  // Subjects CRUD
  const addSubject = useCallback(
    ({ name, shortName, color, targetMinutesPerDay }) => {
      const id = generateId('subj');
      setState((prev) => ({
        ...prev,
        subjects: [
          ...prev.subjects,
          {
            id,
            name: name.trim(),
            shortName: (shortName || name).trim().slice(0, 14),
            color,
            targetMinutesPerDay: Math.max(0, Number(targetMinutesPerDay) || 60),
            sortOrder: prev.subjects.length,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      }));
      showToast(`Added "${name.trim()}"`, 'success');
      return id;
    },
    [showToast]
  );

  const updateSubject = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === id
            ? {
                ...s,
                ...patch,
                name: (patch.name ?? s.name).trim(),
                shortName: (patch.shortName ?? patch.name ?? s.shortName).trim().slice(0, 14),
                updatedAt: new Date().toISOString(),
              }
            : s
        ),
      }));
      showToast('Subject updated', 'success');
    },
    [showToast]
  );

  const deleteSubject = useCallback(
    (id) => {
      setState((prev) => {
        if (prev.subjects.length <= 1) return prev;
        const remaining = prev.subjects.filter((s) => s.id !== id);
        const isActive = prev.active_timer?.subjectId === id;
        const ts = Date.now();
        const nextTombstones = { ...(prev.tombstones || {}), [`subjects:${id}`]: ts };
        for (const sess of prev.study_sessions) {
          if (sess.subjectId === id) nextTombstones[`study_sessions:${sess.id}`] = ts;
        }
        for (const task of prev.tasks) {
          if (task.subjectId === id) nextTombstones[`tasks:${task.id}`] = ts;
        }
        return {
          ...prev,
          subjects: remaining,
          active_timer: isActive ? null : prev.active_timer,
          ...(isActive ? { activeTimerUpdatedAt: ts } : {}),
          study_sessions: prev.study_sessions.filter((sess) => sess.subjectId !== id),
          tasks: prev.tasks.filter((task) => task.subjectId !== id),
          tombstones: nextTombstones,
        };
      });
      showToast('Subject removed', 'info');
    },
    [showToast]
  );

  // Study Sessions CRUD (manual logger / edit / delete)
  const addManualSession = useCallback(
    ({ subjectId, startTime, endTime, note = '' }) => {
      if (endTime <= startTime) {
        showToast('End time must be after start time', 'error');
        return false;
      }
      const chunks = splitSessionByDate(startTime, endTime);
      const createdAt = new Date().toISOString();
      const records = chunks.map((chunk) => ({
        id: generateId('sess_manual'),
        subjectId,
        startTime: chunk.startTime,
        endTime: chunk.endTime,
        durationMs: chunk.durationMs,
        dateKey: chunk.dateKey,
        mode: 'manual',
        taskId: null,
        taskTitle: null,
        note: note.trim(),
        createdAt,
      }));
      setState((prev) => ({
        ...prev,
        study_sessions: [...prev.study_sessions, ...records].sort(
          (a, b) => a.startTime - b.startTime
        ),
      }));
      showToast('Study session logged', 'success');
      return true;
    },
    [showToast]
  );

  const updateSession = useCallback(
    (id, { subjectId, startTime, endTime, note }) => {
      if (endTime <= startTime) {
        showToast('End time must be after start time', 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        study_sessions: prev.study_sessions
          .map((s) =>
            s.id === id
              ? {
                  ...s,
                  subjectId: subjectId ?? s.subjectId,
                  startTime,
                  endTime,
                  durationMs: endTime - startTime,
                  dateKey: getDateKey(startTime),
                  note: note !== undefined ? note.trim() : s.note,
                  updatedAt: new Date().toISOString(),
                }
              : s
          )
          .sort((a, b) => a.startTime - b.startTime),
      }));
      showToast('Session updated', 'success');
      return true;
    },
    [showToast]
  );

  const deleteSession = useCallback(
    (id) => {
      setState((prev) => ({
        ...prev,
        study_sessions: prev.study_sessions.filter((s) => s.id !== id),
        tombstones: { ...(prev.tombstones || {}), [`study_sessions:${id}`]: Date.now() },
      }));
      showToast('Session deleted', 'info');
    },
    [showToast]
  );

  // Exams CRUD
  const addExam = useCallback(
    ({ name, subtitle = '', date, color = '#3b82f6', pinned = true }) => {
      setState((prev) => ({
        ...prev,
        exams: [
          ...prev.exams,
          {
            id: generateId('exam'),
            name: name.trim(),
            subtitle: subtitle.trim(),
            date,
            color,
            pinned,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      }));
      showToast(`Added exam "${name.trim()}"`, 'success');
    },
    [showToast]
  );

  const updateExam = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.map((e) =>
        e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e
      ),
    }));
  }, []);

  const deleteExam = useCallback(
    (id) => {
      setState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
        tombstones: { ...(prev.tombstones || {}), [`exams:${id}`]: Date.now() },
      }));
      showToast('Exam removed', 'info');
    },
    [showToast]
  );

  // Tasks CRUD
  const addTask = useCallback(
    ({ subjectId, title, priority = 'medium' }) => {
      setState((prev) => ({
        ...prev,
        tasks: [
          {
            id: generateId('task'),
            subjectId,
            title: title.trim(),
            priority,
            completed: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            completedAt: null,
          },
          ...prev.tasks,
        ],
      }));
      showToast('Task added', 'success');
    },
    [showToast]
  );

  const toggleTask = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : null,
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  }, []);

  const updateTask = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
      ),
    }));
  }, []);

  const deleteTask = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
      tombstones: { ...(prev.tombstones || {}), [`tasks:${id}`]: Date.now() },
    }));
  }, []);

  // Mock Tests CRUD
  const addMock = useCallback(
    (payload) => {
      const id = generateId('mock');
      const nowIso = new Date().toISOString();
      const record = {
        id,
        title: (payload.title || '').trim(),
        examCategory: payload.examCategory || 'IBPS SO IT Officer',
        date: payload.date || getDateKey(),
        platform: (payload.platform || '').trim(),
        score: Number(payload.score) || 0,
        maxScore: Math.max(1, Number(payload.maxScore) || 100),
        percentile:
          payload.percentile !== '' && payload.percentile !== null && payload.percentile !== undefined
            ? Number(payload.percentile)
            : null,
        accuracy:
          payload.accuracy !== '' && payload.accuracy !== null && payload.accuracy !== undefined
            ? Number(payload.accuracy)
            : null,
        attempted:
          payload.attempted !== '' && payload.attempted !== null && payload.attempted !== undefined
            ? Math.max(0, Number(payload.attempted))
            : null,
        correct:
          payload.correct !== '' && payload.correct !== null && payload.correct !== undefined
            ? Math.max(0, Number(payload.correct))
            : null,
        wrong:
          payload.wrong !== '' && payload.wrong !== null && payload.wrong !== undefined
            ? Math.max(0, Number(payload.wrong))
            : null,
        timeTakenMin:
          payload.timeTakenMin !== '' && payload.timeTakenMin !== null && payload.timeTakenMin !== undefined
            ? Number(payload.timeTakenMin)
            : null,
        sections: Array.isArray(payload.sections)
          ? payload.sections.filter((sec) => Number(sec.maxScore) > 0)
          : [],
        summaryNote: (payload.summaryNote || '').trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        mocks: [...(prev.mocks || []), record].sort(
          (a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '')
        ),
      }));
      showToast(`Logged mock "${record.title}"`, 'success');
      return id;
    },
    [showToast]
  );

  const updateMock = useCallback(
    (id, patch) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        mocks: (prev.mocks || [])
          .map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...patch,
                  title: (patch.title ?? m.title).trim(),
                  platform: (patch.platform ?? m.platform ?? '').trim(),
                  summaryNote: (patch.summaryNote ?? m.summaryNote ?? '').trim(),
                  score: patch.score !== undefined ? Number(patch.score) || 0 : m.score,
                  maxScore:
                    patch.maxScore !== undefined ? Math.max(1, Number(patch.maxScore) || 100) : m.maxScore,
                  percentile:
                    patch.percentile === '' || patch.percentile === null
                      ? null
                      : patch.percentile !== undefined
                      ? Number(patch.percentile)
                      : m.percentile,
                  accuracy:
                    patch.accuracy === '' || patch.accuracy === null
                      ? null
                      : patch.accuracy !== undefined
                      ? Number(patch.accuracy)
                      : m.accuracy,
                  sections:
                    patch.sections !== undefined
                      ? patch.sections.filter((sec) => Number(sec.maxScore) > 0)
                      : m.sections,
                  updatedAt: nowIso,
                }
              : m
          )
          .sort(
            (a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '')
          ),
      }));
      showToast('Mock updated', 'success');
    },
    [showToast]
  );

  const deleteMock = useCallback(
    (id) => {
      const ts = Date.now();
      setState((prev) => {
        const nextTombstones = { ...(prev.tombstones || {}), [`mocks:${id}`]: ts };
        // Detach or keep lag notes associated with mock (keep lag notes so lessons aren't lost!)
        const nextLags = (prev.lags || []).map((l) =>
          l.mockId === id ? { ...l, mockId: null, updatedAt: new Date(ts).toISOString() } : l
        );
        return {
          ...prev,
          mocks: (prev.mocks || []).filter((m) => m.id !== id),
          lags: nextLags,
          tombstones: nextTombstones,
        };
      });
      showToast('Mock deleted (lag notes kept)', 'info');
    },
    [showToast]
  );

  // Lags / Mistakes Notes CRUD
  const addLag = useCallback(
    (payload) => {
      const id = generateId('lag');
      const nowIso = new Date().toISOString();
      const record = {
        id,
        mockId: payload.mockId || null,
        subjectId: payload.subjectId,
        lagType: payload.lagType || 'concept',
        topic: (payload.topic || '').trim(),
        note: (payload.note || '').trim(),
        marksLost:
          payload.marksLost !== '' && payload.marksLost !== null && payload.marksLost !== undefined
            ? Math.max(0, Number(payload.marksLost) || 0)
            : 0,
        resolved: false,
        resolvedAt: null,
        date: payload.date || getDateKey(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        lags: [record, ...(prev.lags || [])],
      }));
      showToast('Lag note saved', 'success');
      return id;
    },
    [showToast]
  );

  const updateLag = useCallback(
    (id, patch) => {
      setState((prev) => ({
        ...prev,
        lags: (prev.lags || []).map((l) =>
          l.id === id
            ? {
                ...l,
                ...patch,
                topic: (patch.topic ?? l.topic ?? '').trim(),
                note: (patch.note ?? l.note).trim(),
                marksLost:
                  patch.marksLost !== undefined
                    ? Math.max(0, Number(patch.marksLost) || 0)
                    : l.marksLost,
                updatedAt: new Date().toISOString(),
              }
            : l
        ),
      }));
      showToast('Lag note updated', 'success');
    },
    [showToast]
  );

  const toggleLagResolved = useCallback((id) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      lags: (prev.lags || []).map((l) =>
        l.id === id
          ? {
              ...l,
              resolved: !l.resolved,
              resolvedAt: !l.resolved ? nowIso : null,
              updatedAt: nowIso,
            }
          : l
      ),
    }));
  }, []);

  const deleteLag = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      lags: (prev.lags || []).filter((l) => l.id !== id),
      tombstones: { ...(prev.tombstones || {}), [`lags:${id}`]: Date.now() },
    }));
  }, []);

  // Settings
  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      settingsUpdatedAt: Date.now(),
    }));
  }, []);

  // Export / Import / Sample / Reset
  const exportJson = useCallback(() => {
    const payload = buildExportPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ypt-banking-backup-${getDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup JSON exported', 'success');
  }, [state, showToast]);

  const importJson = useCallback(
    (jsonText, mode = 'replace') => {
      const imported = parseImportedJson(jsonText);
      setState((prev) => (mode === 'merge' ? mergeStates(prev, imported) : imported));
      showToast(
        mode === 'merge' ? 'Backup merged successfully' : 'Backup restored successfully',
        'success'
      );
      return true;
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    storageAdapter.clear();
    const fresh = {
      ...createInitialState(),
      activeTimerUpdatedAt: Date.now(),
      settingsUpdatedAt: Date.now(),
    };
    setState(fresh);
    stateRef.current = fresh;
    setFocusOpen(false);
    if (syncCodeRef.current) {
      pendingResetRef.current = true;
      setSyncDirty(true);
      pushNowRef.current?.(syncCodeRef.current, { reset: true });
    }
    showToast('All data reset to defaults', 'info');
  }, [storageAdapter, showToast]);

  // Derived helpers
  const todayKey = getDateKey(now);

  const subjectMap = useMemo(() => {
    const map = {};
    for (const s of state.subjects) map[s.id] = s;
    return map;
  }, [state.subjects]);

  const activeElapsedMs = state.active_timer
    ? Math.max(0, now - state.active_timer.activeStartTime)
    : 0;

  const activeSubject = state.active_timer ? subjectMap[state.active_timer.subjectId] || null : null;

  // Today's totals per subject (including live active timer)
  const todayBreakdown = useMemo(() => {
    const bySubject = {};
    let totalMs = 0;

    for (const s of state.subjects) bySubject[s.id] = 0;

    for (const sess of state.study_sessions) {
      const clip = clipSessionToDate(sess.startTime, sess.endTime, todayKey);
      if (clip) {
        bySubject[sess.subjectId] = (bySubject[sess.subjectId] || 0) + clip.durationMs;
        totalMs += clip.durationMs;
      }
    }

    if (state.active_timer) {
      const liveClip = clipSessionToDate(
        state.active_timer.activeStartTime,
        now,
        todayKey
      );
      if (liveClip) {
        bySubject[state.active_timer.subjectId] =
          (bySubject[state.active_timer.subjectId] || 0) + liveClip.durationMs;
        totalMs += liveClip.durationMs;
      }
    }

    return { bySubject, totalMs };
  }, [state.subjects, state.study_sessions, state.active_timer, todayKey, now]);

  const getSessionsForDate = useCallback(
    (dateKey, includeLive = true) => {
      const list = [];
      for (const sess of state.study_sessions) {
        const clip = clipSessionToDate(sess.startTime, sess.endTime, dateKey);
        if (clip) {
          list.push({
            ...sess,
            clippedStart: clip.start,
            clippedEnd: clip.end,
            clippedDurationMs: clip.durationMs,
            isLive: false,
          });
        }
      }
      if (includeLive && state.active_timer) {
        const liveClip = clipSessionToDate(state.active_timer.activeStartTime, now, dateKey);
        if (liveClip && liveClip.durationMs > 0) {
          list.push({
            id: '__live__',
            subjectId: state.active_timer.subjectId,
            startTime: state.active_timer.activeStartTime,
            endTime: now,
            durationMs: liveClip.durationMs,
            clippedStart: liveClip.start,
            clippedEnd: liveClip.end,
            clippedDurationMs: liveClip.durationMs,
            dateKey,
            mode: state.active_timer.mode,
            taskId: state.active_timer.taskId,
            taskTitle: state.active_timer.taskTitle,
            note: state.active_timer.note || '',
            isLive: true,
          });
        }
      }
      return list.sort((a, b) => a.clippedStart - b.clippedStart);
    },
    [state.study_sessions, state.active_timer, now]
  );

  // Totals per date key map for fast heatmaps & streaks
  const dailyTotalsMap = useMemo(() => {
    const map = {};
    for (const sess of state.study_sessions) {
      const chunks = splitSessionByDate(sess.startTime, sess.endTime);
      for (const chunk of chunks) {
        map[chunk.dateKey] = (map[chunk.dateKey] || 0) + chunk.durationMs;
      }
    }
    if (state.active_timer) {
      const chunks = splitSessionByDate(state.active_timer.activeStartTime, now);
      for (const chunk of chunks) {
        map[chunk.dateKey] = (map[chunk.dateKey] || 0) + chunk.durationMs;
      }
    }
    return map;
  }, [state.study_sessions, state.active_timer, now]);

  const value = {
    state,
    subjects: state.subjects,
    sessions: state.study_sessions,
    activeTimer: state.active_timer,
    activeSubject,
    activeElapsedMs,
    exams: state.exams,
    tasks: state.tasks,
    mocks: state.mocks || [],
    lags: state.lags || [],
    settings: state.settings,
    subjectMap,
    now,
    todayKey,
    todayBreakdown,
    dailyTotalsMap,
    getSessionsForDate,
    // Navigation & overlays
    activeTab,
    setActiveTab,
    focusOpen,
    setFocusOpen,
    plannerDate,
    setPlannerDate,
    toast,
    showToast,
    // Actions
    startTimer,
    stopTimer,
    updateActiveTimerMeta,
    addSubject,
    updateSubject,
    deleteSubject,
    addManualSession,
    updateSession,
    deleteSession,
    addExam,
    updateExam,
    deleteExam,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
    addMock,
    updateMock,
    deleteMock,
    addLag,
    updateLag,
    toggleLagResolved,
    deleteLag,
    updateSettings,
    exportJson,
    importJson,
    resetAllData,
    // Device Sync (Phone <-> Laptop)
    syncCode,
    syncStatus,
    lastSyncedAt,
    syncError,
    enableNewSync,
    connectSyncCode,
    disconnectSync,
    syncNow,
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
