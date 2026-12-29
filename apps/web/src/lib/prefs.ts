import { useSyncExternalStore } from 'react';

export type PrefKey =
  | 'pm.hints.hidden'
  | 'pm.mcp.tab'
  | 'pm.mcp.open'
  | 'pm.mcp.copied'
  | 'pm.visited.folders'
  | 'pm.dock.bubble'
  | 'pm.account';

export const PREFS_EVENT = 'pm:prefs';
const memory = new Map<PrefKey, string | null>();

export function readPref(k: PrefKey): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return memory.get(k) ?? null;
  }
}

export function writePref(k: PrefKey, v: string | null): void {
  memory.set(k, v);
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    memory.set(k, v);
  }
  window.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: k }));
}

function subscribe(onChange: () => void) {
  window.addEventListener(PREFS_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(PREFS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function usePref(k: PrefKey): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readPref(k),
    () => null,
  );
}

export function writeAccountEmail(email: string): void {
  try {
    localStorage.setItem('pm.account', email);
  } catch {
    memory.set('pm.account', email);
  }
}

export function readAccountEmail(): string | null {
  try {
    return localStorage.getItem('pm.account');
  } catch {
    return memory.get('pm.account') ?? null;
  }
}
