import type { AnlageConfig } from './types';
import { checkRange, nachGreaterThanVor } from './validation';

export interface WeeklyInput {
  druckVor: number | null;
  druckNach: number | null;
  stellungOk: boolean | null;
  stellungBemerkung: string;
  glykolOk: boolean | null;
  /** false = Anlage ohne Glykol-System, Schritt 4 entfaellt */
  glykol?: boolean;
  /** Wasserstand Vorrats-/Zwischenbehaelter */
  wasserstandOk?: boolean | null;
  /** false = Anlage ohne Behaelter, Schritt 4 entfaellt */
  behaelter?: boolean;
  name: string;
  unterschrift: string;
}

export function weeklyDeviations(w: WeeklyInput, s: AnlageConfig): string[] {
  const out: string[] = [];
  const rv = checkRange(w.druckVor, s.sollVor);
  if (rv === 'low' || rv === 'high') out.push('Druck VOR Alarmventil ausserhalb Sollbereich');
  const rn = checkRange(w.druckNach, s.sollNach);
  if (rn === 'low' || rn === 'high') out.push('Druck NACH Alarmventil ausserhalb Sollbereich');
  if (nachGreaterThanVor(w.druckVor, w.druckNach) === false) out.push('Druck NACH ist nicht höher als Druck VOR');
  if (w.stellungOk === false) out.push('Stellungsanzeige(n) nicht grün');
  if (w.behaelter !== false && w.wasserstandOk === false) out.push('Wasserstand Vorrats-/Zwischenbehälter nicht in Ordnung');
  if (w.glykol !== false && w.glykolOk === false) out.push('Glykolstand nicht in Ordnung');
  return out;
}

/** Pflichtfelder pro Schritt (1-basiert). Leere Liste = Schritt erfuellt. */
export function weeklyStepMissing(step: number, w: WeeklyInput): string[] {
  const valid = (v: number | null) => v !== null && !Number.isNaN(v);
  switch (step) {
    case 1:
      return valid(w.druckVor) ? [] : ['Druck VOR Alarmventil'];
    case 2:
      return valid(w.druckNach) ? [] : ['Druck NACH Alarmventil'];
    case 3:
      if (w.stellungOk === null) return ['Stellungsanzeigen Ja/Nein'];
      if (w.stellungOk === false && w.stellungBemerkung.trim() === '') return ['Bemerkung zur Stellungsanzeige'];
      return [];
    case 4:
      if (w.behaelter === false) return [];
      return w.wasserstandOk === null || w.wasserstandOk === undefined ? ['Wasserstand Behälter i.O./n.i.O.'] : [];
    case 5:
      if (w.glykol === false) return [];
      return w.glykolOk === null ? ['Glykolstand Ja/Nein'] : [];
    case 6: {
      const m: string[] = [];
      if (w.name.trim() === '') m.push('Name');
      if (!w.unterschrift) m.push('Unterschrift');
      return m;
    }
    default:
      return [];
  }
}

export function weeklyAllMissing(w: WeeklyInput): string[] {
  return [1, 2, 3, 4, 5, 6].flatMap((s) => weeklyStepMissing(s, w));
}

/** Letzter Schritt (Abschluss & Unterschrift) */
export const WEEKLY_LAST = 6;

/** Sichtbare Schritte: 4 = Wasserstand Behaelter, 5 = Glykol, je nach Anlage */
export function weeklySteps(glykol: boolean, behaelter = true): number[] {
  return [1, 2, 3, 4, 5, 6].filter((n) => (n !== 4 || behaelter) && (n !== 5 || glykol));
}
