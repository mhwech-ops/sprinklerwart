import Dexie, { type Table } from 'dexie';
import type { AnyCheck, Settings } from './types';
import { DEFAULT_SETTINGS } from './defaults';

class SprinklerDB extends Dexie {
  checks!: Table<AnyCheck, number>;
  settings!: Table<Settings, string>;
  constructor() {
    super('sprinklerwart');
    this.version(1).stores({
      checks: '++id, kind, datum, status',
      settings: 'id',
    });
  }
}

export const db = new SprinklerDB();

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main');
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await db.settings.put({ ...s, id: 'main' });
}

export async function addCheck(c: AnyCheck): Promise<number> {
  const { id: _omit, ...rest } = c;
  void _omit;
  return db.checks.add(rest as AnyCheck);
}

export interface BackupFile {
  app: 'sprinklerwart';
  version: 1;
  exportedAt: string;
  settings: Settings;
  checks: AnyCheck[];
}

export async function exportBackup(): Promise<BackupFile> {
  return {
    app: 'sprinklerwart',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    checks: await db.checks.orderBy('datum').toArray(),
  };
}

export function validateBackup(data: unknown): data is BackupFile {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return d.app === 'sprinklerwart' && Array.isArray(d.checks) && typeof d.settings === 'object';
}

/** Ersetzt alle Daten durch das Backup. */
export async function importBackup(data: BackupFile): Promise<number> {
  await db.transaction('rw', db.checks, db.settings, async () => {
    await db.checks.clear();
    await db.settings.clear();
    await db.settings.put({ ...DEFAULT_SETTINGS, ...data.settings, id: 'main' });
    await db.checks.bulkAdd(
      data.checks.map((c) => {
        const { id: _omit, ...rest } = c;
        void _omit;
        return rest as AnyCheck;
      }),
    );
  });
  return data.checks.length;
}
