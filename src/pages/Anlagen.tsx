import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, Building2, Camera, ChevronRight, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Alert, Button, Card, Page, TextInput, YesNo } from '../components/ui';
import { addAnlage, db, listAnlagen } from '../lib/db';
import { DEFAULT_ANLAGE, anlageLabel, applyGlykol, hasBehaelter, hasGlykol } from '../lib/defaults';
import { getSelectedAnlageId, selectAnlage } from '../lib/hooks';
import { navigate } from '../lib/router';
import { parseBar } from '../lib/validation';
import type { Anlage, Sollwert } from '../lib/types';

// ------------------------------------------------------------------ Liste

export default function Anlagen() {
  const anlagen = useLiveQuery(() => listAnlagen(), []);
  const counts = useLiveQuery(async () => {
    const m = new Map<number, number>();
    await db.checks.each((c) => m.set(c.anlageId, (m.get(c.anlageId) ?? 0) + 1));
    return m;
  }, []);

  const move = async (i: number, dir: -1 | 1) => {
    if (!anlagen) return;
    const a = [...anlagen];
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    await db.transaction('rw', db.anlagen, async () => {
      for (let k = 0; k < a.length; k++) await db.anlagen.update(a[k].id!, { sort: k });
    });
  };

  return (
    <Page title="Anlagen">
      <Alert tone="blue" title="Jede Anlage hat eigene Sollwerte, Schieber und einen eigenen Verlauf.">
        z.B. Sprinkler 1 (Ladenlokal), Sprinkler 2 (Aussenbereich), Sprinkler 3 (Parkhaus).
      </Alert>
      {anlagen?.map((a, i) => (
        <Card key={a.id} className="flex items-center gap-2">
          <button className="flex-1 flex items-center gap-3 text-left min-h-14" onClick={() => navigate(`/anlage/${a.id}`)}>
            <Building2 className="text-brand shrink-0" size={28} />
            <span className="flex-1">
              <span className="font-bold text-lg block leading-tight">{a.name}</span>
              <span className="text-gray-600 text-base">
                {a.bereich || 'kein Bereich'} · {a.schieber.length} Schieber · {hasGlykol(a) ? 'mit' : 'ohne'} Glykol · {hasBehaelter(a) ? 'mit' : 'ohne'} Behälter · {counts?.get(a.id!) ?? 0} Kontrollen
              </span>
            </span>
            <ChevronRight className="text-gray-400" />
          </button>
          <div className="flex flex-col gap-1">
            <button aria-label="Nach oben" onClick={() => move(i, -1)} disabled={i === 0} className="w-11 h-9 rounded-lg bg-gray-100 flex items-center justify-center disabled:opacity-30"><ArrowUp size={18} /></button>
            <button aria-label="Nach unten" onClick={() => move(i, 1)} disabled={i === anlagen.length - 1} className="w-11 h-9 rounded-lg bg-gray-100 flex items-center justify-center disabled:opacity-30"><ArrowDown size={18} /></button>
          </div>
        </Card>
      ))}
      <Button className="w-full min-h-14 text-lg" onClick={async () => navigate(`/anlage/${await addAnlage()}`)}>
        <Plus size={26} /> Anlage hinzufügen
      </Button>
    </Page>
  );
}

// ------------------------------------------------------------------ Bearbeiten

type SollKey = 'sollVor' | 'sollNach' | 'sollAbstroem';
const SOLL: { key: SollKey; label: string }[] = [
  { key: 'sollVor', label: 'Druck VOR Alarmventil (Ruhedruck)' },
  { key: 'sollNach', label: 'Druck NACH Alarmventil (Hydrovar-Pumpe)' },
  { key: 'sollAbstroem', label: 'Abströmprüfung 2-Zoll-Hahn' },
];
type SollEdit = { label: string; min: string; max: string };
const toEdit = (s: Sollwert): SollEdit => ({ label: s.label, min: String(s.min).replace('.', ','), max: String(s.max).replace('.', ',') });

export function AnlageEdit({ id }: { id: number }) {
  const stored = useLiveQuery(() => db.anlagen.get(id).then((x) => x ?? null), [id]);
  const total = useLiveQuery(() => db.anlagen.count(), []);
  const checkCount = useLiveQuery(() => db.checks.where('anlageId').equals(id).count(), [id]);
  const [f, setF] = useState<Anlage | null>(null);
  const [soll, setSoll] = useState<Record<SollKey, SollEdit> | null>(null);
  const [newSchieber, setNewSchieber] = useState('');
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (stored && f === null) {
      setF(stored);
      setSoll({ sollVor: toEdit(stored.sollVor), sollNach: toEdit(stored.sollNach), sollAbstroem: toEdit(stored.sollAbstroem) });
    }
  }, [stored, f]);

  if (stored === null) return <Page title="Anlage" back="/anlagen"><p>Anlage nicht gefunden.</p></Page>;
  if (!f || !soll) return <Page title="Anlage" back="/anlagen"><p>Lade …</p></Page>;

  const set = (patch: Partial<Anlage>) => { setF({ ...f, ...patch }); setMsg(null); };
  const moveSchieber = (i: number, dir: -1 | 1) => {
    const a = [...f.schieber];
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set({ schieber: a });
  };

  const save = async () => {
    if (!f.name.trim()) {
      setMsg({ tone: 'red', text: 'Bitte einen Namen eingeben.' });
      return;
    }
    const out: Anlage = { ...f, name: f.name.trim(), bereich: f.bereich.trim(), schieber: f.schieber.map((x) => x.trim()).filter(Boolean) };
    for (const { key, label } of SOLL) {
      const min = parseBar(soll[key].min);
      const max = parseBar(soll[key].max);
      if (min === null || max === null || Number.isNaN(min) || Number.isNaN(max) || min > max) {
        setMsg({ tone: 'red', text: `${label}: Toleranz ungültig (min muss kleiner/gleich max sein).` });
        return;
      }
      out[key] = { label: soll[key].label.trim(), min, max };
    }
    // Fotos werden auf eigener Seite direkt gespeichert: aktuellen Stand nicht ueberschreiben
    out.fotos = (await db.anlagen.get(id))?.fotos;
    await db.anlagen.put(out);
    setF(out);
    setMsg({ tone: 'green', text: 'Gespeichert.' });
  };

  const remove = async () => {
    await db.anlagen.delete(id);
    if (getSelectedAnlageId() === id) {
      const first = (await listAnlagen())[0];
      if (first?.id) selectAnlage(first.id);
    }
    navigate('/anlagen');
  };

  return (
    <Page title={anlageLabel(stored ?? f) || 'Anlage'} back="/anlagen">
      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Bezeichnung</h2>
        <TextInput label="Name" value={f.name} onChange={(v) => set({ name: v })} required placeholder="z.B. Sprinkler 1" />
        <TextInput label="Bereich" value={f.bereich} onChange={(v) => set({ bereich: v })} placeholder="z.B. Ladenlokal, Aussenbereich, Parkhaus" />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Fotos & Komponenten</h2>
        <p className="text-gray-600">Fotos der Anlage mit nummerierten Bezeichnungen (Alarmventil, Manometer, Schieber …). Sichtbar bei jeder Kontrolle.</p>
        <Button variant="outline" className="w-full" onClick={() => navigate(`/anlage/${id}/fotos`)}>
          <Camera size={22} /> Fotos bearbeiten ({stored?.fotos?.length ?? 0})
        </Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Vorrats- oder Zwischenbehälter</h2>
        <p className="text-lg">Hat diese Anlage einen Vorrats- oder Zwischenbehälter?</p>
        <YesNo value={hasBehaelter(f)} onChange={(v) => set({ behaelter: v })} />
        <p className="text-gray-600">
          {hasBehaelter(f) ? 'Wasserstand wird wöchentlich abgefragt (Kontrollbuch Pkt. 4).' : 'Wasserstand-Schritt wird bei dieser Anlage ausgeblendet.'}
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Glykol-System (Frostschutz)</h2>
        <p className="text-lg">Hat diese Anlage einen Glykol-Bereich?</p>
        <YesNo value={hasGlykol(f)} onChange={(v) => { setF(applyGlykol(f, v)); setMsg(null); }} />
        <p className="text-gray-600">
          {hasGlykol(f)
            ? 'Glykolstand (wöchentlich), Glykol-Bestätigung (monatlich) und Glykol-Schieber werden abgefragt.'
            : 'Glykol-Schritte werden bei dieser Anlage ausgeblendet, der Glykol-Schieber wurde aus der Liste entfernt.'}
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Sollwerte & Toleranzen</h2>
        <Alert tone="blue">Massgebend sind die Sollwerte an der Anlage / im Kontrollbuch.</Alert>
        {SOLL.map(({ key, label }) => (
          <div key={key} className="space-y-2 border-b pb-4 last:border-0">
            <div className="font-semibold">{label}</div>
            <TextInput label="Anzeige-Text Sollwert" value={soll[key].label} onChange={(v) => setSoll({ ...soll, [key]: { ...soll[key], label: v } })} />
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="min (bar)" value={soll[key].min} onChange={(v) => setSoll({ ...soll, [key]: { ...soll[key], min: v } })} />
              <TextInput label="max (bar)" value={soll[key].max} onChange={(v) => setSoll({ ...soll, [key]: { ...soll[key], max: v } })} />
            </div>
          </div>
        ))}
        <Button variant="ghost" onClick={() => setSoll({ sollVor: toEdit(DEFAULT_ANLAGE.sollVor), sollNach: toEdit(DEFAULT_ANLAGE.sollNach), sollAbstroem: toEdit(DEFAULT_ANLAGE.sollAbstroem) })}>
          <RotateCcw size={20} /> Standardwerte
        </Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Überwachte Schieber</h2>
        {f.schieber.map((name, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input value={name} onChange={(e) => set({ schieber: f.schieber.map((x, j) => (j === i ? e.target.value : x)) })} className="flex-1 min-w-0 h-14 rounded-2xl border-2 border-gray-300 px-3" />
            <button aria-label="Nach oben" onClick={() => moveSchieber(i, -1)} className="w-11 h-14 rounded-xl bg-gray-100 flex items-center justify-center"><ArrowUp size={20} /></button>
            <button aria-label="Nach unten" onClick={() => moveSchieber(i, 1)} className="w-11 h-14 rounded-xl bg-gray-100 flex items-center justify-center"><ArrowDown size={20} /></button>
            <button aria-label="Entfernen" onClick={() => set({ schieber: f.schieber.filter((_, j) => j !== i) })} className="w-11 h-14 rounded-xl bg-warn/10 text-warn flex items-center justify-center"><Trash2 size={20} /></button>
          </div>
        ))}
        <div className="flex gap-2">
          <input value={newSchieber} onChange={(e) => setNewSchieber(e.target.value)} placeholder="Neuer Schieber" className="flex-1 min-w-0 h-14 rounded-2xl border-2 border-gray-300 px-3" />
          <Button aria-label="Schieber hinzufügen" onClick={() => { if (newSchieber.trim()) { set({ schieber: [...f.schieber, newSchieber.trim()] }); setNewSchieber(''); } }}>
            <Plus size={22} />
          </Button>
        </div>
      </Card>

      {msg && <Alert tone={msg.tone} title={msg.text} />}
      <Button variant="ok" className="w-full min-h-14 text-lg sticky bottom-4" onClick={save}>
        <Save size={24} /> Anlage speichern
      </Button>

      {(total ?? 0) > 1 && (
        !confirmDel ? (
          <Button variant="ghost" className="w-full" onClick={() => setConfirmDel(true)}>
            <Trash2 size={20} /> Anlage löschen
          </Button>
        ) : (
          <Card className="space-y-3 border-2 border-warn">
            <p className="font-semibold">«{anlageLabel(stored ?? f)}» wirklich löschen?</p>
            {!!checkCount && (
              <p className="text-gray-700">
                Die {checkCount} gespeicherten Kontrollen dieser Anlage bleiben im Verlauf erhalten (mit dem bisherigen Namen).
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setConfirmDel(false)}>Nicht löschen</Button>
              <Button variant="danger" onClick={remove}>Endgültig löschen</Button>
            </div>
          </Card>
        )
      )}
    </Page>
  );
}
