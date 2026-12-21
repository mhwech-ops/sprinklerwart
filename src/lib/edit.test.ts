import { describe, expect, it } from 'vitest';
import { DEFAULT_ANLAGE } from './defaults';
import { newMonthlyData } from './monthly';
import { changedFields, fromLocalInput, recompute, shiftMonthly, toLocalInput } from './edit';
import type { MonthlyCheck, WeeklyCheck } from './types';

const sollwerte = { sollVor: DEFAULT_ANLAGE.sollVor, sollNach: DEFAULT_ANLAGE.sollNach, sollAbstroem: DEFAULT_ANLAGE.sollAbstroem };
const weekly: WeeklyCheck = {
  kind: 'weekly', datum: '2026-12-22T08:00:00.000Z', name: 'Tinu', status: 'ok', abweichungen: [], bemerkung: '',
  unterschrift: 'x', objekt: '', anlageId: 1, anlageName: 'Sprinkler 1', druckVor: 9.5, druckNach: 13,
  stellungOk: true, stellungBemerkung: '', glykolOk: true, sollwerte,
};

describe('Kontrolle bearbeiten', () => {
  it('Datum hin und zurueck', () => {
    const iso = fromLocalInput(toLocalInput(weekly.datum));
    expect(iso).toBe(weekly.datum);
    expect(fromLocalInput('kaputt')).toBeNull();
  });
  it('Status wird neu berechnet', () => {
    const r = recompute({ ...weekly, druckVor: 8 });
    expect(r.status).toBe('abweichung');
    expect(r.abweichungen).toContain('Druck VOR Alarmventil ausserhalb Sollbereich');
    expect(recompute(r.kind === 'weekly' ? { ...r, druckVor: 9.6 } : r).status).toBe('ok');
    expect(recompute({ ...weekly, status: 'abgebrochen' }).status).toBe('abgebrochen');
  });
  it('Geaenderte Felder', () => {
    expect(changedFields(weekly, { ...weekly, druckVor: 9.7, name: 'Bedri' })).toEqual(['Name', 'Druck VOR']);
    expect(changedFields(weekly, { ...weekly })).toEqual([]);
  });
  it('Monat: Zeitstempel werden mitverschoben', () => {
    const t = new Date('2026-12-22T08:00:00Z').getTime();
    const data = { ...newMonthlyData(DEFAULT_ANLAGE, 'Tinu', t), feuerwehrInformiertAt: t + 60000 };
    const m: MonthlyCheck = { ...weekly, kind: 'monthly', data, endeAt: t + 1800000, dauerMs: 1800000, datum: new Date(t + 1800000).toISOString() } as unknown as MonthlyCheck;
    const s = shiftMonthly(m, new Date(t + 1800000 - 86400000).toISOString());
    expect(s.data.startedAt).toBe(t - 86400000);
    expect(s.data.feuerwehrInformiertAt).toBe(t + 60000 - 86400000);
    expect(s.endeAt - s.data.startedAt).toBe(1800000);
  });
});

import { applyCheckDate, checkDateError } from './edit';
describe('Datum beim Erfassen', () => {
  const now = new Date('2026-12-22T08:05:00Z').getTime();
  it('ohne Auswahl oder knapp daneben: unveraendert', () => {
    expect(applyCheckDate(weekly, null, now)).toBe(weekly);
    expect(applyCheckDate(weekly, toLocalInput(now - 60000), now)).toBe(weekly);
  });
  it('anderes Datum: nachgetragen', () => {
    const r = applyCheckDate(weekly, toLocalInput('2026-12-20T07:00:00Z'), now);
    expect(r.datum).toBe('2026-12-20T07:00:00.000Z');
    expect(r.nachgetragenAm).toBe(new Date(now).toISOString());
  });
  it('Zukunft wird abgelehnt', () => {
    expect(checkDateError(toLocalInput(now + 3600000), now)).toMatch(/Zukunft/);
    expect(checkDateError(null, now)).toBe('');
  });
});
