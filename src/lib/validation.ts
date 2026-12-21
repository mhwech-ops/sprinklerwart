import type { Sollwert } from './types';

export type RangeResult = 'empty' | 'invalid' | 'low' | 'high' | 'ok';

/** Liest eine Zahl wie "9,5" oder "9.5". Leere Eingabe → null, ungueltig → NaN. */
export function parseBar(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN;
  const s = input.trim().replace(',', '.');
  if (s === '') return null;
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

export function checkRange(value: number | null, soll: Sollwert): RangeResult {
  if (value === null) return 'empty';
  if (Number.isNaN(value)) return 'invalid';
  // kleine Toleranz gegen Rundungsfehler
  const eps = 1e-9;
  if (value < soll.min - eps) return 'low';
  if (value > soll.max + eps) return 'high';
  return 'ok';
}

/** Druck NACH Alarmventil muss hoeher sein als Druck VOR. */
export function nachGreaterThanVor(vor: number | null, nach: number | null): boolean | null {
  if (vor === null || nach === null || Number.isNaN(vor) || Number.isNaN(nach)) return null;
  return nach > vor;
}

/** Zahl mit Dezimalkomma, 1–2 Nachkommastellen (wie im Kontrollbuch: 9,5 bar) */
export function fmtNum(n: number): string {
  const r = Math.round(n * 100) / 100;
  const str = Number.isInteger(r * 10) ? r.toFixed(1) : r.toFixed(2);
  return str.replace('.', ',');
}

export function formatBar(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '–';
  return fmtNum(v) + ' bar';
}

export function formatRange(s: Sollwert): string {
  return `${fmtNum(s.min)} – ${fmtNum(s.max)} bar`;
}

export function rangeMessage(r: RangeResult, soll: Sollwert): string {
  switch (r) {
    case 'ok':
      return `Im Sollbereich (${formatRange(soll)})`;
    case 'low':
      return `Zu tief! Soll ${formatRange(soll)}`;
    case 'high':
      return `Zu hoch! Soll ${formatRange(soll)}`;
    case 'invalid':
      return 'Bitte eine gültige Zahl eingeben';
    default:
      return `Soll ${soll.label} (${formatRange(soll)})`;
  }
}

/**
 * Zeitpunkt fuer die monatliche Kontrolle pruefen.
 * Warnung: Freitag ab 12:00 sowie Samstag/Sonntag.
 */
export function isUnfavourableTime(d: Date): boolean {
  const day = d.getDay(); // 0 = So, 5 = Fr, 6 = Sa
  if (day === 0 || day === 6) return true;
  if (day === 5 && d.getHours() >= 12) return true;
  return false;
}

/** Ideal: Di–Do vormittags */
export function isIdealTime(d: Date): boolean {
  const day = d.getDay();
  return day >= 2 && day <= 4 && d.getHours() < 12;
}
