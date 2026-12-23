import type { AnlageConfig, MonthlyData, SchieberCheck } from './types';
import { checkRange, nachGreaterThanVor, parseBar } from './validation';
import { hasGlykol } from './defaults';

export function newSchieberList(names: string[]): SchieberCheck[] {
  return names.map((name) => ({ name, bewegt: false, stoerung: false, offen: false, quittiert: false }));
}

export function newMonthlyData(anlage: AnlageConfig, name: string, now: number): MonthlyData {
  return {
    startedAt: now,
    zeitWarnungBestaetigt: false,
    feuerwehrInformiert: false,
    feuerwehrInformiertAt: null,
    timer: null,
    schieber: newSchieberList(anlage.schieber),
    probealarmAusgeloest: false,
    alarmAngezeigt: null,
    alarmprobeventilGeschlossen: false,
    abstroemDruck: '',
    hahnGeschlossen: false,
    rueckDruckVor: '',
    rueckDruckNach: '',
    schnueffelventil: false,
    testmodusBeendet: false,
    testmodusBeendetAt: null,
    glykolBestaetigt: false,
    feuerwehrZurueck: false,
    feuerwehrZurueckAt: null,
    endAnzeigenGruen: false,
    endKeineMemory: false,
    endSchieberOffen: false,
    endVentileGeschlossen: false,
    endDrueckeSoll: false,
    lagernutzungOk: null,
    lagerhoehenOk: null,
    abweichungGemeldet: false,
    bemerkung: '',
    name,
    unterschrift: '',
  };
}

export function schieberComplete(s: SchieberCheck): boolean {
  return s.bewegt && s.stoerung && s.offen && s.quittiert;
}

/** Abweichungen der gemessenen Werte (fuehren zu Status "Abweichung", blockieren aber nicht). */
export function monthlyDeviations(d: MonthlyData, settings: AnlageConfig): string[] {
  const out: string[] = [];
  const ab = parseBar(d.abstroemDruck);
  const vor = parseBar(d.rueckDruckVor);
  const nach = parseBar(d.rueckDruckNach);
  const rAb = checkRange(ab, settings.sollAbstroem);
  if (rAb === 'low' || rAb === 'high') out.push('Abströmdruck ausserhalb Sollbereich');
  const rVor = checkRange(vor, settings.sollVor);
  if (rVor === 'low' || rVor === 'high') out.push('Druck VOR Alarmventil ausserhalb Sollbereich');
  const rNach = checkRange(nach, settings.sollNach);
  if (rNach === 'low' || rNach === 'high') out.push('Druck NACH Alarmventil ausserhalb Sollbereich');
  if (nachGreaterThanVor(vor, nach) === false) out.push('Druck NACH ist nicht höher als Druck VOR');
  if (d.alarmAngezeigt === false) out.push('Probealarm: Alarm nicht angezeigt / Glocke nicht gehört');
  if (d.lagernutzungOk === false) out.push('Lagernutzung / bauliche Gegebenheiten nicht in Ordnung');
  if (d.lagerhoehenOk === false) out.push('Lagerhöhen / Mindestabstände Lagergut zu Sprinkler nicht in Ordnung');
  return out;
}

/** Liste aller noch offenen Pflichtpunkte. Leer = Abschluss moeglich. */
export function openItems(d: MonthlyData, settings: AnlageConfig): string[] {
  const open: string[] = [];
  if (!d.zeitWarnungBestaetigt) open.push('Zeitpunkt geprüft / bestätigt');
  if (!d.feuerwehrInformiert) open.push('Feuerwehr / Alarmzentrale informiert');
  if (!d.timer) open.push('Testmodus gesetzt (Timer gestartet)');

  d.schieber.forEach((s) => {
    if (!schieberComplete(s)) open.push(`Schieber «${s.name}» vollständig geprüft`);
  });

  if (!d.probealarmAusgeloest) open.push('Probealarm ausgelöst');
  if (d.alarmAngezeigt === null) open.push('Probealarm: Alarm angezeigt? (Ja/Nein)');
  if (!d.alarmprobeventilGeschlossen) open.push('Alarmprobeventil wieder geschlossen');

  const ab = parseBar(d.abstroemDruck);
  if (ab === null || Number.isNaN(ab)) open.push('Abströmdruck eingegeben');
  if (!d.hahnGeschlossen) open.push('2-Zoll-Hahn wieder geschlossen');

  const vor = parseBar(d.rueckDruckVor);
  const nach = parseBar(d.rueckDruckNach);
  if (vor === null || Number.isNaN(vor)) open.push('Druck VOR nach Rückstellung eingegeben');
  if (nach === null || Number.isNaN(nach)) open.push('Druck NACH nach Rückstellung eingegeben');

  if (!d.schnueffelventil) open.push('Schnüffelventil bedient');
  if (!d.testmodusBeendet) open.push('Memory quittiert, Testmodus beendet');
  if (hasGlykol(settings) && !d.glykolBestaetigt) open.push('Glykol-Bestätigung (kein Frischwasser eingespeist)');
  if (!d.feuerwehrZurueck) open.push('Feuerwehr zurückgemeldet');
  if (d.lagernutzungOk == null) open.push('Lagernutzung / bauliche Gegebenheiten i.O./n.i.O.');
  if (d.lagerhoehenOk == null) open.push('Lagerhöhen / Mindestabstände i.O./n.i.O.');

  if (!d.endAnzeigenGruen) open.push('Endkontrolle: alle Anzeigen GRÜN');
  if (!d.endKeineMemory) open.push('Endkontrolle: keine offenen Memory-Meldungen');
  if (!d.endSchieberOffen) open.push('Endkontrolle: alle Schieber offen');
  if (!d.endVentileGeschlossen) open.push('Endkontrolle: Alarmprobeventil und 2-Zoll-Hahn geschlossen');

  const devs = monthlyDeviations(d, settings);
  if (devs.length === 0) {
    if (!d.endDrueckeSoll) open.push('Endkontrolle: Drücke im Sollbereich');
  } else {
    // Bei Abweichung: muss gemeldet und begruendet werden
    if (!d.abweichungGemeldet) open.push('Abweichung an Vorgesetzten / Fachfirma gemeldet');
    if (d.bemerkung.trim() === '') open.push('Bemerkung zur Abweichung');
  }

  if (d.name.trim() === '') open.push('Name');
  if (!d.unterschrift) open.push('Unterschrift');
  return open;
}

export function canFinish(d: MonthlyData, settings: AnlageConfig): boolean {
  return openItems(d, settings).length === 0;
}

/** Schritt-Nummer der Glykol-Bestaetigung (C10) */
export const GLYKOL_STEP = 10;

/** Sichtbare Schritte 1..total der monatlichen Kontrolle (ohne Glykol entfaellt C10) */
export function monthlySteps(total: number, glykol: boolean): number[] {
  const all = Array.from({ length: total }, (_, i) => i + 1);
  return glykol ? all : all.filter((n) => n !== GLYKOL_STEP);
}
