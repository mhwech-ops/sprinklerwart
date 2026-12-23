import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, Pencil, Trash2 } from 'lucide-react';
import { Alert, Button, Card, Page, StatusPill } from '../components/ui';
import { db } from '../lib/db';
import { useSettings } from '../lib/hooks';
import { fmtDate, fmtDateTime, fmtTime } from '../lib/dates';
import { MELDUNG_TYP, WARTUNG_ART, WARTUNG_DURCH, YEARLY_LABEL } from '../lib/kontrollbuch';
import { downloadBlob, kindLabel } from '../lib/csv';
import { checkPdf } from '../lib/pdf';
import { formatBar, formatRange, parseBar } from '../lib/validation';
import { formatDuration } from '../lib/timer';
import { navigate } from '../lib/router';
import type { AnyCheck } from '../lib/types';

function Row({ l, v, ok }: { l: string; v: string; ok?: boolean | null }) {
  return (
    <div className="flex justify-between gap-3 py-1.5 border-b last:border-0">
      <span className="text-gray-600">{l}</span>
      <span className={`font-semibold text-right ${ok === true ? 'text-ok' : ok === false ? 'text-warn' : ''}`}>{v}</span>
    </div>
  );
}
const io = (b: boolean | null | undefined) => (b === null || b === undefined ? '–' : b ? 'in Ordnung' : 'nicht in Ordnung');
const yn = (b: boolean | null) => (b === null ? '–' : b ? 'Ja' : 'Nein');

export default function CheckDetail({ id }: { id: number }) {
  const s = useSettings();
  const c = useLiveQuery(() => db.checks.get(id).then((x) => x ?? null), [id]);
  const [confirmDel, setConfirmDel] = useState(false);

  if (c === undefined) return <Page title="Kontrolle" back="/verlauf"><p>Lade …</p></Page>;
  if (c === null) return <Page title="Kontrolle" back="/verlauf"><p>Nicht gefunden.</p></Page>;

  const file = `Kontrollblatt_${c.kind}_${(c.anlageName || '').split(' (')[0].replace(/\s+/g, '-')}_${c.datum.slice(0, 10)}.pdf`.replace('__', '_');
  const has = (k: string) => c.abweichungen.some((a) => a.includes(k));

  return (
    <Page title={kindLabel(c.kind)} back="/verlauf">
      <Card className="space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-lg font-bold">{fmtDateTime(c.datum)}</span>
          <StatusPill status={c.status} />
        </div>
        {c.anlageName && <div className="text-brand font-bold text-lg">{c.anlageName}</div>}
        <div className="text-gray-600">Durchgeführt von {c.name}</div>
        {c.nachgetragenAm && <div className="text-attn font-semibold">Nachgetragen am {fmtDateTime(c.nachgetragenAm)}</div>}
      </Card>
      {c.abweichungen.length > 0 && (
        <Alert tone="red" title="Abweichungen">
          <ul className="list-disc pl-5">{c.abweichungen.map((a) => <li key={a}>{a}</li>)}</ul>
        </Alert>
      )}
      <Card>
        <Details c={c} has={has} />
        {c.bemerkung && <Row l="Bemerkung" v={c.bemerkung} />}
      </Card>
      {!!c.aenderungen?.length && (
        <Alert tone="blue" title="Nachträglich geändert">
          <ul className="list-disc pl-5">
            {c.aenderungen.map((x) => <li key={x.at}>{fmtDateTime(x.at)}: {x.felder.join(', ')}</li>)}
          </ul>
        </Alert>
      )}
      {c.unterschrift && (
        <Card>
          <div className="text-gray-600 mb-2">Unterschrift</div>
          <img src={c.unterschrift} alt="Unterschrift" className="max-h-32 border rounded-xl" />
        </Card>
      )}
      <Button variant="outline" className="w-full" onClick={() => navigate(`/verlauf/${id}/bearbeiten`)}>
        <Pencil size={22} /> Daten bearbeiten
      </Button>
      <Button className="w-full min-h-14 text-lg" onClick={() => void downloadBlob(checkPdf(c, s).output('blob'), file, 'application/pdf')}>
        <FileText size={24} /> Kontrollblatt als PDF
      </Button>
      {!confirmDel ? (
        <Button variant="ghost" className="w-full" onClick={() => setConfirmDel(true)}>
          <Trash2 size={20} /> Eintrag löschen
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setConfirmDel(false)}>Nicht löschen</Button>
          <Button variant="danger" onClick={async () => { await db.checks.delete(id); navigate('/verlauf'); }}>Endgültig löschen</Button>
        </div>
      )}
    </Page>
  );
}

function Details({ c, has }: { c: AnyCheck; has: (k: string) => boolean }) {
  if (c.kind === 'weekly') {
    return (
      <>
        <Row l={`Druck VOR (${formatRange(c.sollwerte.sollVor)})`} v={formatBar(c.druckVor)} ok={!has('VOR')} />
        <Row l={`Druck NACH (${formatRange(c.sollwerte.sollNach)})`} v={formatBar(c.druckNach)} ok={!has('NACH')} />
        <Row l="Stellungsanzeigen grün" v={yn(c.stellungOk)} ok={c.stellungOk} />
        {c.stellungBemerkung && <Row l="Bemerkung Stellung" v={c.stellungBemerkung} />}
        {c.behaelter === false ? <Row l="Wasserstand Behälter" v="entfällt (kein Behälter)" /> : c.wasserstandOk !== undefined && <Row l="Wasserstand Vorrats-/Zwischenbehälter" v={io(c.wasserstandOk)} ok={c.wasserstandOk} />}
        {c.glykol === false ? <Row l="Glykolstand" v="entfällt (kein Glykol)" /> : <Row l="Glykolstand in Ordnung" v={yn(c.glykolOk)} ok={c.glykolOk} />}
      </>
    );
  }
  if (c.kind === 'monthly') {
    const d = c.data;
    return (
      <>
        <Row l="Start" v={fmtTime(d.startedAt)} />
        <Row l="Feuerwehr informiert" v={d.feuerwehrInformiertAt ? fmtTime(d.feuerwehrInformiertAt) : '–'} ok={d.feuerwehrInformiert} />
        <Row l="Testmodus gesetzt" v={d.timer ? fmtTime(d.timer.firstStartedAt) : '–'} />
        <Row l="Timer-Neustarts" v={d.timer?.restarts.length ? d.timer.restarts.map(fmtTime).join(', ') : 'keine'} />
        <Row l="Testmodus beendet" v={d.testmodusBeendetAt ? fmtTime(d.testmodusBeendetAt) : '–'} ok={d.testmodusBeendet} />
        <Row l="Feuerwehr zurückgemeldet" v={d.feuerwehrZurueckAt ? fmtTime(d.feuerwehrZurueckAt) : '–'} ok={d.feuerwehrZurueck} />
        <Row l="Ende / Dauer" v={`${fmtTime(c.endeAt)} · ${formatDuration(c.dauerMs)}`} />
        {d.schieber.map((x) => (
          <Row key={x.name} l={`Schieber ${x.name}`} v={x.bewegt && x.stoerung && x.offen && x.quittiert ? 'vollständig' : 'unvollständig'} ok={x.bewegt && x.stoerung && x.offen && x.quittiert} />
        ))}
        <Row l="Probealarm: Alarm angezeigt" v={yn(d.alarmAngezeigt)} ok={d.alarmAngezeigt} />
        <Row l="Alarmprobeventil geschlossen" v={yn(d.alarmprobeventilGeschlossen)} ok={d.alarmprobeventilGeschlossen} />
        <Row l={`Abströmdruck (${formatRange(c.sollwerte.sollAbstroem)})`} v={formatBar(parseBar(d.abstroemDruck))} ok={!has('Abström')} />
        <Row l="2-Zoll-Hahn geschlossen" v={yn(d.hahnGeschlossen)} ok={d.hahnGeschlossen} />
        <Row l="Druck VOR (Rückstellung)" v={formatBar(parseBar(d.rueckDruckVor))} ok={!has('VOR')} />
        <Row l="Druck NACH (Rückstellung)" v={formatBar(parseBar(d.rueckDruckNach))} ok={!has('NACH')} />
        <Row l="Schnüffelventil bedient" v={yn(d.schnueffelventil)} ok={d.schnueffelventil} />
        {c.glykol === false ? <Row l="Glykol" v="entfällt (kein Glykol)" /> : <Row l="Kein Frischwasser ins Glykol" v={yn(d.glykolBestaetigt)} ok={d.glykolBestaetigt} />}
        {d.lagernutzungOk !== undefined && <Row l="Lagernutzung, bauliche Gegebenheiten" v={io(d.lagernutzungOk)} ok={d.lagernutzungOk} />}
        {d.lagerhoehenOk !== undefined && <Row l="Lagerhöhen / Mindestabstände" v={io(d.lagerhoehenOk)} ok={d.lagerhoehenOk} />}
        <Row l="Endkontrolle alles GRÜN" v={yn(d.endAnzeigenGruen && d.endKeineMemory && d.endSchieberOffen && d.endVentileGeschlossen)} ok={d.endAnzeigenGruen && d.endKeineMemory && d.endSchieberOffen && d.endVentileGeschlossen} />
      </>
    );
  }
  if (c.kind === 'yearly') return <Row l={YEARLY_LABEL} v={io(c.probealarmOk)} ok={c.probealarmOk} />;
  if (c.kind === 'meldung') {
    return (
      <>
        <Row l={MELDUNG_TYP[c.typ].label} v={MELDUNG_TYP[c.typ].formular} />
        <Row l="Ereignis am" v={fmtDate(c.datum)} />
        <Row l="Gemeldet am" v={fmtDate(c.gemeldetAm)} />
      </>
    );
  }
  if (c.kind === 'wartung') {
    return (
      <>
        <Row l="Art" v={WARTUNG_ART[c.art]} />
        <Row l="Durch" v={WARTUNG_DURCH[c.durch]} />
        <Row l="Name" v={c.name} />
      </>
    );
  }
  return (
    <>
      {c.punkte.map((p) => (
        <div key={p.key} className="py-2 border-b last:border-0 space-y-2">
          <Row l={p.label} v={p.ok ? 'OK' : 'Mangel'} ok={p.ok} />
          {p.ok === false && (
            <div className="pl-2 text-base space-y-1">
              {p.ort && <div><b>Ort:</b> {p.ort}</div>}
              {p.bemerkung && <div><b>Bemerkung:</b> {p.bemerkung}</div>}
              {p.foto && <img src={p.foto} alt="Foto" className="rounded-xl max-h-64" />}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
