import { jsPDF } from 'jspdf';
import type { AnyCheck, MeldungCheck, MonthlyCheck, Settings, WartungCheck, WeeklyCheck, YearlyCheck } from './types';
import { fmtDate, monthLabel } from './dates';
import { formatBar, parseBar } from './validation';
import { MELDUNG_TYP, YEARLY_LABEL } from './kontrollbuch';

/**
 * PDF im Layout der Kontrollbuch-Seite «Kontrollen durch den Sprinklerwart»
 * (eine Seite pro Anlage und Monat). Monatliche Punkte 3 (Pumpen) und
 * 4 (Schaummittel) entfallen.
 */

const M = 15;
const W = 210;
const H = 297;
const GREY_FILL: [number, number, number] = [215, 215, 215];
const RED: [number, number, number] = [200, 16, 46];

type Align = 'left' | 'center' | 'right';

class Page {
  y = M;
  constructor(public d: jsPDF) {}

  ensure(h: number) {
    if (this.y + h > H - M) {
      this.d.addPage();
      this.y = M;
    }
  }

  /** Zelle mit Rahmen und Text (umbrechend) */
  cell(x: number, y: number, w: number, h: number, text: string, o: { bold?: boolean; size?: number; align?: Align; fill?: boolean; color?: [number, number, number] } = {}) {
    const d = this.d;
    if (o.fill) {
      d.setFillColor(...GREY_FILL);
      d.rect(x, y, w, h, 'F');
    }
    d.setDrawColor(90, 90, 90);
    d.setLineWidth(0.2);
    d.rect(x, y, w, h);
    if (!text) return;
    d.setFont('helvetica', o.bold ? 'bold' : 'normal');
    d.setFontSize(o.size ?? 8.5);
    d.setTextColor(...(o.color ?? [0, 0, 0]));
    const lines: string[] = d.splitTextToSize(text, w - 2);
    const lh = (o.size ?? 8.5) * 0.42;
    const top = y + (h - lines.length * lh) / 2 + lh * 0.8;
    const tx = o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w - 1 : x + 1.2;
    d.text(lines, tx, top, { align: o.align ?? 'left' });
    d.setTextColor(0, 0, 0);
  }

  /** Ankreuzfeld in Ordnung / nicht in Ordnung */
  okBoxes(x: number, y: number, w: number, h: number, ok: boolean | null | undefined, extra?: string) {
    const d = this.d;
    d.setDrawColor(90, 90, 90);
    d.rect(x, y, w, h);
    d.setFont('helvetica', 'normal');
    d.setFontSize(8.5);
    const lines: [string, boolean][] = [['in Ordnung', ok === true], ['nicht in Ordnung', ok === false]];
    let yy = y + 4;
    if (extra) {
      d.setFont('helvetica', 'bold');
      d.text(extra, x + 1.2, yy);
      d.setFont('helvetica', 'normal');
      yy += 4;
    }
    for (const [t, on] of lines) {
      d.text(t, x + 1.2, yy);
      const bx = x + w - 6;
      d.rect(bx, yy - 2.8, 3.2, 3.2);
      if (on) {
        d.setLineWidth(0.5);
        d.line(bx + 0.5, yy - 2.3, bx + 2.7, yy - 0.1);
        d.line(bx + 2.7, yy - 2.3, bx + 0.5, yy - 0.1);
        d.setLineWidth(0.2);
      }
      yy += 4;
    }
  }

  /** Visum: Unterschrift als Bild, sonst Name */
  visum(x: number, y: number, w: number, h: number, c: AnyCheck | undefined) {
    this.cell(x, y, w, h, '');
    if (!c) return;
    if (c.unterschrift) {
      try {
        this.d.addImage(c.unterschrift, 'PNG', x + 1, y + 0.5, Math.min(w - 2, (h - 1) * 2.7), h - 1);
        return;
      } catch {
        /* Fallback Name */
      }
    }
    this.cell(x, y, w, h, c.name, { size: 7.5, align: 'center' });
  }

  title(text: string, need = 30) {
    this.ensure(need + 8);
    this.y += 4;
    this.d.setFont('helvetica', 'bold');
    this.d.setFontSize(12.5);
    this.d.text(text, M, this.y);
    this.y += 3;
  }
}

const ioText = (v: boolean | null | undefined) => (v === true ? 'i.O.' : v === false ? 'n.i.O.' : '–');

function lastOf<T extends AnyCheck>(list: T[]): T | undefined {
  return [...list].sort((a, b) => a.datum.localeCompare(b.datum)).at(-1);
}

function weeklyBlock(p: Page, weeks: WeeklyCheck[]) {
  const lw = 62, cw = 18, bw = 180 - lw - 5 * cw;
  const x0 = M;
  const rows: [string, (c: WeeklyCheck) => string, (c: WeeklyCheck) => boolean][] = [
    ['1. Druck vor Alarmventil (Seite Wasserversorgung) [bar]', (c) => formatBar(c.druckVor).replace(' bar', ''), (c) => c.abweichungen.some((a) => a.includes('VOR'))],
    ['2. Druck nach Alarmventil (Seite Sprinklernetz) [bar]', (c) => formatBar(c.druckNach).replace(' bar', ''), (c) => c.abweichungen.some((a) => a.includes('NACH'))],
    ['3. Stellung der Absperrorgane', (c) => ioText(c.stellungOk), (c) => c.stellungOk === false],
    ['4. Wasserstand, Vorrats- oder Zwischenbehälter', (c) => (c.behaelter === false ? 'entfällt' : ioText(c.wasserstandOk)), (c) => c.wasserstandOk === false],
  ];
  const chunks: WeeklyCheck[][] = [];
  for (let i = 0; i < Math.max(weeks.length, 1); i += 5) chunks.push(weeks.slice(i, i + 5));
  for (const chunk of chunks) {
    p.ensure(6 + rows.length * 7.5 + 13);
    let y = p.y;
    p.cell(x0, y, lw, 6, '', { fill: true });
    p.cell(x0 + lw, y, 5 * cw, 6, 'Werte/Zustand', { bold: true, align: 'center', fill: true });
    p.cell(x0 + lw + 5 * cw, y, bw, 6, 'Bemerkungen', { bold: true, align: 'center', fill: true });
    y += 6;
    const bem = chunk.flatMap((c) => [...c.abweichungen, c.bemerkung].filter(Boolean).map((t) => `${fmtDate(c.datum).slice(0, 6)} ${t}`));
    rows.forEach(([label, val, bad], r) => {
      p.cell(x0, y, lw, 7.5, label, { size: 7.5 });
      for (let i = 0; i < 5; i++) {
        const c = chunk[i];
        p.cell(x0 + lw + i * cw, y, cw, 7.5, c ? val(c) : '', { align: 'center', color: c && bad(c) ? RED : undefined, bold: !!c && bad(c) });
      }
      p.cell(x0 + lw + 5 * cw, y, bw, 7.5, r === 0 ? bem.join('; ').slice(0, 120) : '', { size: 5.5 });
      y += 7.5;
    });
    p.cell(x0, y, lw, 5.5, 'i.O.: in Ordnung   n.i.O.: nicht in Ordnung', { size: 7 });
    for (let i = 0; i < 5; i++) p.cell(x0 + lw + i * cw, y, cw, 5.5, chunk[i] ? fmtDate(chunk[i].datum) : 'Datum', { size: 7, align: 'center', fill: !chunk[i] });
    y += 5.5;
    p.cell(x0, y, lw, 7, '', {});
    for (let i = 0; i < 5; i++) {
      if (chunk[i]) p.visum(x0 + lw + i * cw, y, cw, 7, chunk[i]);
      else p.cell(x0 + lw + i * cw, y, cw, 7, 'Visum', { size: 7, align: 'center', fill: true });
    }
    p.y = y + 8;
  }
}

function monthlyBlock(p: Page, c: MonthlyCheck | undefined) {
  const lw = 72, vw = 60, bw = 180 - lw - vw;
  const d = c?.data;
  const schieberOk = d ? d.schieber.every((s) => s.bewegt && s.stoerung && s.offen && s.quittiert) : undefined;
  const ab = d ? parseBar(d.abstroemDruck) : null;
  const abBad = c?.abweichungen.some((a) => a.includes('Abström'));
  const devText = (k: string) => c?.abweichungen.filter((a) => a.includes(k)).join('; ') ?? '';
  const rows: { label: string; ok: boolean | null | undefined; extra?: string; bem: string }[] = [
    { label: '1. Gängigkeit der Schieber, Funktionskontrolle der elektrischen Überwachung', ok: c ? schieberOk : undefined, bem: c && !schieberOk ? 'Schieber unvollständig' : '' },
    { label: '2. Probealarm intern (Sprinklerprüfbox)', ok: d ? d.alarmAngezeigt : undefined, bem: devText('Probealarm') },
    { label: '5. Druck vor Alarmventil bei vollständigem Öffnen des 2"-Entleerventils', ok: c ? !abBad : undefined, extra: c ? `${formatBar(ab)}` : '______ bar', bem: devText('Abström') },
    { label: '6. Lagernutzung, bauliche Gegebenheiten', ok: d?.lagernutzungOk, bem: devText('Lagernutzung') },
    { label: '7. Zulässige Lagerhöhen und Mindestabstände Lagergut zu Sprinkler', ok: d?.lagerhoehenOk, bem: devText('Lagerhöhen') },
  ];
  let y = p.y;
  p.cell(M, y, lw, 6, '', { fill: true });
  p.cell(M + lw, y, vw, 6, 'Werte/Zustand', { bold: true, align: 'center', fill: true });
  p.cell(M + lw + vw, y, bw, 6, 'Bemerkungen', { bold: true, align: 'center', fill: true });
  y += 6;
  for (const r of rows) {
    const h = r.extra ? 13.5 : 9;
    p.cell(M, y, lw, h, r.label, { size: 7.5 });
    p.okBoxes(M + lw, y, vw, h, r.ok, r.extra);
    p.cell(M + lw + vw, y, bw, h, r.bem, { size: 7, color: RED });
    y += h;
  }
  const extraBem = c ? [c.status === 'abgebrochen' ? 'Kontrolle abgebrochen' : '', c.bemerkung].filter(Boolean).join('; ') : '';
  p.cell(M + lw, y, vw / 2, 5.5, 'Datum', { size: 7.5, align: 'center', fill: true });
  p.cell(M + lw + vw / 2, y, vw / 2, 5.5, 'Visum', { size: 7.5, align: 'center', fill: true });
  y += 5.5;
  p.cell(M + lw, y, vw / 2, 7, c ? fmtDate(c.datum) : '', { size: 7.5, align: 'center' });
  p.visum(M + lw + vw / 2, y, vw / 2, 7, c);
  if (extraBem) {
    p.d.setFontSize(7.5);
    p.d.text(p.d.splitTextToSize(`Bemerkung: ${extraBem}`, lw - 2), M, y - 2);
  }
  p.y = y + 8;
}

function yearlyBlock(p: Page, c: YearlyCheck | undefined) {
  const lw = 72, vw = 60, bw = 180 - lw - vw;
  let y = p.y;
  p.cell(M, y, lw, 6, '', { fill: true });
  p.cell(M + lw, y, vw, 6, 'Zustand', { bold: true, align: 'center', fill: true });
  p.cell(M + lw + vw, y, bw, 6, 'Bemerkungen', { bold: true, align: 'center', fill: true });
  y += 6;
  p.cell(M, y, lw, 9, `1. ${YEARLY_LABEL}`, { size: 7.5 });
  p.okBoxes(M + lw, y, vw, 9, c?.probealarmOk);
  p.cell(M + lw + vw, y, bw, 9, c?.bemerkung ?? '', { size: 7 });
  y += 9;
  p.cell(M + lw, y, vw / 2, 5.5, 'Datum', { size: 7.5, align: 'center', fill: true });
  p.cell(M + lw + vw / 2, y, vw / 2, 5.5, 'Visum', { size: 7.5, align: 'center', fill: true });
  y += 5.5;
  p.cell(M + lw, y, vw / 2, 7, c ? fmtDate(c.datum) : '', { size: 7.5, align: 'center' });
  p.visum(M + lw + vw / 2, y, vw / 2, 7, c);
  p.y = y + 8;
}

function meldungBlock(p: Page, list: MeldungCheck[]) {
  const lw = 72, cw = 36;
  let y = p.y;
  p.cell(M, y, lw, 6, '', { fill: true });
  ['Ereignis am', 'gemeldet am', 'Bemerkungen'].forEach((t, i) => p.cell(M + lw + i * cw, y, cw, 6, t, { bold: true, align: 'center', fill: true }));
  y += 6;
  (['ausserbetrieb', 'inbetrieb', 'ausloesung'] as const).forEach((typ, i) => {
    const items = list.filter((m) => m.typ === typ).sort((a, b) => a.datum.localeCompare(b.datum));
    const h = Math.max(8, items.length * 3.6 + 3);
    p.cell(M, y, lw, h, `${i + 1}. ${MELDUNG_TYP[typ].label} ${MELDUNG_TYP[typ].formular}`, { size: 7.5 });
    p.cell(M + lw, y, cw, h, items.map((m) => fmtDate(m.datum)).join('\n'), { align: 'center' });
    p.cell(M + lw + cw, y, cw, h, items.map((m) => fmtDate(m.gemeldetAm)).join('\n'), { align: 'center' });
    p.cell(M + lw + 2 * cw, y, cw, h, items.map((m) => m.bemerkung).filter(Boolean).join('; '), { size: 7 });
    y += h;
  });
  p.y = y + 4;
}

function wartungBlock(p: Page, list: WartungCheck[]) {
  const cols = [26, 22, 22, 22, 36, 26, 26];
  const xs = cols.map((_, i) => M + cols.slice(0, i).reduce((a, b) => a + b, 0));
  let y = p.y;
  ['', 'Insp. Stelle', 'Sp-Firma', 'Andere', 'Name', 'Datum', 'Visum'].forEach((t, i) => p.cell(xs[i], y, cols[i], 6, t, { bold: true, align: 'center', fill: true }));
  y += 6;
  const label = { abnahme: 'Abnahme', kontrolle: 'Kontrollen', wartung: 'Wartung' } as const;
  (['abnahme', 'kontrolle', 'wartung'] as const).forEach((art) => {
    const items = list.filter((w) => w.art === art).sort((a, b) => a.datum.localeCompare(b.datum));
    const rows = Math.max(items.length, 1);
    for (let r = 0; r < rows; r++) {
      const it = items[r];
      p.cell(xs[0], y, cols[0], 7.5, r === 0 ? label[art] : '', { size: 8.5 });
      p.cell(xs[1], y, cols[1], 7.5, it?.durch === 'insp' ? 'X' : '', { align: 'center', bold: true });
      p.cell(xs[2], y, cols[2], 7.5, it?.durch === 'firma' ? 'X' : '', { align: 'center', bold: true });
      p.cell(xs[3], y, cols[3], 7.5, it?.durch === 'andere' ? 'X' : '', { align: 'center', bold: true });
      p.cell(xs[4], y, cols[4], 7.5, it?.name ?? '', { size: 7.5 });
      p.cell(xs[5], y, cols[5], 7.5, it ? fmtDate(it.datum) : '', { size: 7.5, align: 'center' });
      p.visum(xs[6], y, cols[6], 7.5, it);
      y += 7.5;
    }
  });
  p.y = y + 4;
}

/** Eine Kontrollbuch-Seite fuer eine Anlage und einen Monat (key = YYYY-MM) */
function drawPage(p: Page, checks: AnyCheck[], key: string, settings: Settings, anlageName: string) {
  const d = p.d;
  const [year] = key.split('-');
  d.setFont('helvetica', 'bold');
  d.setFontSize(17);
  d.text('Kontrollen', M, p.y + 4);
  d.setFont('helvetica', 'normal');
  d.setFontSize(12);
  d.text('durch den Sprinklerwart', M + 31, p.y + 4);
  d.setFontSize(9);
  d.text([settings.objekt, settings.standort].filter(Boolean).join(' – '), W - M, p.y, { align: 'right' });
  d.setFont('helvetica', 'bold');
  d.text(anlageName, W - M, p.y + 4.5, { align: 'right' });
  d.setLineWidth(0.4);
  d.line(M, p.y + 6, W - M, p.y + 6);
  p.y += 9;
  p.cell(M, p.y, 22, 6.5, 'Monat', { bold: true, fill: true });
  p.cell(M + 22, p.y, 50, 6.5, monthLabel(key).replace(/\s*\d{4}$/, ''), { size: 9.5 });
  p.cell(M + 90, p.y, 22, 6.5, 'Jahr', { bold: true, fill: true });
  p.cell(M + 112, p.y, 40, 6.5, year, { size: 9.5 });
  p.y += 8;

  const of = <K extends AnyCheck['kind']>(k: K) => checks.filter((c): c is Extract<AnyCheck, { kind: K }> => c.kind === k);
  const weeks = of('weekly').sort((a, b) => a.datum.localeCompare(b.datum));
  const months = of('monthly');
  const mainMonthly = lastOf(months.filter((c) => c.status !== 'abgebrochen')) ?? lastOf(months);

  p.title('Wöchentliche Kontrollen', 50);
  weeklyBlock(p, weeks);
  p.title('Monatliche Kontrollen', 70);
  monthlyBlock(p, mainMonthly);
  p.title('Jährliche Kontrolle', 28);
  yearlyBlock(p, lastOf(of('yearly')));
  p.title('Meldungen', 30);
  meldungBlock(p, of('meldung'));
  p.title('Abnahme/Kontrollen/Wartung', 30);
  wartungBlock(p, of('wartung'));
}

/**
 * Kontrollbuch-Seite(n) fuer einen Monat. checks = alle Eintraege des Monats.
 * anlagen = Anlagen, fuer die je eine Seite erstellt wird (id + Name).
 */
export function kontrollbuchPdf(checks: AnyCheck[], key: string, settings: Settings, anlagen: { id: number; name: string }[]): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const p = new Page(doc);
  anlagen.forEach((a, i) => {
    if (i > 0) {
      doc.addPage();
      p.y = M;
    }
    drawPage(p, checks.filter((c) => c.anlageId === a.id), key, settings, a.name);
  });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(110, 110, 110);
    doc.text('Erstellt mit Sprinklerwart-App · Massgebend sind die Sollwerte an der Anlage / im Kontrollbuch.', M, H - 7);
    doc.text(`Seite ${i}/${n}`, W - M, H - 7, { align: 'right' });
  }
  return doc;
}
