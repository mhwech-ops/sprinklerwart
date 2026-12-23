import { describe, expect, it } from 'vitest';
import { DEFAULT_ANLAGE } from './defaults';
import { canFinish, monthlyDeviations, newMonthlyData, openItems } from './monthly';
import { startTimer } from './timer';
import type { MonthlyData } from './types';

const S = { ...DEFAULT_ANLAGE, schieber: ['S1', 'S2'] };

function complete(): MonthlyData {
  const d = newMonthlyData(S, 'Tinu', 0);
  return {
    ...d,
    zeitWarnungBestaetigt: true,
    feuerwehrInformiert: true,
    feuerwehrInformiertAt: 1,
    timer: startTimer(600000, 2),
    schieber: d.schieber.map((s) => ({ ...s, bewegt: true, stoerung: true, offen: true, quittiert: true })),
    probealarmAusgeloest: true,
    alarmAngezeigt: true,
    alarmprobeventilGeschlossen: true,
    abstroemDruck: '9,3',
    hahnGeschlossen: true,
    rueckDruckVor: '9,5',
    rueckDruckNach: '13',
    schnueffelventil: true,
    testmodusBeendet: true,
    glykolBestaetigt: true,
    feuerwehrZurueck: true,
    endAnzeigenGruen: true,
    endKeineMemory: true,
    endSchieberOffen: true,
    endVentileGeschlossen: true,
    endDrueckeSoll: true,
    lagernutzungOk: true,
    lagerhoehenOk: true,
    unterschrift: 'data:image/png;base64,x',
  };
}

describe('Monatliche Pflichtschritte', () => {
  it('neue Kontrolle hat viele offene Punkte', () => {
    const open = openItems(newMonthlyData(S, 'Tinu', 0), S);
    expect(open).toContain('Feuerwehr / Alarmzentrale informiert');
    expect(open).toContain('Glykol-Bestätigung (kein Frischwasser eingespeist)');
    expect(open).toContain('Unterschrift');
    expect(canFinish(newMonthlyData(S, 'Tinu', 0), S)).toBe(false);
  });

  it('vollständig ausgefüllt → Abschluss möglich', () => {
    expect(openItems(complete(), S)).toEqual([]);
    expect(canFinish(complete(), S)).toBe(true);
  });

  it('Name und Schieber der Anlage werden vorbelegt', () => {
    expect(newMonthlyData(S, 'Tinu', 0).name).toBe('Tinu');
    expect(newMonthlyData(S, 'Tinu', 0).schieber.map((x) => x.name)).toEqual(['S1', 'S2']);
  });

  it.each([
    ['feuerwehrInformiert', 'Feuerwehr / Alarmzentrale informiert'],
    ['glykolBestaetigt', 'Glykol-Bestätigung (kein Frischwasser eingespeist)'],
    ['feuerwehrZurueck', 'Feuerwehr zurückgemeldet'],
    ['testmodusBeendet', 'Memory quittiert, Testmodus beendet'],
    ['schnueffelventil', 'Schnüffelventil bedient'],
    ['hahnGeschlossen', '2-Zoll-Hahn wieder geschlossen'],
    ['endAnzeigenGruen', 'Endkontrolle: alle Anzeigen GRÜN'],
  ] as const)('fehlendes %s blockiert', (key, label) => {
    const d = { ...complete(), [key]: false };
    expect(openItems(d, S)).toEqual([label]);
    expect(canFinish(d, S)).toBe(false);
  });

  it('ohne Timer kein Abschluss', () => {
    expect(openItems({ ...complete(), timer: null }, S)).toEqual(['Testmodus gesetzt (Timer gestartet)']);
  });

  it('unvollständiger Schieber blockiert', () => {
    const d = complete();
    d.schieber[1] = { ...d.schieber[1], quittiert: false };
    expect(openItems(d, S)).toEqual(['Schieber «S2» vollständig geprüft']);
  });

  it('fehlender Abströmdruck blockiert', () => {
    expect(openItems({ ...complete(), abstroemDruck: '' }, S)).toEqual(['Abströmdruck eingegeben']);
  });

  it('Druck ausserhalb Soll: Meldung + Bemerkung statt Soll-Häkchen', () => {
    const d = { ...complete(), rueckDruckVor: '8,0', endDrueckeSoll: false };
    expect(monthlyDeviations(d, S)).toContain('Druck VOR Alarmventil ausserhalb Sollbereich');
    expect(openItems(d, S)).toEqual([
      'Abweichung an Vorgesetzten / Fachfirma gemeldet',
      'Bemerkung zur Abweichung',
    ]);
    expect(openItems({ ...d, abweichungGemeldet: true, bemerkung: 'Fachfirma informiert' }, S)).toEqual([]);
  });

  it('NACH nicht höher als VOR ist eine Abweichung', () => {
    const d = { ...complete(), rueckDruckVor: '9,8', rueckDruckNach: '9,6' };
    expect(monthlyDeviations(d, S)).toContain('Druck NACH ist nicht höher als Druck VOR');
  });
});

import { monthlySteps } from './monthly';
describe('Anlage ohne Glykol-System', () => {
  const OHNE = { ...S, glykol: false };
  it('Glykol-Bestätigung ist nicht Pflicht', () => {
    const d = { ...complete(), glykolBestaetigt: false };
    expect(openItems(d, OHNE)).toEqual([]);
    expect(canFinish(d, OHNE)).toBe(true);
  });
  it('mit Glykol bleibt sie Pflicht (auch alte Anlagen ohne Angabe)', () => {
    const d = { ...complete(), glykolBestaetigt: false };
    const { glykol: _g, ...alt } = S;
    void _g;
    expect(openItems(d, alt)).toEqual(['Glykol-Bestätigung (kein Frischwasser eingespeist)']);
  });
  it('Schritt C10 entfällt', () => {
    expect(monthlySteps(13, true)).toHaveLength(13);
    expect(monthlySteps(13, false)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13]);
  });
});

import { applyGlykol } from './defaults';
describe('Glykol-Schieber automatisch', () => {
  it('entfernt Glykol-Schieber bei Nein und ergaenzt bei Ja', () => {
    const off = applyGlykol({ ...DEFAULT_ANLAGE }, false);
    expect(off.glykol).toBe(false);
    expect(off.schieber).toEqual(['Hauptabsperrschieber', 'Schieber Alarmventil']);
    const on = applyGlykol(off, true);
    expect(on.schieber).toEqual(['Hauptabsperrschieber', 'Schieber Alarmventil', 'Schieber Glykol-Bereich']);
    expect(applyGlykol(on, true).schieber).toHaveLength(3);
  });
});

describe('Lager und bauliche Gegebenheiten (Kontrollbuch Pkt. 6 + 7)', () => {
  it('neue Kontrolle: beide Punkte offen', () => {
    const d = newMonthlyData(DEFAULT_ANLAGE, 'Tinu', 0);
    const open = openItems(d, DEFAULT_ANLAGE);
    expect(open).toContain('Lagernutzung / bauliche Gegebenheiten i.O./n.i.O.');
    expect(open).toContain('Lagerhöhen / Mindestabstände i.O./n.i.O.');
  });
  it('n.i.O. ist Abweichung', () => {
    const d = { ...newMonthlyData(DEFAULT_ANLAGE, 'Tinu', 0), lagernutzungOk: false, lagerhoehenOk: false };
    expect(monthlyDeviations(d, DEFAULT_ANLAGE)).toEqual(expect.arrayContaining([
      'Lagernutzung / bauliche Gegebenheiten nicht in Ordnung',
      'Lagerhöhen / Mindestabstände Lagergut zu Sprinkler nicht in Ordnung',
    ]));
  });
});
