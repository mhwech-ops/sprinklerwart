import type { AnlageConfig, AnyCheck, MonthlyCheck } from './types';
import { weeklyDeviations } from './weekly';
import { monthlyDeviations } from './monthly';
import { fmtNum } from './validation';
import { otherDeviations } from './kontrollbuch';

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO -> Wert fuer <input type="datetime-local"> (lokale Zeit) */
export function toLocalInput(iso: string | number): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Wert aus <input type="datetime-local"> -> ISO, null wenn ungueltig */
export function fromLocalInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Zahl -> Eingabetext mit Dezimalkomma */
export const barText = (v: number | null) => (v === null || Number.isNaN(v) ? '' : fmtNum(v));

function cfgOf(c: AnyCheck): AnlageConfig | null {
  if (c.kind !== 'weekly' && c.kind !== 'monthly') return null;
  return { ...c.sollwerte, schieber: [], glykol: c.glykol, behaelter: c.kind === 'weekly' ? c.behaelter : undefined };
}

/** Status und Abweichungen nach einer Bearbeitung neu berechnen. "Abgebrochen" bleibt. */
export function recompute<T extends AnyCheck>(c: T): T {
  let abw: string[];
  if (c.kind === 'weekly') {
    abw = weeklyDeviations(c, cfgOf(c)!);
  } else if (c.kind === 'monthly') {
    abw = monthlyDeviations(c.data, cfgOf(c)!);
  } else if (c.kind === 'lager') {
    abw = c.punkte.filter((p) => p.ok === false).map((p) => `${p.label} – ${p.ort}`);
  } else {
    abw = otherDeviations(c);
  }
  const status = c.status === 'abgebrochen' ? 'abgebrochen' : abw.length ? 'abweichung' : 'ok';
  return { ...c, abweichungen: abw, status };
}

/** Monatskontrolle: alle Zeitstempel mit dem Datum verschieben, damit Ablauf/Dauer stimmen. */
export function shiftMonthly(c: MonthlyCheck, newIso: string): MonthlyCheck {
  const delta = new Date(newIso).getTime() - new Date(c.datum).getTime();
  if (!delta) return c;
  const sh = (t: number | null) => (t === null ? null : t + delta);
  const d = c.data;
  return {
    ...c,
    datum: newIso,
    endeAt: c.endeAt + delta,
    data: {
      ...d,
      startedAt: d.startedAt + delta,
      feuerwehrInformiertAt: sh(d.feuerwehrInformiertAt),
      testmodusBeendetAt: sh(d.testmodusBeendetAt),
      feuerwehrZurueckAt: sh(d.feuerwehrZurueckAt),
      timer: d.timer && {
        ...d.timer,
        startedAt: d.timer.startedAt + delta,
        firstStartedAt: d.timer.firstStartedAt + delta,
        restarts: d.timer.restarts.map((r) => r + delta),
        stoppedAt: sh(d.timer.stoppedAt),
      },
    },
  };
}

type Field = [label: string, get: (c: AnyCheck) => unknown];
const BASE: Field[] = [
  ['Datum / Uhrzeit', (c) => c.datum],
  ['Anlage', (c) => c.anlageId],
  ['Name', (c) => c.name],
  ['Bemerkung', (c) => c.bemerkung],
  ['Unterschrift', (c) => c.unterschrift],
];
const W = (f: (c: Extract<AnyCheck, { kind: 'weekly' }>) => unknown) => (c: AnyCheck) => (c.kind === 'weekly' ? f(c) : null);
const M = (f: (c: MonthlyCheck) => unknown) => (c: AnyCheck) => (c.kind === 'monthly' ? f(c) : null);
const L = (f: (c: Extract<AnyCheck, { kind: 'lager' }>) => unknown) => (c: AnyCheck) => (c.kind === 'lager' ? f(c) : null);
const FIELDS: Field[] = [
  ...BASE,
  ['Druck VOR', W((c) => c.druckVor)],
  ['Druck NACH', W((c) => c.druckNach)],
  ['Stellungsanzeigen', W((c) => [c.stellungOk, c.stellungBemerkung])],
  ['Glykolstand', W((c) => c.glykolOk)],
  ['Wasserstand Behälter', W((c) => c.wasserstandOk)],
  ['Schieber', M((c) => c.data.schieber)],
  ['Probealarm', M((c) => [c.data.alarmAngezeigt, c.data.alarmprobeventilGeschlossen])],
  ['Abströmdruck', M((c) => c.data.abstroemDruck)],
  ['2-Zoll-Hahn', M((c) => c.data.hahnGeschlossen)],
  ['Druck VOR', M((c) => c.data.rueckDruckVor)],
  ['Druck NACH', M((c) => c.data.rueckDruckNach)],
  ['Schnüffelventil', M((c) => c.data.schnueffelventil)],
  ['Glykol', M((c) => c.data.glykolBestaetigt)],
  ['Lagernutzung', M((c) => c.data.lagernutzungOk)],
  ['Lagerhöhen / Abstände', M((c) => c.data.lagerhoehenOk)],
  ['Endkontrolle', M((c) => [c.data.endAnzeigenGruen, c.data.endKeineMemory, c.data.endSchieberOffen, c.data.endVentileGeschlossen])],
  ['Lager-Punkte', L((c) => c.punkte.map((p) => [p.ok, p.ort, p.bemerkung, p.foto]))],
  ['Probealarm Feuermeldestelle', (c) => (c.kind === 'yearly' ? c.probealarmOk : null)],
  ['Meldung', (c) => (c.kind === 'meldung' ? [c.typ, c.gemeldetAm] : null)],
  ['Art / Durch', (c) => (c.kind === 'wartung' ? [c.art, c.durch] : null)],
];

/** Liste der geaenderten Felder (Klartext, ohne Doppelte) */
export function changedFields(before: AnyCheck, after: AnyCheck): string[] {
  const out: string[] = [];
  for (const [label, get] of FIELDS) {
    if (JSON.stringify(get(before)) !== JSON.stringify(get(after)) && !out.includes(label)) out.push(label);
  }
  return out;
}

const TOLERANZ_MS = 10 * 60000;

/** Fehlertext fuer ein manuell gewaehltes Datum, '' = in Ordnung. null = automatisch (jetzt). */
export function checkDateError(v: string | null, now: number = Date.now()): string {
  if (v === null) return '';
  const iso = fromLocalInput(v);
  if (!iso) return 'Datum / Uhrzeit ungültig.';
  if (new Date(iso).getTime() > now + 5 * 60000) return 'Datum liegt in der Zukunft.';
  return '';
}

/** Gewaehltes Datum uebernehmen. Weicht es deutlich von jetzt ab, gilt die Kontrolle als nachgetragen. */
export function applyCheckDate<T extends AnyCheck>(c: T, chosen: string | null, now: number = Date.now()): T {
  const iso = chosen === null ? null : fromLocalInput(chosen);
  if (!iso || Math.abs(new Date(iso).getTime() - now) <= TOLERANZ_MS) return c;
  const moved = c.kind === 'monthly' ? (shiftMonthly(c, iso) as T) : { ...c, datum: iso };
  return { ...moved, nachgetragenAm: new Date(now).toISOString() };
}
