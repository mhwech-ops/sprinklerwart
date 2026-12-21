import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { SprinklerDB, addAnlage, ensureAnlage, exportBackup, importBackup, listAnlagen, type BackupFile } from './db';

let n = 0;
const fresh = () => `test-${Date.now()}-${n++}`;
const open: Dexie[] = [];
afterEach(async () => {
  for (const d of open.splice(0)) {
    d.close();
    await Dexie.delete(d.name);
  }
});

describe('Mehrere Anlagen – Datenbank', () => {
  it('neue Datenbank hat automatisch «Sprinkler 1»', async () => {
    const db = new SprinklerDB(fresh());
    open.push(db);
    await db.open();
    await ensureAnlage(db);
    const a = await listAnlagen(db);
    expect(a.map((x) => x.name)).toEqual(['Sprinkler 1']);
  });

  it('neue Anlagen werden durchnummeriert', async () => {
    const db = new SprinklerDB(fresh());
    open.push(db);
    await db.open();
    await ensureAnlage(db);
    await addAnlage(db);
    await addAnlage(db);
    expect((await listAnlagen(db)).map((x) => x.name)).toEqual(['Sprinkler 1', 'Sprinkler 2', 'Sprinkler 3']);
  });

  it('Update von Version 1: bestehende Kontrollen und Sollwerte gehen an «Sprinkler 1»', async () => {
    const name = fresh();
    // alte App (Version 1) simulieren
    const v1 = new Dexie(name);
    v1.version(1).stores({ checks: '++id, kind, datum, status', settings: 'id' });
    await v1.open();
    await v1.table('settings').put({
      id: 'main', objekt: 'Lager', sprinklerwart: 'Tinu', schieber: ['A', 'B'],
      sollVor: { label: 'x', min: 8, max: 9 }, sollNach: { label: 'y', min: 11, max: 13 }, sollAbstroem: { label: 'z', min: 8, max: 8.5 },
    });
    await v1.table('checks').bulkAdd([
      { kind: 'weekly', datum: '2026-12-01T08:00:00Z', status: 'ok' },
      { kind: 'monthly', datum: '2026-12-02T08:00:00Z', status: 'ok' },
    ]);
    v1.close();

    const db = new SprinklerDB(name);
    open.push(db);
    await db.open();
    const anlagen = await listAnlagen(db);
    expect(anlagen).toHaveLength(1);
    expect(anlagen[0].name).toBe('Sprinkler 1');
    expect(anlagen[0].schieber).toEqual(['A', 'B']);
    expect(anlagen[0].sollVor.min).toBe(8);
    const checks = await db.checks.toArray();
    expect(checks.every((c) => c.anlageId === anlagen[0].id && c.anlageName === 'Sprinkler 1')).toBe(true);
    const s = (await db.settings.get('main')) as unknown as Record<string, unknown>;
    expect(s.objekt).toBe('Lager');
    expect(s.schieber).toBeUndefined();
  });

  it('Sicherung mit Anlagen: Export → Import behält die Zuordnung', async () => {
    const a = new SprinklerDB(fresh());
    open.push(a);
    await a.open();
    await ensureAnlage(a);
    const id2 = await addAnlage(a);
    await a.anlagen.update(id2, { bereich: 'Parkhaus' });
    await a.checks.add({ kind: 'weekly', datum: '2026-12-03T08:00:00Z', status: 'ok', anlageId: id2, anlageName: 'Sprinkler 2 (Parkhaus)' } as never);
    const backup = await exportBackup(a);
    expect(backup.version).toBe(2);

    const b = new SprinklerDB(fresh());
    open.push(b);
    await b.open();
    await ensureAnlage(b);
    await importBackup(JSON.parse(JSON.stringify(backup)), b);
    const anlagen = await listAnlagen(b);
    expect(anlagen.map((x) => x.name)).toEqual(['Sprinkler 1', 'Sprinkler 2']);
    const [c] = await b.checks.toArray();
    expect(c.anlageId).toBe(anlagen[1].id);
    expect(c.anlageName).toBe('Sprinkler 2 (Parkhaus)');
  });

  it('alte Sicherung (Version 1, ohne Anlagen) lässt sich einlesen', async () => {
    const b = new SprinklerDB(fresh());
    open.push(b);
    await b.open();
    const old: BackupFile = {
      app: 'sprinklerwart', version: 1, exportedAt: '2026-12-01T00:00:00Z',
      settings: { id: 'main', schieber: ['X'] } as never,
      checks: [{ kind: 'weekly', datum: '2026-12-01T08:00:00Z', status: 'ok' } as never],
    };
    await importBackup(old, b);
    const anlagen = await listAnlagen(b);
    expect(anlagen).toHaveLength(1);
    expect(anlagen[0].schieber).toEqual(['X']);
    const [c] = await b.checks.toArray();
    expect(c.anlageId).toBe(anlagen[0].id);
    expect(c.anlageName).toBe('Sprinkler 1');
  });
});
