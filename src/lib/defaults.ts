import type { Anlage, Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  objekt: '',
  standort: '',
  sprinklerwart: '',
  stellvertretung: '',
  telFeuerwehr: '',
  telFachfirma: '',
  telVorgesetzter: '',
  timerMinuten: 10,
};

export const DEFAULT_ANLAGE: Omit<Anlage, 'id'> = {
  name: 'Sprinkler 1',
  bereich: '',
  sort: 0,
  sollVor: { label: 'ca. 9,5 bar', min: 9.0, max: 10.0 },
  sollNach: { label: '12 – 14,4 bar', min: 12.0, max: 14.4 },
  sollAbstroem: { label: 'Abfall auf ca. 9,3 bar', min: 9.0, max: 9.6 },
  schieber: ['Hauptabsperrschieber', 'Schieber Alarmventil', 'Schieber Glykol-Bereich'],
  glykol: true,
};

/** Glykol-System vorhanden? Alte Anlagen ohne Angabe: ja */
export function hasGlykol(a: { glykol?: boolean } | undefined | null): boolean {
  return a?.glykol !== false;
}

/** Vorrats- oder Zwischenbehaelter vorhanden? Fehlt der Wert (alte Daten), gilt: ja */
export function hasBehaelter(a: { behaelter?: boolean } | undefined | null): boolean {
  return a?.behaelter !== false;
}

export const GLYKOL_SCHIEBER = 'Schieber Glykol-Bereich';
const isGlykolSchieber = (x: string) => /glykol/i.test(x);

/** Glykol ein/aus: Glykol-Schieber automatisch entfernen bzw. wieder ergaenzen. */
export function applyGlykol<T extends { glykol?: boolean; schieber: string[] }>(a: T, glykol: boolean): T {
  if (!glykol) return { ...a, glykol, schieber: a.schieber.filter((x) => !isGlykolSchieber(x)) };
  const schieber = a.schieber.some(isGlykolSchieber) ? a.schieber : [...a.schieber, GLYKOL_SCHIEBER];
  return { ...a, glykol, schieber };
}

export function anlageLabel(a: Pick<Anlage, 'name' | 'bereich'> | undefined | null): string {
  if (!a) return '';
  return a.bereich.trim() ? `${a.name} (${a.bereich.trim()})` : a.name;
}

export const NOTRUF_FEUERWEHR = '118';
export const NOTRUF_EURO = '112';

export const LAGER_PUNKTE = [
  { key: 'abstand', label: 'Mind. 50 cm frei unter den Sprinklerköpfen' },
  { key: 'fluchtwege', label: 'Fluchtwege und Notausgänge frei' },
  { key: 'koepfe', label: 'Sprinklerköpfe nicht beschädigt, abgedeckt oder überstrichen' },
] as const;
