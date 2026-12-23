import { describe, expect, it } from 'vitest';
import { checkRange, isUnfavourableTime, nachGreaterThanVor, parseBar } from './validation';
import { DEFAULT_ANLAGE } from './defaults';
import { weeklyDeviations, weeklyStepMissing, type WeeklyInput } from './weekly';

const S = DEFAULT_ANLAGE;

describe('parseBar', () => {
  it('liest Komma und Punkt', () => {
    expect(parseBar('9,5')).toBe(9.5);
    expect(parseBar('12.4')).toBe(12.4);
    expect(parseBar(' 10 ')).toBe(10);
  });
  it('leer → null, Unsinn → NaN', () => {
    expect(parseBar('')).toBeNull();
    expect(parseBar(null)).toBeNull();
    expect(parseBar('abc')).toBeNaN();
    expect(parseBar('9,5,1')).toBeNaN();
  });
});

describe('checkRange (Sollwerte)', () => {
  it('Druck VOR 9,0 – 10,0 bar', () => {
    expect(checkRange(9.5, S.sollVor)).toBe('ok');
    expect(checkRange(9.0, S.sollVor)).toBe('ok');
    expect(checkRange(10.0, S.sollVor)).toBe('ok');
    expect(checkRange(8.9, S.sollVor)).toBe('low');
    expect(checkRange(10.1, S.sollVor)).toBe('high');
  });
  it('Druck NACH 12,0 – 14,4 bar', () => {
    expect(checkRange(12, S.sollNach)).toBe('ok');
    expect(checkRange(14.4, S.sollNach)).toBe('ok');
    expect(checkRange(14.5, S.sollNach)).toBe('high');
    expect(checkRange(11.9, S.sollNach)).toBe('low');
  });
  it('Abströmung 9,0 – 9,6 bar', () => {
    expect(checkRange(9.3, S.sollAbstroem)).toBe('ok');
    expect(checkRange(8.5, S.sollAbstroem)).toBe('low');
  });
  it('leer und ungültig', () => {
    expect(checkRange(null, S.sollVor)).toBe('empty');
    expect(checkRange(NaN, S.sollVor)).toBe('invalid');
  });
  it('geänderte Sollwerte werden verwendet', () => {
    expect(checkRange(11, { label: '', min: 10.5, max: 11.5 })).toBe('ok');
  });
});

describe('NACH > VOR', () => {
  it('prüft die Reihenfolge', () => {
    expect(nachGreaterThanVor(9.5, 13)).toBe(true);
    expect(nachGreaterThanVor(9.5, 9.5)).toBe(false);
    expect(nachGreaterThanVor(10, 9)).toBe(false);
    expect(nachGreaterThanVor(null, 9)).toBeNull();
  });
});

describe('Zeitpunkt-Warnung', () => {
  // 2026-12-15 ist ein Dienstag
  it('Di vormittag ist ok', () => expect(isUnfavourableTime(new Date(2026, 11, 15, 9, 0))).toBe(false));
  it('Fr 11:59 ok, Fr 12:00 Warnung', () => {
    expect(isUnfavourableTime(new Date(2026, 11, 18, 11, 59))).toBe(false);
    expect(isUnfavourableTime(new Date(2026, 11, 18, 12, 0))).toBe(true);
  });
  it('Wochenende Warnung', () => {
    expect(isUnfavourableTime(new Date(2026, 11, 19, 9, 0))).toBe(true);
    expect(isUnfavourableTime(new Date(2026, 11, 20, 9, 0))).toBe(true);
  });
});

describe('Wöchentliche Kontrolle', () => {
  const base: WeeklyInput = {
    druckVor: 9.5, druckNach: 13, stellungOk: true, stellungBemerkung: '', glykolOk: true, name: 'Tinu', unterschrift: 'data:x',
  };
  it('alles im Soll → keine Abweichung', () => {
    expect(weeklyDeviations(base, S)).toEqual([]);
  });
  it('NACH nicht höher als VOR → Warnung', () => {
    const d = weeklyDeviations({ ...base, druckVor: 9.8, druckNach: 9.7 }, S);
    expect(d).toContain('Druck NACH ist nicht höher als Druck VOR');
  });
  it('Glykol Nein → Abweichung', () => {
    expect(weeklyDeviations({ ...base, glykolOk: false }, S)).toContain('Glykolstand nicht in Ordnung');
  });
  it('Stellung Nein verlangt Bemerkung', () => {
    expect(weeklyStepMissing(3, { ...base, stellungOk: false })).toEqual(['Bemerkung zur Stellungsanzeige']);
    expect(weeklyStepMissing(3, { ...base, stellungOk: false, stellungBemerkung: 'S2 rot' })).toEqual([]);
  });
  it('Name und Unterschrift Pflicht', () => {
    expect(weeklyStepMissing(6, { ...base, name: '', unterschrift: '' })).toEqual(['Name', 'Unterschrift']);
  });
});

import { formatBar, formatRange } from './validation';
describe('Formatierung', () => {
  it('Dezimalkomma', () => {
    expect(formatBar(9.5)).toBe('9,5 bar');
    expect(formatBar(12)).toBe('12,0 bar');
    expect(formatBar(9.25)).toBe('9,25 bar');
    expect(formatRange(DEFAULT_ANLAGE.sollNach)).toBe('12,0 – 14,4 bar');
  });
});

import { weeklySteps } from './weekly';
describe('Wöchentlich ohne Glykol-System', () => {
  const base: WeeklyInput = {
    druckVor: 9.5, druckNach: 13, stellungOk: true, stellungBemerkung: '', glykolOk: null, glykol: false, name: 'Tinu', unterschrift: 'data:x',
  };
  it('Glykol-Schritt 5 entfällt und ist nicht Pflicht', () => {
    expect(weeklySteps(false)).toEqual([1, 2, 3, 4, 6]);
    expect(weeklyStepMissing(5, base)).toEqual([]);
    expect(weeklyDeviations(base, S)).toEqual([]);
  });
  it('mit Glykol ist Schritt 5 Pflicht', () => {
    expect(weeklyStepMissing(5, { ...base, glykol: true })).toEqual(['Glykolstand Ja/Nein']);
  });
});

describe('Wasserstand Vorrats-/Zwischenbehälter (Kontrollbuch Pkt. 4)', () => {
  const base: WeeklyInput = {
    druckVor: 9.5, druckNach: 13, stellungOk: true, stellungBemerkung: '', glykolOk: true, name: 'Tinu', unterschrift: 'data:x',
  };
  it('ist Pflicht, n.i.O. ist Abweichung', () => {
    expect(weeklyStepMissing(4, base)).toEqual(['Wasserstand Behälter i.O./n.i.O.']);
    expect(weeklyStepMissing(4, { ...base, wasserstandOk: true })).toEqual([]);
    expect(weeklyDeviations({ ...base, wasserstandOk: false }, S)).toEqual(['Wasserstand Vorrats-/Zwischenbehälter nicht in Ordnung']);
  });
  it('ohne Behälter entfällt Schritt 4', () => {
    expect(weeklySteps(true, false)).toEqual([1, 2, 3, 5, 6]);
    expect(weeklyStepMissing(4, { ...base, behaelter: false })).toEqual([]);
  });
});
