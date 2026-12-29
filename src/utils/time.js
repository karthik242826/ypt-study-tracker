export function pad2(n) {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

/**
 * Returns local calendar date key 'YYYY-MM-DD'
 */
export function getDateKey(input = Date.now()) {
  const d = input instanceof Date ? input : new Date(input);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Parse 'YYYY-MM-DD' safely in local timezone (no UTC shift)
 */
export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return getDateKey(d);
}

export function startOfDayMs(dateKey) {
  return parseDateKey(dateKey).getTime();
}

export function endOfDayMs(dateKey) {
  const d = parseDateKey(dateKey);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function formatHMS(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatCompactDuration(ms) {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatClockLabel(ms) {
  const d = new Date(ms);
  const h = d.getHours();
  const m = d.getMinutes();
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function formatHourLabel(hour) {
  const h = hour % 24;
  if (h === 0) return '12 AM';
  if (h === 12) return '12 PM';
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function formatTimeInputValue(ms) {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function combineDateAndTime(dateKey, timeStr) {
  const base = parseDateKey(dateKey);
  const [h, m] = timeStr.split(':').map(Number);
  base.setHours(h || 0, m || 0, 0, 0);
  return base.getTime();
}

export function formatReadableDate(dateKey, options = {}) {
  const d = parseDateKey(dateKey);
  const today = getDateKey();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);

  if (options.relative) {
    if (dateKey === today) return 'Today';
    if (dateKey === yesterday) return 'Yesterday';
    if (dateKey === tomorrow) return 'Tomorrow';
  }

  return d.toLocaleDateString('en-IN', {
    weekday: options.weekday ?? 'short',
    day: 'numeric',
    month: options.month ?? 'short',
    ...(options.year ? { year: 'numeric' } : {}),
  });
}

export function formatMonthTitle(year, monthIndex) {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function getMonthDaysMatrix(year, monthIndex) {
  // Monday-first grid
  const firstDay = new Date(year, monthIndex, 1);
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const mondayOffset = (firstDay.getDay() + 6) % 7; // 0 = Mon, 6 = Sun

  const cells = [];
  for (let i = 0; i < mondayOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= totalDays; day++) {
    const key = `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    cells.push({ day, dateKey: key });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function daysUntil(targetDateKey) {
  const today = parseDateKey(getDateKey());
  const target = parseDateKey(targetDateKey);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/**
 * Computes the overlap of a session [startTime, endTime] with a specific local dateKey.
 * Returns { start, end, durationMs } or null if no overlap.
 */
export function clipSessionToDate(sessionStart, sessionEnd, dateKey) {
  const dayStart = startOfDayMs(dateKey);
  const dayEnd = dayStart + 86400000;
  const start = Math.max(sessionStart, dayStart);
  const end = Math.min(sessionEnd, dayEnd);
  if (end <= start) return null;
  return { start, end, durationMs: end - start };
}

/**
 * Splits an arbitrary [startTime, endTime] interval across local calendar days
 * so sessions crossing midnight are recorded accurately per day.
 */
export function splitSessionByDate(startTime, endTime) {
  const chunks = [];
  let cursor = startTime;
  while (cursor < endTime) {
    const dk = getDateKey(cursor);
    const nextDayStart = startOfDayMs(dk) + 86400000;
    const chunkEnd = Math.min(endTime, nextDayStart);
    if (chunkEnd > cursor) {
      chunks.push({
        dateKey: dk,
        startTime: cursor,
        endTime: chunkEnd,
        durationMs: chunkEnd - cursor,
      });
    }
    cursor = chunkEnd;
  }
  return chunks;
}

export function getLastNDates(endDateKey, count) {
  const keys = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(addDays(endDateKey, -i));
  }
  return keys;
}

export function getWeekDateKeys(anchorDateKey) {
  const d = parseDateKey(anchorDateKey);
  const mondayOffset = (d.getDay() + 6) % 7;
  const monday = addDays(anchorDateKey, -mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}_${Date.now().toString(36)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

export function hexToRgba(hex, alpha = 1) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
