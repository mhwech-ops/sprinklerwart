import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Save, X } from 'lucide-react';
import { Alert, BarInput, Button, Card, CheckRow, Page, TextArea, TextInput, YesNo } from '../components/ui';
import { SignaturePad } from '../components/SignaturePad';
import { db } from '../lib/db';
import { useAnlagen } from '../lib/hooks';
import { anlageLabel } from '../lib/defaults';
import { kindLabel } from '../lib/csv';
import { barText, changedFields, fromLocalInput, recompute, shiftMonthly, toLocalInput } from '../lib/edit';
import { checkRange, parseBar, rangeMessage } from '../lib/validation';
import { navigate } from '../lib/router';
import { MELDUNG_TYP, WARTUNG_ART, WARTUNG_DURCH, YEARLY_LABEL } from '../lib/kontrollbuch';
import type { AnyCheck, LagerCheck, MonthlyCheck, MonthlyData, WeeklyCheck } from '../lib/types';

export default function CheckEdit({ id }: { id: number }) {
  const orig = useLiveQuery(() => db.checks.get(id).then((x) => x ?? null), [id]);
  if (orig === undefined) return <Page title="Bearbeiten" back={`/verlauf/${id}`}><p>Lade …</p></Page>;
  if (orig === null) return <Page title="Bearbeiten" back="/verlauf"><p>Nicht gefunden.</p></Page>;
  return <EditForm key={id} orig={orig} />;
}

function EditForm({ orig }: { orig: AnyCheck }) {
  const anlagen = useAnlagen();
  const [c, setC] = useState<AnyCheck>(() => structuredClone(orig));
  const [datum, setDatum] = useState(() => toLocalInput(orig.datum));
  // Druckwerte als Text (Dezimalkomma)
  const [wVor, setWVor] = useState(() => (orig.kind === 'weekly' ? barText(orig.druckVor) : ''));
  const [wNach, setWNach] = useState(() => (orig.kind === 'weekly' ? barText(orig.druckNach) : ''));
  const [newSig, setNewSig] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const set = (patch: Partial<AnyCheck>) => setC((x) => ({ ...x, ...patch }) as AnyCheck);
  const setW = (patch: Partial<WeeklyCheck>) => setC((x) => ({ ...x, ...patch }) as AnyCheck);
  const setM = (patch: Partial<MonthlyData>) => setC((x) => (x.kind === 'monthly' ? { ...x, data: { ...x.data, ...patch } } : x));
  const setL = (i: number, patch: Partial<LagerCheck['punkte'][number]>) =>
    setC((x) => (x.kind === 'lager' ? { ...x, punkte: x.punkte.map((p, j) => (j === i ? { ...p, ...patch } : p)) } : x));

  const save = async () => {
    const iso = fromLocalInput(datum);
    if (!iso) return setErr('Datum / Uhrzeit ungültig.');
    if (c.kind !== 'meldung' && c.kind !== 'wartung' && new Date(iso).getTime() > Date.now() + 5 * 60000) return setErr('Datum liegt in der Zukunft.');
    if (!c.name.trim()) return setErr('Bitte einen Namen eingeben.');
    let next: AnyCheck = { ...c, name: c.name.trim(), bemerkung: c.bemerkung.trim() };
    if (next.kind === 'weekly') {
      const v = parseBar(wVor);
      const n = parseBar(wNach);
      if (v === null || Number.isNaN(v) || n === null || Number.isNaN(n)) return setErr('Druck VOR und NACH als Zahl eingeben, z.B. 9,5.');
      next = { ...next, druckVor: v, druckNach: n };
    }
    if (next.kind === 'lager' && next.punkte.some((p) => p.ok === false && !p.ort.trim())) return setErr('Bei jedem Mangel den Ort angeben.');
    next = next.kind === 'monthly' ? shiftMonthly(next, iso) : { ...next, datum: iso };
    next = recompute(next);
    const felder = changedFields(orig, next);
    if (!felder.length) return navigate(`/verlauf/${orig.id}`);
    next.aenderungen = [...(orig.aenderungen ?? []), { at: new Date().toISOString(), felder }];
    await db.checks.put(next);
    navigate(`/verlauf/${orig.id}`);
  };

  return (
    <Page title={`${kindLabel(c.kind)} bearbeiten`} back={`/verlauf/${orig.id}`}>
      <Alert tone="blue" title="Änderungen werden protokolliert.">
        Status und Abweichungen werden nach dem Speichern neu berechnet. Im Verlauf und im PDF steht, was wann geändert wurde.
      </Alert>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Allgemein</h2>
        <TextInput label="Datum und Uhrzeit" type="datetime-local" value={datum} onChange={setDatum} required />
        {c.kind === 'monthly' && <p className="text-sm text-gray-600">Alle Zeitstempel (Start, Feuerwehr, Timer) werden mitverschoben.</p>}
        <label className="block space-y-1">
          <span className="font-semibold">Anlage</span>
          <select
            value={c.anlageId}
            onChange={(e) => {
              const a = anlagen?.find((x) => x.id === Number(e.target.value));
              if (a) set({ anlageId: a.id!, anlageName: anlageLabel(a) });
            }}
            className="w-full h-14 rounded-2xl border-2 border-gray-300 px-3 bg-white"
          >
            {!anlagen?.some((a) => a.id === c.anlageId) && <option value={c.anlageId}>{c.anlageName || 'Unbekannt'}</option>}
            {anlagen?.map((a) => <option key={a.id} value={a.id}>{anlageLabel(a)}</option>)}
          </select>
        </label>
        <TextInput label="Name" value={c.name} onChange={(v) => set({ name: v })} required />
      </Card>

      {c.kind === 'weekly' && <WeeklyFields c={c} vor={wVor} nach={wNach} setVor={setWVor} setNach={setWNach} setW={setW} />}
      {c.kind === 'monthly' && <MonthlyFields c={c} setM={setM} />}
      {c.kind === 'yearly' && (
        <Card className="space-y-3">
          <p className="font-semibold">{YEARLY_LABEL}</p>
          <YesNo value={c.probealarmOk} onChange={(v) => set({ probealarmOk: v } as Partial<AnyCheck>)} yes="in Ordnung" no="nicht in Ordnung" />
        </Card>
      )}
      {c.kind === 'meldung' && (
        <Card className="space-y-3">
          <label className="block space-y-1">
            <span className="font-semibold">Meldung</span>
            <select value={c.typ} onChange={(e) => set({ typ: e.target.value } as Partial<AnyCheck>)} className="w-full h-14 rounded-2xl border-2 border-gray-300 px-3 bg-white">
              {Object.entries(MELDUNG_TYP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <p className="text-sm text-gray-600">«Datum und Uhrzeit» oben = Ereignis am.</p>
          <TextInput label="Gemeldet am" type="date" value={toLocalInput(c.gemeldetAm).slice(0, 10)} onChange={(v) => { if (v) set({ gemeldetAm: new Date(`${v}T12:00`).toISOString() } as Partial<AnyCheck>); }} />
        </Card>
      )}
      {c.kind === 'wartung' && (
        <Card className="space-y-3">
          <label className="block space-y-1">
            <span className="font-semibold">Art</span>
            <select value={c.art} onChange={(e) => set({ art: e.target.value } as Partial<AnyCheck>)} className="w-full h-14 rounded-2xl border-2 border-gray-300 px-3 bg-white">
              {Object.entries(WARTUNG_ART).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">Durch</span>
            <select value={c.durch} onChange={(e) => set({ durch: e.target.value } as Partial<AnyCheck>)} className="w-full h-14 rounded-2xl border-2 border-gray-300 px-3 bg-white">
              {Object.entries(WARTUNG_DURCH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </Card>
      )}
      {c.kind === 'lager' && (
        <Card className="space-y-3">
          <h2 className="font-bold text-lg text-brand">Prüfpunkte</h2>
          {c.punkte.map((p, i) => (
            <div key={p.key} className="space-y-2 border-b pb-3 last:border-0">
              <div className="font-semibold">{p.label}</div>
              <YesNo value={p.ok} onChange={(v) => setL(i, { ok: v })} yes="OK" no="Mangel" />
              {p.ok === false && (
                <>
                  <TextInput label="Ort" value={p.ort} onChange={(v) => setL(i, { ort: v })} required />
                  <TextArea label="Bemerkung" value={p.bemerkung} onChange={(v) => setL(i, { bemerkung: v })} />
                </>
              )}
            </div>
          ))}
        </Card>
      )}

      <Card className="space-y-3">
        <TextArea label="Bemerkung" value={c.bemerkung} onChange={(v) => set({ bemerkung: v })} />
        {!newSig ? (
          <div className="flex items-center gap-3">
            {c.unterschrift && <img src={c.unterschrift} alt="Unterschrift" className="max-h-16 border rounded-lg" />}
            <Button variant="outline" onClick={() => setNewSig(true)}>Neu unterschreiben</Button>
          </div>
        ) : (
          <SignaturePad value={c.unterschrift === orig.unterschrift ? '' : c.unterschrift} onChange={(v) => set({ unterschrift: v || orig.unterschrift })} />
        )}
      </Card>

      {err && <Alert tone="red" title={err} />}
      <div className="grid grid-cols-2 gap-3 sticky bottom-3">
        <Button variant="outline" onClick={() => navigate(`/verlauf/${orig.id}`)}>
          <X size={22} /> Abbrechen
        </Button>
        <Button variant="ok" onClick={save}>
          <Save size={22} /> Speichern
        </Button>
      </div>
    </Page>
  );
}

function WeeklyFields({ c, vor, nach, setVor, setNach, setW }: {
  c: WeeklyCheck; vor: string; nach: string; setVor: (v: string) => void; setNach: (v: string) => void; setW: (p: Partial<WeeklyCheck>) => void;
}) {
  const rV = checkRange(parseBar(vor), c.sollwerte.sollVor);
  const rN = checkRange(parseBar(nach), c.sollwerte.sollNach);
  return (
    <Card className="space-y-3">
      <h2 className="font-bold text-lg text-brand">Messwerte</h2>
      <BarInput label="Druck VOR Alarmventil" value={vor} onChange={setVor} result={rV} message={rangeMessage(rV, c.sollwerte.sollVor)} />
      <BarInput label="Druck NACH Alarmventil" value={nach} onChange={setNach} result={rN} message={rangeMessage(rN, c.sollwerte.sollNach)} />
      <p className="font-semibold">Stellungsanzeigen alle grün?</p>
      <YesNo value={c.stellungOk} onChange={(v) => setW({ stellungOk: v })} />
      {c.stellungOk === false && <TextArea label="Bemerkung Stellungsanzeige" value={c.stellungBemerkung} onChange={(v) => setW({ stellungBemerkung: v })} />}
      {c.behaelter !== false && c.wasserstandOk !== undefined && (
        <>
          <p className="font-semibold">Wasserstand Vorrats-/Zwischenbehälter in Ordnung?</p>
          <YesNo value={c.wasserstandOk} onChange={(v) => setW({ wasserstandOk: v })} yes="in Ordnung" no="nicht in Ordnung" />
        </>
      )}
      {c.glykol !== false && (
        <>
          <p className="font-semibold">Glykolstand in Ordnung?</p>
          <YesNo value={c.glykolOk} onChange={(v) => setW({ glykolOk: v })} />
        </>
      )}
    </Card>
  );
}

function MonthlyFields({ c, setM }: { c: MonthlyCheck; setM: (p: Partial<MonthlyData>) => void }) {
  const d = c.data;
  const s = c.sollwerte;
  const rA = checkRange(parseBar(d.abstroemDruck), s.sollAbstroem);
  const rV = checkRange(parseBar(d.rueckDruckVor), s.sollVor);
  const rN = checkRange(parseBar(d.rueckDruckNach), s.sollNach);
  const full = (x: MonthlyData['schieber'][number]) => x.bewegt && x.stoerung && x.offen && x.quittiert;
  return (
    <Card className="space-y-3">
      <h2 className="font-bold text-lg text-brand">Messwerte & Prüfpunkte</h2>
      {d.schieber.map((x, i) => (
        <CheckRow
          key={x.name}
          checked={full(x)}
          label={`Schieber ${x.name} vollständig geprüft`}
          onChange={(v) => setM({ schieber: d.schieber.map((y, j) => (j === i ? { ...y, bewegt: v, stoerung: v, offen: v, quittiert: v } : y)) })}
        />
      ))}
      <p className="font-semibold">Probealarm: Alarm angezeigt / Glocke gehört?</p>
      <YesNo value={d.alarmAngezeigt} onChange={(v) => setM({ alarmAngezeigt: v })} />
      <CheckRow checked={d.alarmprobeventilGeschlossen} onChange={(v) => setM({ alarmprobeventilGeschlossen: v })} label="Alarmprobeventil geschlossen" />
      <BarInput label="Abströmdruck (2-Zoll-Hahn)" value={d.abstroemDruck} onChange={(v) => setM({ abstroemDruck: v })} result={rA} message={rangeMessage(rA, s.sollAbstroem)} />
      <CheckRow checked={d.hahnGeschlossen} onChange={(v) => setM({ hahnGeschlossen: v })} label="2-Zoll-Hahn geschlossen" />
      <BarInput label="Druck VOR (Rückstellung)" value={d.rueckDruckVor} onChange={(v) => setM({ rueckDruckVor: v })} result={rV} message={rangeMessage(rV, s.sollVor)} />
      <BarInput label="Druck NACH (Rückstellung)" value={d.rueckDruckNach} onChange={(v) => setM({ rueckDruckNach: v })} result={rN} message={rangeMessage(rN, s.sollNach)} />
      <CheckRow checked={d.schnueffelventil} onChange={(v) => setM({ schnueffelventil: v })} label="Schnüffelventil bedient" />
      {c.glykol !== false && <CheckRow checked={d.glykolBestaetigt} onChange={(v) => setM({ glykolBestaetigt: v })} label="Kein Frischwasser ins Glykol eingespeist" />}
      {d.lagernutzungOk !== undefined && (
        <>
          <p className="font-semibold">Lagernutzung, bauliche Gegebenheiten</p>
          <YesNo value={d.lagernutzungOk} onChange={(v) => setM({ lagernutzungOk: v })} yes="in Ordnung" no="nicht in Ordnung" />
          <p className="font-semibold">Lagerhöhen / Mindestabstände Lagergut zu Sprinkler</p>
          <YesNo value={d.lagerhoehenOk ?? null} onChange={(v) => setM({ lagerhoehenOk: v })} yes="in Ordnung" no="nicht in Ordnung" />
        </>
      )}
      <CheckRow
        checked={d.endAnzeigenGruen && d.endKeineMemory && d.endSchieberOffen && d.endVentileGeschlossen}
        onChange={(v) => setM({ endAnzeigenGruen: v, endKeineMemory: v, endSchieberOffen: v, endVentileGeschlossen: v })}
        label="Endkontrolle: alles grün, kein Memory, Schieber offen, Ventile zu"
      />
    </Card>
  );
}
