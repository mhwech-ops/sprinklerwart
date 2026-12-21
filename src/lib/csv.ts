import type { AnyCheck } from './types';
import { fmtDateTime } from './dates';
import { parseBar } from './validation';

const KIND_LABEL: Record<string, string> = {
  weekly: 'Wöchentliche Kontrolle',
  monthly: 'Monatliche Funktionskontrolle',
  lager: 'Lager-Check',
};
export const kindLabel = (k: string) => KIND_LABEL[k] ?? k;

export const STATUS_LABEL: Record<string, string> = {
  ok: 'OK',
  abweichung: 'Abweichung',
  abgebrochen: 'Abgebrochen',
};

function esc(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const num = (v: number | null | undefined) =>
  v === null || v === undefined || Number.isNaN(v) ? '' : String(v).replace('.', ',');

/** CSV mit Semikolon (Excel CH) */
export function checksToCsv(checks: AnyCheck[]): string {
  const header = [
    'ID', 'Datum', 'Art', 'Status', 'Name', 'Objekt',
    'Druck VOR (bar)', 'Druck NACH (bar)', 'Abströmdruck (bar)',
    'Dauer (min)', 'Timer-Neustarts', 'Abweichungen', 'Bemerkung',
  ];
  const rows = checks.map((c) => {
    let vor: number | null = null, nach: number | null = null, ab: number | null = null;
    let dauer = '', restarts = '';
    if (c.kind === 'weekly') {
      vor = c.druckVor; nach = c.druckNach;
    } else if (c.kind === 'monthly') {
      vor = parseBar(c.data.rueckDruckVor);
      nach = parseBar(c.data.rueckDruckNach);
      ab = parseBar(c.data.abstroemDruck);
      dauer = String(Math.round(c.dauerMs / 60000));
      restarts = String(c.data.timer?.restarts.length ?? 0);
    }
    return [
      c.id, fmtDateTime(c.datum), kindLabel(c.kind), STATUS_LABEL[c.status], c.name, c.objekt,
      num(vor), num(nach), num(ab), dauer, restarts, c.abweichungen.join(' | '), c.bemerkung,
    ].map(esc).join(';');
  });
  // BOM fuer Excel-Umlaute
  return '\uFEFF' + [header.join(';'), ...rows].join('\r\n');
}

export function downloadBlob(content: Blob | string, filename: string, mime: string) {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
