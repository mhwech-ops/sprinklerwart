import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  objekt: '',
  standort: '',
  sprinklerwart: '',
  stellvertretung: '',
  telFeuerwehr: '',
  telFachfirma: '',
  telVorgesetzter: '',
  sollVor: { label: 'ca. 9,5 bar', min: 9.0, max: 10.0 },
  sollNach: { label: '12 – 14,4 bar', min: 12.0, max: 14.4 },
  sollAbstroem: { label: 'Abfall auf ca. 9,3 bar', min: 9.0, max: 9.6 },
  schieber: ['Hauptabsperrschieber', 'Schieber Alarmventil', 'Schieber Glykol-Bereich'],
  timerMinuten: 10,
};

export const NOTRUF_FEUERWEHR = '118';
export const NOTRUF_EURO = '112';

export const LAGER_PUNKTE = [
  { key: 'abstand', label: 'Mind. 50 cm frei unter den Sprinklerköpfen' },
  { key: 'fluchtwege', label: 'Fluchtwege und Notausgänge frei' },
  { key: 'koepfe', label: 'Sprinklerköpfe nicht beschädigt, abgedeckt oder überstrichen' },
] as const;
