import { describe, expect, it } from 'vitest';
import { DEFAULT_ANLAGE, DEFAULT_SETTINGS } from './defaults';
import { newMonthlyData } from './monthly';
import { kontrollbuchPdf } from './kontrollbuchPdf';
import type { AnyCheck } from './types';

const sollwerte = { sollVor: DEFAULT_ANLAGE.sollVor, sollNach: DEFAULT_ANLAGE.sollNach, sollAbstroem: DEFAULT_ANLAGE.sollAbstroem };
const base = { status: 'ok' as const, abweichungen: [] as string[], bemerkung: '', unterschrift: '', objekt: 'Bauhaus', anlageId: 1, anlageName: 'Sprinkler 1 (Ladenlokal)', name: 'Tinu' };

function sample(): AnyCheck[] {
  const weeks: AnyCheck[] = [1, 8, 15, 22].map((d, i) => ({
    ...base, kind: 'weekly', datum: `2026-12-${String(d).padStart(2, '0')}T08:00:00.000Z`,
    druckVor: i === 2 ? 8.4 : 9.5, druckNach: 13.1, stellungOk: true, stellungBemerkung: '', glykolOk: true, wasserstandOk: i !== 3,
    sollwerte, ...(i === 2 ? { status: 'abweichung' as const, abweichungen: ['Druck VOR Alarmventil ausserhalb Sollbereich'] } : {}),
  }));
  const data = { ...newMonthlyData(DEFAULT_ANLAGE, 'Tinu', Date.parse('2026-12-04T07:00:00Z')), alarmAngezeigt: true, abstroemDruck: '9,3', lagernutzungOk: true, lagerhoehenOk: false };
  data.schieber = data.schieber.map((s) => ({ ...s, bewegt: true, stoerung: true, offen: true, quittiert: true }));
  return [
    ...weeks,
    { ...base, kind: 'monthly', datum: '2026-12-04T07:40:00.000Z', data, endeAt: 0, dauerMs: 0, sollwerte, status: 'abweichung', abweichungen: ['Lagerhöhen / Mindestabstände Lagergut zu Sprinkler nicht in Ordnung'] },
    { ...base, kind: 'yearly', datum: '2026-12-10T09:00:00.000Z', probealarmOk: true },
    { ...base, kind: 'meldung', datum: '2026-12-12T11:00:00.000Z', gemeldetAm: '2026-12-12T11:00:00.000Z', typ: 'ausserbetrieb', bemerkung: 'Umbau Gang 4' },
    { ...base, kind: 'meldung', datum: '2026-12-13T11:00:00.000Z', gemeldetAm: '2026-12-13T11:00:00.000Z', typ: 'inbetrieb' },
    { ...base, kind: 'wartung', datum: '2026-12-18T11:00:00.000Z', art: 'wartung', durch: 'firma', name: 'Muster Sprinkler AG' },
  ];
}

describe('Kontrollbuch-Seite PDF', () => {
  it('erstellt je Anlage eine Seite', () => {
    const doc = kontrollbuchPdf(sample(), '2026-12', { ...DEFAULT_SETTINGS, objekt: 'Bauhaus', standort: 'Niederwangen' }, [{ id: 1, name: 'Sprinkler 1 (Ladenlokal)' }, { id: 2, name: 'Sprinkler 2' }]);
    expect(doc.getNumberOfPages()).toBe(2);
  });
});
