import { createSeedState, DEFAULT_ROLL_NUMBER } from './seed.js';

const STORAGE_KEY = 'skillswap_app_state_v1';
const PREFS_KEY = 'skillswap_app_prefs_v1';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createSeedState();
      saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.members) || !Array.isArray(parsed.offers)) {
      const fresh = createSeedState();
      saveState(fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = createSeedState();
    saveState(fresh);
    return fresh;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetDemoState() {
  const fresh = createSeedState();
  saveState(fresh);
  return fresh;
}

export async function fetchInitialStateFromBackend() {
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (data && data.ok && data.state) {
      saveState(data.state);
      return { ok: true, state: data.state };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function postActionToBackend(endpoint, payload) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  const data = await res.json();
  if (data && data.ok && data.state) {
    saveState(data.state);
  }
  return data;
}

export function loadPrefs() {
  const validPalettes = new Set(['ocean', 'teal', 'rose', 'forest', 'indigo']);
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        currentMemberId: 'MEM-1',
        rollNumber: DEFAULT_ROLL_NUMBER,
        theme: 'dark',
        palette: 'ocean',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      currentMemberId: parsed.currentMemberId || 'MEM-1',
      rollNumber: DEFAULT_ROLL_NUMBER,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      palette: validPalettes.has(parsed.palette) ? parsed.palette : 'ocean',
    };
  } catch {
    return {
      currentMemberId: 'MEM-1',
      rollNumber: DEFAULT_ROLL_NUMBER,
      theme: 'dark',
      palette: 'ocean',
    };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
