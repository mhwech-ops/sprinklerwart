import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Alert, Button, Card, Page, TextInput } from '../components/ui';
import { db, saveSettings } from '../lib/db';
import { DEFAULT_SETTINGS, NOTRUF_EURO, NOTRUF_FEUERWEHR } from '../lib/defaults';
import { parseBar } from '../lib/validation';
import type { Settings, Sollwert } from '../lib/types';

type SollKey = 'sollVor' | 'sollNach' | 'sollAbstroem';
const SOLL: { key: SollKey; label: string }[] = [
  { key: 'sollVor', label: 'Druck VOR Alarmventil (Ruhedruck)' },
  { key: 'sollNach', label: 'Druck NACH Alarmventil (Hydrovar-Pumpe)' },
  { key: 'sollAbstroem', label: 'Abströmprüfung 2-Zoll-Hahn' },
];

type SollEdit = { label: string; min: string; max: string };
const toEdit = (s: Sollwert): SollEdit => ({ label: s.label, min: String(s.min).replace('.', ','), max: String(s.max).replace('.', ',') });

export default function SettingsPage() {
  const stored = useLiveQuery(() => db.settings.get('main').then((x) => x ?? null), []);
  const [f, setF] = useState<Settings | null>(null);
  const [soll, setSoll] = useState<Record<SollKey, SollEdit> | null>(null);
  const [newSchieber, setNewSchieber] = useState('');
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);

  useEffect(() => {
    if (stored !== undefined && f === null) {
      const s = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
      setF(s);
      setSoll({ sollVor: toEdit(s.sollVor), sollNach: toEdit(s.sollNach), sollAbstroem: toEdit(s.sollAbstroem) });
    }
  }, [stored, f]);

  if (!f || !soll) return <Page title="Einstellungen"><p>Lade …</p></Page>;

  const set = (patch: Partial<Settings>) => { setF({ ...f, ...patch }); setMsg(null); };
  const moveSchieber = (i: number, dir: -1 | 1) => {
    const a = [...f.schieber];
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set({ schieber: a });
  };

  const save = async () => {
    const out: Settings = { ...f };
    for (const { key, label } of SOLL) {
      const min = parseBar(soll[key].min);
      const max = parseBar(soll[key].max);
      if (min === null || max === null || Number.isNaN(min) || Number.isNaN(max) || min > max) {
        setMsg({ tone: 'red', text: `${label}: Toleranz ungültig (min muss kleiner/gleich max sein).` });
        return;
      }
      out[key] = { label: soll[key].label.trim(), min, max };
    }
    if (!(f.timerMinuten >= 1 && f.timerMinuten <= 60)) {
      setMsg({ tone: 'red', text: 'Timer-Dauer muss zwischen 1 und 60 Minuten liegen.' });
      return;
    }
    await saveSettings(out);
    setMsg({ tone: 'green', text: 'Gespeichert.' });
  };

  return (
    <Page title="Einstellungen">
      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Objekt & Personen</h2>
        <TextInput label="Objekt" value={f.objekt} onChange={(v) => set({ objekt: v })} placeholder="z.B. Lager Nord" />
        <TextInput label="Standort / Adresse" value={f.standort} onChange={(v) => set({ standort: v })} />
        <TextInput label="Sprinklerwart" value={f.sprinklerwart} onChange={(v) => set({ sprinklerwart: v })} />
        <TextInput label="Stellvertretung" value={f.stellvertretung} onChange={(v) => set({ stellvertretung: v })} />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Telefonnummern</h2>
        <TextInput type="tel" label="Feuerwehr / Alarmzentrale" value={f.telFeuerwehr} onChange={(v) => set({ telFeuerwehr: v })} placeholder="Nummer für Test-Anmeldung" />
        <TextInput type="tel" label="Fachfirma (Sprinkler)" value={f.telFachfirma} onChange={(v) => set({ telFachfirma: v })} />
        <TextInput type="tel" label="Vorgesetzter" value={f.telVorgesetzter} onChange={(v) => set({ telVorgesetzter: v })} />
        <div className="text-gray-600">Notfall fest: Feuerwehr <b>{NOTRUF_FEUERWEHR}</b> · Notruf <b>{NOTRUF_EURO}</b></div>
      </Card>

      <Card className="space-y-4">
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
        <Button variant="ghost" onClick={() => setSoll({ sollVor: toEdit(DEFAULT_SETTINGS.sollVor), sollNach: toEdit(DEFAULT_SETTINGS.sollNach), sollAbstroem: toEdit(DEFAULT_SETTINGS.sollAbstroem) })}>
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
          <Button onClick={() => { if (newSchieber.trim()) { set({ schieber: [...f.schieber, newSchieber.trim()] }); setNewSchieber(''); } }}>
            <Plus size={22} />
          </Button>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Timer</h2>
        <TextInput type="number" label="Timer-Dauer Testmodus (Minuten)" value={String(f.timerMinuten)} onChange={(v) => set({ timerMinuten: Number(v) })} />
      </Card>

      {msg && <Alert tone={msg.tone} title={msg.text} />}
      <Button variant="ok" className="w-full min-h-16 text-xl sticky bottom-4" onClick={save}>
        <Save size={24} /> Einstellungen speichern
      </Button>
    </Page>
  );
}
