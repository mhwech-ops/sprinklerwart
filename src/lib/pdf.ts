import { jsPDF } from 'jspdf';
import type { AnyCheck, LagerCheck, MeldungCheck, MonthlyCheck, Settings, WartungCheck, WeeklyCheck, YearlyCheck } from './types';
import { MELDUNG_TYP, WARTUNG_ART, WARTUNG_DURCH, YEARLY_LABEL } from './kontrollbuch';
import { fmtDate, fmtDateTime, fmtTime, monthLabel } from './dates';
import { formatBar, formatRange, parseBar } from './validation';
import { formatDuration } from './timer';
import { STATUS_LABEL, kindLabel } from './csv';

const BLUE: [number, number, number] = [31, 78, 121];
const RED: [number, number, number] = [200, 16, 46];
const GREEN: [number, number, number] = [46, 139, 87];
const GREY: [number, number, number] = [90, 90, 90];

const M = 15; // Rand mm
const W = 210;
const H = 297;

class Writer {
  doc: jsPDF;
  y = M;
  constructor() {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4' });
  }
  ensure(h: number) {
    if (this.y + h > H - M - 8) {
      this.doc.addPage();
      this.y = M;
    }
  }
  header(title: string, settings: Settings, anlage?: string) {
    const d = this.doc;
    d.setFillColor(...BLUE);
    d.rect(0, 0, W, 24, 'F');
    d.setTextColor(255, 255, 255);
    d.setFont('helvetica', 'bold');
    d.setFontSize(16);
    d.text(title, M, 11);
    d.setFont('helvetica', 'normal');
    d.setFontSize(10);
    const obj = [settings.objekt, settings.standort].filter(Boolean).join(' – ') || 'Sprinkleranlage';
    d.text(obj, M, 18);
    if (anlage) {
      d.setFont('helvetica', 'bold');
      d.setFontSize(12);
      d.text(anlage, W - M, 11, { align: 'right' });
    }
    d.setTextColor(0, 0, 0);
    this.y = 32;
  }
  h2(text: string) {
    this.ensure(12);
    this.y += 2;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(12);
    this.doc.setTextColor(...BLUE);
    this.doc.text(text, M, this.y);
    this.doc.setDrawColor(...BLUE);
    this.doc.line(M, this.y + 1.5, W - M, this.y + 1.5);
    this.doc.setTextColor(0, 0, 0);
    this.y += 7;
  }
  row(label: string, value: string, color?: [number, number, number]) {
    const d = this.doc;
    d.setFontSize(10);
    const lines = d.splitTextToSize(value || '–', W - M - 85);
    this.ensure(lines.length * 5 + 1);
    d.setFont('helvetica', 'normal');
    d.setTextColor(...GREY);
    d.text(d.splitTextToSize(label, 68), M, this.y);
    d.setTextColor(...(color ?? [0, 0, 0]));
    d.setFont('helvetica', color ? 'bold' : 'normal');
    d.text(lines, M + 70, this.y);
    d.setTextColor(0, 0, 0);
    this.y += Math.max(lines.length, d.splitTextToSize(label, 68).length) * 5 + 1;
  }
  check(label: string, ok: boolean | null, time?: number | null) {
    const v = ok === null ? '–' : ok ? 'Ja' : 'Nein';
    this.row(label, time ? `${v} (${fmtTime(time)})` : v, ok === null ? undefined : ok ? GREEN : RED);
  }
  para(text: string) {
    const d = this.doc;
    d.setFontSize(10);
    d.setFont('helvetica', 'normal');
    const lines = d.splitTextToSize(text, W - 2 * M);
    this.ensure(lines.length * 5);
    d.text(lines, M, this.y);
    this.y += lines.length * 5 + 1;
  }
  status(status: string, abw: string[]) {
    const ok = status === 'ok';
    this.ensure(14 + abw.length * 5);
    const d = this.doc;
    d.setFillColor(...(ok ? GREEN : RED));
    d.roundedRect(M, this.y - 5, W - 2 * M, 10, 2, 2, 'F');
    d.setTextColor(255, 255, 255);
    d.setFont('helvetica', 'bold');
    d.setFontSize(12);
    d.text(`Gesamtstatus: ${STATUS_LABEL[status] ?? status}`, M + 4, this.y + 1.5);
    d.setTextColor(0, 0, 0);
    this.y += 10;
    if (abw.length) {
      d.setFontSize(10);
      d.setTextColor(...RED);
      abw.forEach((a) => {
        this.ensure(5);
        d.text(`• ${a}`, M + 2, this.y);
        this.y += 5;
      });
      d.setTextColor(0, 0, 0);
    }
  }
  image(dataUrl: string, w: number, h: number, label?: string) {
    if (!dataUrl) return;
    this.ensure(h + 8);
    if (label) {
      this.doc.setFontSize(9);
      this.doc.setTextColor(...GREY);
      this.doc.text(label, M, this.y);
      this.doc.setTextColor(0, 0, 0);
      this.y += 2;
    }
    try {
      const fmt = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      this.doc.addImage(dataUrl, fmt, M, this.y, w, h);
      this.doc.setDrawColor(200, 200, 200);
      this.doc.rect(M, this.y, w, h);
    } catch {
      this.para('(Bild konnte nicht eingefügt werden)');
    }
    this.y += h + 4;
  }
  signature(c: AnyCheck) {
    this.h2('Unterschrift');
    this.row('Name', c.name);
    this.row('Datum', fmtDateTime(c.datum));
    this.image(c.unterschrift, 70, 26);
  }
  footer() {
    const d = this.doc;
    const n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      d.setPage(i);
      d.setFontSize(8);
      d.setTextColor(...GREY);
      d.text('Massgebend sind die Sollwerte an der Anlage / im Kontrollbuch.', M, H - 8);
      d.text(`Seite ${i}/${n} · erstellt ${fmtDateTime(Date.now())}`, W - M, H - 8, { align: 'right' });
    }
  }
}

function weekly(w: Writer, c: WeeklyCheck) {
  w.h2('Messwerte');
  w.row(`Druck VOR Alarmventil (Soll ${formatRange(c.sollwerte.sollVor)})`, formatBar(c.druckVor),
    c.abweichungen.some((a) => a.includes('VOR')) ? RED : GREEN);
  w.row(`Druck NACH Alarmventil (Soll ${formatRange(c.sollwerte.sollNach)})`, formatBar(c.druckNach),
    c.abweichungen.some((a) => a.includes('NACH')) ? RED : GREEN);
  w.h2('Sichtkontrolle');
  w.check('Stellungsanzeigen Absperrorgane alle grün', c.stellungOk);
  if (c.stellungBemerkung) w.row('Bemerkung Stellungsanzeige', c.stellungBemerkung);
  if (c.behaelter === false) w.row('Wasserstand Behälter', 'entfällt (kein Behälter)');
  else if (c.wasserstandOk !== undefined) w.check('Wasserstand Vorrats-/Zwischenbehälter in Ordnung', c.wasserstandOk);
  if (c.glykol === false) w.row('Glykolstand', 'entfällt (kein Glykol-System)');
  else w.check('Glykolstand Vorratsbehälter in Ordnung', c.glykolOk);
  if (c.bemerkung) {
    w.h2('Bemerkung');
    w.para(c.bemerkung);
  }
}

function monthly(w: Writer, c: MonthlyCheck) {
  const d = c.data;
  w.h2('Zeiten');
  w.row('Start', fmtDateTime(d.startedAt));
  w.row('Feuerwehr informiert', d.feuerwehrInformiertAt ? fmtTime(d.feuerwehrInformiertAt) : '–');
  w.row('Testmodus gesetzt (Timer)', d.timer ? fmtTime(d.timer.firstStartedAt) : '–');
  w.row('Timer-Neustarts', d.timer && d.timer.restarts.length ? d.timer.restarts.map(fmtTime).join(', ') : 'keine');
  w.row('Testmodus beendet', d.testmodusBeendetAt ? fmtTime(d.testmodusBeendetAt) : '–');
  w.row('Feuerwehr zurückgemeldet', d.feuerwehrZurueckAt ? fmtTime(d.feuerwehrZurueckAt) : '–');
  w.row('Ende', fmtTime(c.endeAt));
  w.row('Gesamtdauer', formatDuration(c.dauerMs));

  w.h2('Schiebergängigkeit');
  d.schieber.forEach((s) => {
    const all = s.bewegt && s.stoerung && s.offen && s.quittiert;
    const j = (b: boolean) => (b ? 'ja' : 'nein');
    w.row(s.name, `bewegt ${j(s.bewegt)} · Störung ${j(s.stoerung)} · offen ${j(s.offen)} · quittiert ${j(s.quittiert)}`, all ? GREEN : RED);
  });

  w.h2('Probealarm und Abströmprüfung');
  w.check('Probealarm ausgelöst', d.probealarmAusgeloest);
  w.check('Alarm angezeigt / Glocke gehört', d.alarmAngezeigt);
  w.check('Alarmprobeventil wieder geschlossen', d.alarmprobeventilGeschlossen);
  const ab = parseBar(d.abstroemDruck);
  w.row(`Abströmdruck 2-Zoll-Hahn (Soll ${formatRange(c.sollwerte.sollAbstroem)})`, formatBar(ab),
    c.abweichungen.some((a) => a.includes('Abström')) ? RED : GREEN);
  w.check('2-Zoll-Hahn wieder geschlossen', d.hahnGeschlossen);

  w.h2('Rückstellung');
  w.row(`Druck VOR (Soll ${formatRange(c.sollwerte.sollVor)})`, formatBar(parseBar(d.rueckDruckVor)),
    c.abweichungen.some((a) => a.includes('VOR')) ? RED : GREEN);
  w.row(`Druck NACH (Soll ${formatRange(c.sollwerte.sollNach)})`, formatBar(parseBar(d.rueckDruckNach)),
    c.abweichungen.some((a) => a.includes('NACH')) ? RED : GREEN);
  w.check('Schnüffelventil bedient', d.schnueffelventil);
  w.check('Memory quittiert, Testmodus beendet', d.testmodusBeendet);
  if (c.glykol === false) w.row('Glykol', 'entfällt (kein Glykol-System)');
  else w.check('Kein Frischwasser ins Glykol-System eingespeist', d.glykolBestaetigt);
  w.check('Feuerwehr zurückgemeldet', d.feuerwehrZurueck);

  if (d.lagernutzungOk !== undefined || d.lagerhoehenOk !== undefined) {
    w.h2('Lager und bauliche Gegebenheiten');
    w.check('Lagernutzung, bauliche Gegebenheiten in Ordnung', d.lagernutzungOk ?? null);
    w.check('Zulässige Lagerhöhen und Mindestabstände Lagergut zu Sprinkler in Ordnung', d.lagerhoehenOk ?? null);
  }

  w.h2('Endkontrolle');
  w.check('Alle Anzeigen GRÜN', d.endAnzeigenGruen);
  w.check('Keine offenen Memory-Meldungen', d.endKeineMemory);
  w.check('Alle Schieber offen', d.endSchieberOffen);
  w.check('Alarmprobeventil und 2-Zoll-Hahn geschlossen', d.endVentileGeschlossen);
  if (c.abweichungen.length) w.check('Abweichung gemeldet', d.abweichungGemeldet);
  else w.check('Drücke im Sollbereich', d.endDrueckeSoll);

  if (c.bemerkung) {
    w.h2('Bemerkung');
    w.para(c.bemerkung);
  }
}

function lager(w: Writer, c: LagerCheck) {
  w.h2('Rundgang');
  c.punkte.forEach((p) => {
    w.check(p.label, p.ok);
    if (p.ok === false) {
      if (p.ort) w.row('  Ort', p.ort);
      if (p.bemerkung) w.row('  Bemerkung', p.bemerkung);
      if (p.foto) w.image(p.foto, 60, 45, 'Foto');
    }
  });
  if (c.bemerkung) {
    w.h2('Bemerkung');
    w.para(c.bemerkung);
  }
}

function other(w: Writer, c: YearlyCheck | MeldungCheck | WartungCheck) {
  if (c.kind === 'yearly') {
    w.h2('Jährliche Kontrolle');
    w.check(`${YEARLY_LABEL} in Ordnung`, c.probealarmOk);
  } else if (c.kind === 'meldung') {
    w.h2('Meldung');
    w.row('Ereignis', `${MELDUNG_TYP[c.typ].label} – ${MELDUNG_TYP[c.typ].formular}`);
    w.row('Ereignis am', fmtDate(c.datum));
    w.row('Gemeldet am', fmtDate(c.gemeldetAm));
  } else {
    w.h2('Abnahme / Kontrolle / Wartung');
    w.row('Art', WARTUNG_ART[c.art]);
    w.row('Durch', WARTUNG_DURCH[c.durch]);
    w.row('Name', c.name);
  }
  if (c.bemerkung) {
    w.h2('Bemerkung');
    w.para(c.bemerkung);
  }
}

export function checkPdf(c: AnyCheck, settings: Settings): jsPDF {
  const w = new Writer();
  w.header(`Kontrollblatt – ${kindLabel(c.kind)}`, settings, c.anlageName);
  w.row('Anlage', c.anlageName || '–');
  w.row('Datum', fmtDateTime(c.datum));
  w.row('Durchgeführt von', c.name);
  if (c.nachgetragenAm) w.row('Nachgetragen am', fmtDateTime(c.nachgetragenAm));
  if (settings.sprinklerwart) w.row('Sprinklerwart', settings.sprinklerwart);
  w.y += 2;
  w.status(c.status, c.abweichungen);
  if (c.kind === 'weekly') weekly(w, c);
  else if (c.kind === 'monthly') monthly(w, c);
  else if (c.kind === 'lager') lager(w, c);
  else other(w, c);
  if (c.aenderungen?.length) {
    w.h2('Nachträgliche Änderungen');
    for (const x of c.aenderungen) w.row(fmtDateTime(x.at), x.felder.join(', '));
  }
  w.signature(c);
  w.footer();
  return w.doc;
}

/** anlage = Name der Anlage, oder undefined fuer alle Anlagen */
export function monthReportPdf(checks: AnyCheck[], key: string, settings: Settings, anlage?: string): jsPDF {
  const w = new Writer();
  w.header(`Monatsbericht ${monthLabel(key)}`, settings, anlage ?? 'Alle Anlagen');
  const d = w.doc;
  const counts = {
    weekly: checks.filter((c) => c.kind === 'weekly').length,
    monthly: checks.filter((c) => c.kind === 'monthly').length,
    lager: checks.filter((c) => c.kind === 'lager').length,
    abw: checks.filter((c) => c.status !== 'ok').length,
  };
  w.h2('Übersicht');
  w.row('Wöchentliche Kontrollen', String(counts.weekly));
  w.row('Monatliche Funktionskontrollen', String(counts.monthly), counts.monthly ? GREEN : RED);
  w.row('Lager-Checks', String(counts.lager));
  w.row('Kontrollen mit Abweichung', String(counts.abw), counts.abw ? RED : GREEN);

  w.h2('Alle Kontrollen');
  // Tabelle
  const multi = !anlage;
  const cols = multi ? [M, M + 26, M + 62, M + 102, M + 124, M + 146] : [M, M + 30, M + 85, M + 112, M + 135];
  d.setFontSize(multi ? 8 : 9);
  d.setFont('helvetica', 'bold');
  (multi ? ['Datum', 'Anlage', 'Art', 'VOR', 'NACH', 'Status / Name'] : ['Datum', 'Art', 'VOR', 'NACH', 'Status / Name']).forEach((t, i) => d.text(t, cols[i], w.y));
  w.y += 5;
  d.setFont('helvetica', 'normal');
  const sorted = [...checks].sort((a, b) => a.datum.localeCompare(b.datum));
  sorted.forEach((c) => {
    w.ensure(6);
    let vor: number | null = null, nach: number | null = null;
    if (c.kind === 'weekly') { vor = c.druckVor; nach = c.druckNach; }
    if (c.kind === 'monthly') { vor = parseBar(c.data.rueckDruckVor); nach = parseBar(c.data.rueckDruckNach); }
    d.setTextColor(0, 0, 0);
    const cells = [
      fmtDate(c.datum) + ' ' + fmtTime(c.datum),
      ...(multi ? [d.splitTextToSize(c.anlageName || '–', 34)[0] as string] : []),
      multi
        ? kindLabel(c.kind).replace('Wöchentliche Kontrolle', 'Wöchentlich').replace('Monatliche Funktionskontrolle', 'Monatlich')
        : kindLabel(c.kind).replace('Funktionskontrolle', 'Funktionskontr.'),
      vor === null ? '' : formatBar(vor),
      nach === null ? '' : formatBar(nach),
    ];
    cells.forEach((t, i) => d.text(t, cols[i], w.y));
    d.setTextColor(...(c.status === 'ok' ? GREEN : RED));
    d.text(`${STATUS_LABEL[c.status]} · ${c.name}`.slice(0, multi ? 30 : 40), cols[cols.length - 1], w.y);
    w.y += 5.5;
  });
  d.setTextColor(0, 0, 0);

  const abw = sorted.filter((c) => c.abweichungen.length || c.bemerkung);
  if (abw.length) {
    w.h2('Abweichungen und Bemerkungen');
    abw.forEach((c) => {
      const txt = [...c.abweichungen, c.bemerkung].filter(Boolean).join('; ');
      w.row(`${fmtDate(c.datum)} ${kindLabel(c.kind)}${multi ? ` – ${c.anlageName}` : ''}`, txt, c.status === 'ok' ? undefined : RED);
    });
  }
  if (!checks.length) w.para('Keine Kontrollen in diesem Monat erfasst.');

  w.y += 6;
  w.ensure(30);
  w.para('Visum Sprinklerwart: ________________________    Datum: ______________');
  w.footer();
  return w.doc;
}
