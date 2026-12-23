export interface Sollwert {
  /** Anzeige-Text, z.B. "ca. 9,5 bar" */
  label: string;
  min: number;
  max: number;
}

/** Technische Werte einer Anlage (Sollwerte, Schieber) */
export interface AnlageConfig {
  sollVor: Sollwert;
  sollNach: Sollwert;
  sollAbstroem: Sollwert;
  schieber: string[];
  /** Hat die Anlage ein Glykol-System (Frostschutz)? Fehlt der Wert (alte Daten), gilt: ja */
  glykol?: boolean;
  /** Hat die Anlage einen Vorrats- oder Zwischenbehaelter (Wasserstand)? Fehlt der Wert, gilt: ja */
  behaelter?: boolean;
}

/** Markierung auf einem Anlagen-Foto; x/y relativ (0..1), Nummer = Position + 1 */
export interface FotoPunkt {
  x: number;
  y: number;
  text: string;
}

export interface AnlageFoto {
  id: string;
  /** JPEG data URL (verkleinert) */
  bild: string;
  titel: string;
  punkte: FotoPunkt[];
}

export interface Anlage extends AnlageConfig {
  id?: number;
  /** z.B. "Sprinkler 1" */
  name: string;
  /** z.B. "Ladenlokal" */
  bereich: string;
  sort: number;
  /** Fotos mit beschrifteten Komponenten */
  fotos?: AnlageFoto[];
}

export interface Settings {
  id: 'main';
  objekt: string;
  standort: string;
  sprinklerwart: string;
  stellvertretung: string;
  telFeuerwehr: string;
  telFachfirma: string;
  telVorgesetzter: string;
  timerMinuten: number;
}

export type CheckKind = 'weekly' | 'monthly' | 'lager' | 'yearly' | 'meldung' | 'wartung';
export type CheckStatus = 'ok' | 'abweichung' | 'abgebrochen';

export interface SollwertSnapshot {
  sollVor: Sollwert;
  sollNach: Sollwert;
  sollAbstroem: Sollwert;
}

interface BaseCheck {
  id?: number;
  kind: CheckKind;
  /** ISO-Zeitpunkt des Abschlusses */
  datum: string;
  name: string;
  status: CheckStatus;
  abweichungen: string[];
  bemerkung: string;
  unterschrift: string; // PNG data URL
  objekt: string;
  anlageId: number;
  /** Name der Anlage zum Zeitpunkt der Kontrolle, z.B. "Sprinkler 1 (Ladenlokal)" */
  anlageName: string;
  /** Glykol-System zum Zeitpunkt der Kontrolle (fehlt bei alten Daten = ja) */
  glykol?: boolean;
  /** Gesetzt, wenn die Kontrolle mit abweichendem Datum nachgetragen wurde: Zeitpunkt der Erfassung */
  nachgetragenAm?: string;
  /** Protokoll manueller Aenderungen nach dem Speichern */
  aenderungen?: Aenderung[];
}

export interface Aenderung {
  /** ISO-Zeitpunkt der Aenderung */
  at: string;
  /** Geaenderte Felder (Klartext) */
  felder: string[];
}

export interface WeeklyCheck extends BaseCheck {
  kind: 'weekly';
  druckVor: number | null;
  druckNach: number | null;
  stellungOk: boolean | null;
  stellungBemerkung: string;
  glykolOk: boolean | null;
  /** Wasserstand Vorrats-/Zwischenbehaelter i.O. (fehlt bei alten Daten) */
  wasserstandOk?: boolean | null;
  /** Anlage hatte einen Behaelter (fehlt = ja) */
  behaelter?: boolean;
  sollwerte: SollwertSnapshot;
}

export interface SchieberCheck {
  name: string;
  bewegt: boolean;
  stoerung: boolean;
  offen: boolean;
  quittiert: boolean;
}

export interface TimerState {
  startedAt: number; // epoch ms (letzter Start)
  durationMs: number;
  firstStartedAt: number;
  restarts: number[]; // epoch ms der Neustarts
  stoppedAt: number | null;
}

export interface MonthlyData {
  startedAt: number;
  zeitWarnungBestaetigt: boolean;
  feuerwehrInformiert: boolean;
  feuerwehrInformiertAt: number | null;
  timer: TimerState | null;
  schieber: SchieberCheck[];
  probealarmAusgeloest: boolean;
  alarmAngezeigt: boolean | null;
  alarmprobeventilGeschlossen: boolean;
  abstroemDruck: string;
  hahnGeschlossen: boolean;
  rueckDruckVor: string;
  rueckDruckNach: string;
  schnueffelventil: boolean;
  testmodusBeendet: boolean;
  testmodusBeendetAt: number | null;
  glykolBestaetigt: boolean;
  feuerwehrZurueck: boolean;
  feuerwehrZurueckAt: number | null;
  endAnzeigenGruen: boolean;
  endKeineMemory: boolean;
  endSchieberOffen: boolean;
  endVentileGeschlossen: boolean;
  endDrueckeSoll: boolean;
  /** Pkt. 6 Kontrollbuch: Lagernutzung, bauliche Gegebenheiten i.O. */
  lagernutzungOk?: boolean | null;
  /** Pkt. 7 Kontrollbuch: zulaessige Lagerhoehen und Mindestabstaende Lagergut zu Sprinkler i.O. */
  lagerhoehenOk?: boolean | null;
  abweichungGemeldet: boolean;
  bemerkung: string;
  name: string;
  unterschrift: string;
}

export interface MonthlyCheck extends BaseCheck {
  kind: 'monthly';
  data: MonthlyData;
  endeAt: number;
  dauerMs: number;
  sollwerte: SollwertSnapshot;
}

export interface LagerPunkt {
  key: string;
  label: string;
  ok: boolean | null;
  foto: string; // JPEG data URL
  ort: string;
  bemerkung: string;
}

export interface LagerCheck extends BaseCheck {
  kind: 'lager';
  punkte: LagerPunkt[];
}

/** Jaehrliche Kontrolle: Probealarm zur oeffentlichen Feuermeldestelle */
export interface YearlyCheck extends BaseCheck {
  kind: 'yearly';
  probealarmOk: boolean | null;
}

export type MeldungTyp = 'ausserbetrieb' | 'inbetrieb' | 'ausloesung';
/** Meldung (datum = Ereignis am) */
export interface MeldungCheck extends BaseCheck {
  kind: 'meldung';
  typ: MeldungTyp;
  /** ISO-Datum, an dem gemeldet wurde */
  gemeldetAm: string;
}

export type WartungArt = 'abnahme' | 'kontrolle' | 'wartung';
export type WartungDurch = 'insp' | 'firma' | 'andere';
/** Abnahme / Kontrolle / Wartung durch Dritte (name = Name der Person / Firma) */
export interface WartungCheck extends BaseCheck {
  kind: 'wartung';
  art: WartungArt;
  durch: WartungDurch;
}

export type AnyCheck = WeeklyCheck | MonthlyCheck | LagerCheck | YearlyCheck | MeldungCheck | WartungCheck;
