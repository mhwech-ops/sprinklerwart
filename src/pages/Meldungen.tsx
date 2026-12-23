import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, ClipboardCheck, Megaphone, Plus, Save, X } from 'lucide-react';
import { Alert, Button, Card, MissingList, Page, TextArea, TextInput } from '../components/ui';
import { SignaturePad } from '../components/SignaturePad';
import { AnlageBadge } from '../components/AnlageBadge';
import { useCurrentAnlage, useSettings } from '../lib/hooks';
import { anlageLabel } from '../lib/defaults';
import { addCheck, db } from '../lib/db';
import { fmtDate } from '../lib/dates';
import { MELDUNG_TYP, WARTUNG_ART, WARTUNG_DURCH } from '../lib/kontrollbuch';
import { navigate } from '../lib/router';
import type { Anlage, MeldungCheck, MeldungTyp, WartungArt, WartungCheck, WartungDurch } from '../lib/types';

const pad = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** YYYY-MM-DD -> ISO (12:00 Ortszeit, damit das Datum in jeder Zeitzone stimmt) */
const dayIso = (v: string) => new Date(`${v}T12:00`).toISOString();
const validDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T12:00`).getTime());

export default function Meldungen() {
  const { anlage } = useCurrentAnlage();
  if (!anlage) return <Page title="Meldungen & Wartung"><p>Lade …</p></Page>;
  return <MeldungenPage key={anlage.id} anlage={anlage} />;
}

function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: Record<T, string> }) {
  return (
    <div className="grid gap-2">
      {(Object.keys(options) as T[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          aria-pressed={value === k}
          className={`min-h-12 rounded-xl border-2 px-3 text-left font-semibold ${value === k ? 'bg-brand border-brand text-white' : 'bg-white border-gray-300'}`}
        >
          {options[k]}
        </button>
      ))}
    </div>
  );
}

function MeldungenPage({ anlage: a }: { anlage: Anlage }) {
  const [form, setForm] = useState<'none' | 'meldung' | 'wartung'>('none');
  const list = useLiveQuery(
    () => db.checks.where('anlageId').equals(a.id!).filter((c) => c.kind === 'meldung' || c.kind === 'wartung').reverse().sortBy('datum'),
    [a.id],
  );

  return (
    <Page title="Meldungen & Wartung">
      <AnlageBadge anlage={a} />
      {form === 'none' && (
        <div className="grid sm:grid-cols-2 gap-3">
          <Button className="w-full min-h-14" onClick={() => setForm('meldung')}>
            <Megaphone size={22} /> Neue Meldung
          </Button>
          <Button className="w-full min-h-14" onClick={() => setForm('wartung')}>
            <ClipboardCheck size={22} /> Abnahme / Kontrolle / Wartung
          </Button>
        </div>
      )}
      {form === 'meldung' && <MeldungForm a={a} onClose={() => setForm('none')} />}
      {form === 'wartung' && <WartungForm a={a} onClose={() => setForm('none')} />}

      <h2 className="font-bold text-lg text-brand pt-2">Bisherige Einträge</h2>
      {list && list.length === 0 && <p className="text-gray-600">Noch keine Meldungen oder Wartungen erfasst.</p>}
      {list?.map((c) => (
        <button key={c.id} onClick={() => navigate(`/verlauf/${c.id}`)} className="w-full text-left bg-white rounded-2xl shadow-sm p-3 flex items-center gap-3">
          <span className="flex-1">
            <span className="font-bold block">
              {c.kind === 'meldung' ? MELDUNG_TYP[c.typ].label : c.kind === 'wartung' ? `${WARTUNG_ART[c.art]} · ${WARTUNG_DURCH[c.durch]}` : ''}
            </span>
            <span className="text-gray-600 text-sm">
              {fmtDate(c.datum)}
              {c.kind === 'meldung' ? ` · gemeldet am ${fmtDate(c.gemeldetAm)}` : ` · ${c.name}`}
            </span>
          </span>
          <ChevronRight className="text-gray-400" />
        </button>
      ))}
    </Page>
  );
}

function MeldungForm({ a, onClose }: { a: Anlage; onClose: () => void }) {
  const s = useSettings();
  const [typ, setTyp] = useState<MeldungTyp>('ausserbetrieb');
  const [ereignis, setEreignis] = useState(today());
  const [gemeldet, setGemeldet] = useState(today());
  const [bemerkung, setBemerkung] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const nameVal = name ?? s.sprinklerwart;
  const opts = Object.fromEntries(Object.entries(MELDUNG_TYP).map(([k, v]) => [k, `${v.label} – ${v.formular}`])) as Record<MeldungTyp, string>;

  const missing: string[] = [];
  if (!validDay(ereignis)) missing.push('Ereignis am');
  if (!validDay(gemeldet)) missing.push('Gemeldet am');
  if (validDay(ereignis) && validDay(gemeldet) && gemeldet < ereignis) missing.push('«Gemeldet am» liegt vor dem Ereignis');
  if (!nameVal.trim()) missing.push('Name');

  const save = async () => {
    setTried(true);
    if (missing.length) return;
    const c: MeldungCheck = {
      kind: 'meldung',
      datum: dayIso(ereignis),
      gemeldetAm: dayIso(gemeldet),
      typ,
      name: nameVal.trim(),
      status: 'ok',
      abweichungen: [],
      bemerkung: bemerkung.trim(),
      unterschrift: '',
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
    };
    const id = await addCheck(c);
    navigate(`/verlauf/${id}`);
  };

  return (
    <Card className="space-y-3">
      <h2 className="font-bold text-lg text-brand">Neue Meldung</h2>
      <Choice value={typ} onChange={setTyp} options={opts} />
      {typ === 'ausloesung' && <Alert tone="red" title="Auslösung der Anlage">Mit dem roten Formular melden.</Alert>}
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="Ereignis am" type="date" value={ereignis} onChange={setEreignis} required />
        <TextInput label="Gemeldet am" type="date" value={gemeldet} onChange={setGemeldet} required />
      </div>
      <TextArea label="Bemerkungen" value={bemerkung} onChange={setBemerkung} />
      <TextInput label="Erfasst von" value={nameVal} onChange={setName} required />
      {tried && <MissingList items={missing} />}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onClose}><X size={20} /> Abbrechen</Button>
        <Button variant="ok" onClick={save}><Save size={20} /> Speichern</Button>
      </div>
    </Card>
  );
}

function WartungForm({ a, onClose }: { a: Anlage; onClose: () => void }) {
  const s = useSettings();
  const [art, setArt] = useState<WartungArt>('kontrolle');
  const [durch, setDurch] = useState<WartungDurch>('firma');
  const [tag, setTag] = useState(today());
  const [name, setName] = useState('');
  const [bemerkung, setBemerkung] = useState('');
  const [sig, setSig] = useState('');
  const [tried, setTried] = useState(false);

  const missing: string[] = [];
  if (!validDay(tag)) missing.push('Datum');
  if (!name.trim()) missing.push('Name (Person / Firma)');

  const save = async () => {
    setTried(true);
    if (missing.length) return;
    const c: WartungCheck = {
      kind: 'wartung',
      datum: dayIso(tag),
      art,
      durch,
      name: name.trim(),
      status: 'ok',
      abweichungen: [],
      bemerkung: bemerkung.trim(),
      unterschrift: sig,
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
    };
    const id = await addCheck(c);
    navigate(`/verlauf/${id}`);
  };

  return (
    <Card className="space-y-3">
      <h2 className="font-bold text-lg text-brand">Abnahme / Kontrolle / Wartung</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1"><span className="font-semibold">Art</span><Choice value={art} onChange={setArt} options={WARTUNG_ART} /></div>
        <div className="space-y-1"><span className="font-semibold">Durch</span><Choice value={durch} onChange={setDurch} options={WARTUNG_DURCH} /></div>
      </div>
      <TextInput label="Name (Person / Firma)" value={name} onChange={setName} required placeholder="z.B. Muster Sprinkler AG, H. Muster" />
      <TextInput label="Datum" type="date" value={tag} onChange={setTag} required />
      <TextArea label="Bemerkungen" value={bemerkung} onChange={setBemerkung} />
      <div className="space-y-1">
        <span className="font-semibold">Visum (optional)</span>
        <SignaturePad value={sig} onChange={setSig} />
      </div>
      {tried && <MissingList items={missing} />}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onClose}><X size={20} /> Abbrechen</Button>
        <Button variant="ok" onClick={save}><Save size={20} /> Speichern</Button>
      </div>
      <p className="text-sm text-gray-600 flex items-center gap-1"><Plus size={14} /> Erscheint im Verlauf und auf der Kontrollbuch-Seite (PDF).</p>
    </Card>
  );
}
