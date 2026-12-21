import Dexie, { type Table, type Transaction } from 'dexie';
import type { Anlage, AnyCheck, Settings, Sollwert } from './types';
import { DEFAULT_ANLAGE, DEFAULT_SETTINGS, anlageLabel } from './defaults';

/** Alte Einstellungen (Version 1) hatten Sollwerte und Schieber global */
type LegacySettings = Partial<Settings> & {
  sollVor?: Sollwert;
  sollNach?: Sollwert;
  sollAbstroem?: Sollwert;
  schieber?: string[];
};

/** Erste Anlage aus den alten, globalen Einstellungen bauen */
export function anlageFromLegacy(s: LegacySettings | undefined): Omit<Anlage, 'id'> {
  return {
    ...DEFAULT_ANLAGE,
    sollVor: s?.sollVor ?? DEFAULT_ANLAGE.sollVor,
    sollNach: s?.sollNach ?? DEFAULT_ANLAGE.sollNach,
    sollAbstroem: s?.sollAbstroem ?? DEFAULT_ANLAGE.sollAbstroem,
    schieber: s?.schieber ?? DEFAULT_ANLAGE.schieber,
  };
}

function stripLegacy(s: LegacySettings): Settings {
  const { sollVor: _a, sollNach: _b, sollAbstroem: _c, schieber: _d, ...rest } = s;
  void _a; void _b; void _c; void _d;
  return { ...DEFAULT_SETTINGS, ...rest, id: 'main' };
}

export class SprinklerDB extends Dexie {
  checks!: Table<AnyCheck, number>;
  settings!: Table<Settings, string>;
  anlagen!: Table<Anlage, number>;
  constructor(name = 'sprinklerwart') {
    super(name);
    this.version(1).stores({
      checks: '++id, kind, datum, status',
      settings: 'id',
    });
    // Version 2: mehrere Anlagen
    this.version(2)
      .stores({
        checks: '++id, kind, datum, status, anlageId',
        settings: 'id',
        anlagen: '++id, sort',
      })
      .upgrade(async (tx: Transaction) => {
        const old = (await tx.table('settings').get('main')) as LegacySettings | undefined;
        const first = anlageFromLegacy(old);
        const id = (await tx.table('anlagen').add(first)) as number;
        await tx.table('checks').toCollection().modify((c: AnyCheck) => {
          c.anlageId = id;
          c.anlageName = anlageLabel(first);
        });
        if (old) await tx.table('settings').put(stripLegacy(old));
      });
    this.on('populate', (tx) => {
      void tx.table('anlagen').add({ ...DEFAULT_ANLAGE });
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

export async function listAnlagen(database: SprinklerDB = db): Promise<Anlage[]> {
  const all = await database.anlagen.toArray();
  return all.sort((a, b) => a.sort - b.sort || (a.id ?? 0) - (b.id ?? 0));
}

/** Sicherstellen, dass mindestens eine Anlage existiert */
export async function ensureAnlage(database: SprinklerDB = db): Promise<void> {
  if ((await database.anlagen.count()) === 0) await database.anlagen.add({ ...DEFAULT_ANLAGE });
}

export async function addAnlage(database: SprinklerDB = db): Promise<number> {
  const all = await listAnlagen(database);
  const last = all[all.length - 1];
  return database.anlagen.add({
    ...DEFAULT_ANLAGE,
    // Sollwerte der letzten Anlage als Vorlage uebernehmen
    sollVor: last?.sollVor ?? DEFAULT_ANLAGE.sollVor,
    sollNach: last?.sollNach ?? DEFAULT_ANLAGE.sollNach,
    sollAbstroem: last?.sollAbstroem ?? DEFAULT_ANLAGE.sollAbstroem,
    schieber: [...DEFAULT_ANLAGE.schieber],
    name: `Sprinkler ${all.length + 1}`,
    sort: (last?.sort ?? -1) + 1,
  });
}

export async function addCheck(c: AnyCheck): Promise<number> {
  const { id: _omit, ...rest } = c;
  void _omit;
  return db.checks.add(rest as AnyCheck);
}

export interface BackupFile {
  app: 'sprinklerwart';
  version: 1 | 2;
  exportedAt: string;
  settings: Settings;
  anlagen?: Anlage[];
  checks: AnyCheck[];
}

export async function exportBackup(database: SprinklerDB = db): Promise<BackupFile> {
  return {
    app: 'sprinklerwart',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS, ...((await database.settings.get('main')) ?? {}) },
    anlagen: await listAnlagen(database),
    checks: await database.checks.orderBy('datum').toArray(),
  };
}

export function validateBackup(data: unknown): data is BackupFile {
  if (!data || typeof data !== 'object') return false;
  const d = data as Record<string, unknown>;
  return d.app === 'sprinklerwart' && Array.isArray(d.checks) && typeof d.settings === 'object';
}

/** Ersetzt alle Daten durch das Backup (auch alte Sicherungen ohne Anlagen). */
export async function importBackup(data: BackupFile, database: SprinklerDB = db): Promise<number> {
  await database.transaction('rw', database.checks, database.settings, database.anlagen, async () => {
    await database.checks.clear();
    await database.settings.clear();
    await database.anlagen.clear();
    await database.settings.put(stripLegacy(data.settings as LegacySettings));

    const idMap = new Map<number, number>();
    let fallback: { id: number; label: string };
    if (data.anlagen && data.anlagen.length) {
      for (const a of data.anlagen) {
        const { id: oldId, ...rest } = a;
        const newId = await database.anlagen.add({ ...DEFAULT_ANLAGE, ...rest });
        if (oldId !== undefined) idMap.set(oldId, newId);
      }
      const first = data.anlagen[0];
      fallback = { id: idMap.get(first.id!) ?? [...idMap.values()][0], label: anlageLabel(first) };
    } else {
      const first = anlageFromLegacy(data.settings as LegacySettings);
      fallback = { id: await database.anlagen.add(first), label: anlageLabel(first) };
    }

    await database.checks.bulkAdd(
      data.checks.map((c) => {
        const { id: _omit, ...rest } = c;
        void _omit;
        const mapped = c.anlageId !== undefined ? idMap.get(c.anlageId) : undefined;
        return {
          ...rest,
          anlageId: mapped ?? fallback.id,
          anlageName: c.anlageName || fallback.label,
        } as AnyCheck;
      }),
    );
  });
  return data.checks.length;
}
