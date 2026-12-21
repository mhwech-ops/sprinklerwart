import { useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, listAnlagen } from './db';
import { DEFAULT_SETTINGS } from './defaults';
import type { Anlage, Settings } from './types';

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('main'), []);
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

/** undefined = laedt noch */
export function useAnlagen(): Anlage[] | undefined {
  return useLiveQuery(() => listAnlagen(), []);
}

// ---- gewaehlte Anlage (bleibt auf dem Geraet gespeichert) ----
const KEY = 'sprinklerwart.anlageId';
const EVT = 'sprinklerwart-anlage';

export function getSelectedAnlageId(): number | null {
  const v = Number(localStorage.getItem(KEY));
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function selectAnlage(id: number) {
  localStorage.setItem(KEY, String(id));
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener('storage', cb);
  };
}

/** Gewaehlte Anlage, sonst die erste. undefined = laedt noch */
export function useCurrentAnlage(): { anlage: Anlage | undefined; anlagen: Anlage[] | undefined } {
  const anlagen = useAnlagen();
  const selected = useSyncExternalStore(subscribe, getSelectedAnlageId);
  const anlage = anlagen ? (anlagen.find((a) => a.id === selected) ?? anlagen[0]) : undefined;
  return { anlage, anlagen };
}
