import type { AnyCheck, MeldungTyp, WartungArt, WartungDurch } from './types';

/** Texte gemaess Kontrollbuch (Seite «Kontrollen durch den Sprinklerwart») */
export const MELDUNG_TYP: Record<MeldungTyp, { label: string; formular: string }> = {
  ausserbetrieb: { label: 'Ausserbetriebsetzung der Anlage', formular: 'wurde mit VKF-Formular gemeldet' },
  inbetrieb: { label: 'Inbetriebsetzung der Anlage', formular: 'wurde mit VKF-Formular gemeldet' },
  ausloesung: { label: 'Auslösung der Anlage', formular: 'wurde mit rotem Formular gemeldet' },
};

export const WARTUNG_ART: Record<WartungArt, string> = {
  abnahme: 'Abnahme',
  kontrolle: 'Kontrolle',
  wartung: 'Wartung',
};

export const WARTUNG_DURCH: Record<WartungDurch, string> = {
  insp: 'Inspektionsstelle',
  firma: 'Sprinklerfirma',
  andere: 'Andere',
};

export const YEARLY_LABEL = 'Probealarm zur öffentlichen Feuermeldestelle';

/** Abweichungen fuer Jahres-, Meldungs- und Wartungseintraege */
export function otherDeviations(c: AnyCheck): string[] {
  if (c.kind === 'yearly') return c.probealarmOk === false ? [`${YEARLY_LABEL} nicht in Ordnung`] : [];
  return [];
}

/** Kurzer Titel eines Eintrags fuer Listen */
export function entryTitle(c: AnyCheck): string | null {
  if (c.kind === 'meldung') return MELDUNG_TYP[c.typ].label;
  if (c.kind === 'wartung') return `${WARTUNG_ART[c.art]} durch ${WARTUNG_DURCH[c.durch]}`;
  return null;
}
