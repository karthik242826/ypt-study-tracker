const SYNC_CODE_KEY = 'ypt_device_sync_code_v1';
const SYNC_REV_KEY = 'ypt_device_sync_rev_v1';
const SYNC_DIRTY_KEY = 'ypt_device_sync_dirty_v1';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://xtszgushnvjaxobgfahq.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_QUUGvfzwuX69AMyp0zFzwA_xx4NPW1q';

const SYNC_ENDPOINT = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ypt-sync`;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeSyncCode(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidSyncCode(raw) {
  const cleaned = normalizeSyncCode(raw);
  return cleaned.length >= 12 && cleaned.length <= 128;
}

export function generateSyncCode() {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let chars = '';
  for (let i = 0; i < 16; i++) {
    chars += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `YPT-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

export function getSavedSyncCode() {
  try {
    const val = localStorage.getItem(SYNC_CODE_KEY);
    return val && isValidSyncCode(val) ? normalizeSyncCode(val) : '';
  } catch {
    return '';
  }
}

export function saveSyncCode(code) {
  try {
    const cleaned = normalizeSyncCode(code);
    if (cleaned) {
      localStorage.setItem(SYNC_CODE_KEY, cleaned);
    } else {
      localStorage.removeItem(SYNC_CODE_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearSyncMetadata() {
  try {
    localStorage.removeItem(SYNC_CODE_KEY);
    localStorage.removeItem(SYNC_REV_KEY);
    localStorage.removeItem(SYNC_DIRTY_KEY);
  } catch {
    // ignore
  }
}

export function getSavedRevision() {
  try {
    const n = Number(localStorage.getItem(SYNC_REV_KEY));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveRevision(rev) {
  try {
    localStorage.setItem(SYNC_REV_KEY, String(Number(rev) || 0));
  } catch {
    // ignore
  }
}

export function isSyncDirty() {
  try {
    return localStorage.getItem(SYNC_DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSyncDirty(dirty) {
  try {
    if (dirty) {
      localStorage.setItem(SYNC_DIRTY_KEY, '1');
    } else {
      localStorage.removeItem(SYNC_DIRTY_KEY);
    }
  } catch {
    // ignore
  }
}

export function buildPairUrl(code) {
  const base = `${window.location.origin}${import.meta.env.BASE_URL || '/'}`;
  const url = new URL(base);
  url.searchParams.set('sync', normalizeSyncCode(code));
  return url.toString();
}

/**
 * Checks URL query parameter `?sync=CODE`.
 * If valid, returns the normalized code and strips it from the address bar cleanly.
 */
export function consumePairCodeFromUrl() {
  try {
    const url = new URL(window.location.href);
    const raw = url.searchParams.get('sync');
    if (!raw) return '';
    url.searchParams.delete('sync');
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
    return isValidSyncCode(raw) ? normalizeSyncCode(raw) : '';
  } catch {
    return '';
  }
}

function buildHeaders(code) {
  return {
    'Content-Type': 'application/json',
    apikey: SUPABASE_KEY,
    'x-sync-key': normalizeSyncCode(code),
  };
}

export async function pullSyncVault(code, sinceRevision = null) {
  const query =
    sinceRevision !== null && sinceRevision > 0
      ? `?sinceRevision=${encodeURIComponent(sinceRevision)}`
      : '';
  const res = await fetch(`${SYNC_ENDPOINT}${query}`, {
    method: 'GET',
    headers: buildHeaders(code),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Sync fetch failed (${res.status})`);
  }
  return data;
}

export async function pushSyncVault(code, payload, { reset = false } = {}) {
  const res = await fetch(SYNC_ENDPOINT, {
    method: 'PUT',
    headers: buildHeaders(code),
    body: JSON.stringify({ payload, reset }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Sync push failed (${res.status})`);
  }
  return data;
}
