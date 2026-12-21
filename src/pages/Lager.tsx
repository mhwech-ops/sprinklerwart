import { useState } from 'react';
import { Camera, Save, Trash2 } from 'lucide-react';
import { Alert, Button, Card, CheckDateField, MissingList, Page, TextArea, TextInput } from '../components/ui';
import { applyCheckDate, checkDateError } from '../lib/edit';
import { SignaturePad } from '../components/SignaturePad';
import { LAGER_PUNKTE } from '../lib/defaults';
import { useCurrentAnlage, useSettings } from '../lib/hooks';
import { anlageLabel } from '../lib/defaults';
import { AnlageBadge } from '../components/AnlageBadge';
import { addCheck } from '../lib/db';
import { navigate } from '../lib/router';
import type { Anlage, LagerCheck, LagerPunkt } from '../lib/types';

/** Foto verkleinern (max. 1280 px, JPEG), damit die Datenbank klein bleibt */
async function compressImage(file: File, max = 1280): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.75);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Lager() {
  const { anlage } = useCurrentAnlage();
  if (!anlage) return <Page title="Lager-Check (Rundgang)"><p>Lade …</p></Page>;
  return <LagerForm key={anlage.id} anlage={anlage} />;
}

function LagerForm({ anlage: a }: { anlage: Anlage }) {
  const s = useSettings();
  const [punkte, setPunkte] = useState<LagerPunkt[]>(() =>
    LAGER_PUNKTE.map((p) => ({ key: p.key, label: p.label, ok: null, foto: '', ort: '', bemerkung: '' })),
  );
  const [bemerkung, setBemerkung] = useState('');
  const [datum, setDatum] = useState<string | null>(null);
  const datumErr = checkDateError(datum);
  const [name, setName] = useState<string | null>(null);
  const [sig, setSig] = useState('');
  const [tried, setTried] = useState(false);
  const nameVal = name ?? s.sprinklerwart;

  const set = (i: number, patch: Partial<LagerPunkt>) => setPunkte((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const missing: string[] = [];
  punkte.forEach((p) => {
    if (p.ok === null) missing.push(`${p.label}: OK oder Mangel wählen`);
    if (p.ok === false && !p.ort.trim()) missing.push(`${p.label}: Ort angeben`);
  });
  if (!nameVal.trim()) missing.push('Name');
  if (!sig) missing.push('Unterschrift');

  const save = async () => {
    setTried(true);
    if (missing.length || datumErr) return;
    const mangel = punkte.filter((p) => p.ok === false);
    const check: LagerCheck = {
      kind: 'lager',
      datum: new Date().toISOString(),
      name: nameVal.trim(),
      status: mangel.length ? 'abweichung' : 'ok',
      abweichungen: mangel.map((p) => `${p.label} – ${p.ort}`),
      bemerkung: bemerkung.trim(),
      unterschrift: sig,
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
      punkte,
    };
    const id = await addCheck(applyCheckDate(check, datum));
    navigate(`/verlauf/${id}`);
  };

  return (
    <Page title="Lager-Check (Rundgang)">
      <AnlageBadge anlage={a} />
      <Alert tone="blue" title="Rundgang durch das Lager">Pro Punkt OK oder Mangel wählen. Bei Mangel: Foto, Ort und Bemerkung.</Alert>
      {punkte.map((p, i) => (
        <Card key={p.key} className="space-y-3">
          <div className="font-bold text-lg">{p.label}</div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => set(i, { ok: true })} className={`min-h-14 rounded-2xl border-2 font-bold text-lg ${p.ok === true ? 'bg-ok border-ok text-white' : 'bg-white border-gray-300'}`}>OK</button>
            <button onClick={() => set(i, { ok: false })} className={`min-h-14 rounded-2xl border-2 font-bold text-lg ${p.ok === false ? 'bg-warn border-warn text-white' : 'bg-white border-gray-300'}`}>Mangel</button>
          </div>
          {p.ok === false && (
            <div className="space-y-3">
              {p.foto ? (
                <div className="relative">
                  <img src={p.foto} alt="Foto Mangel" className="w-full rounded-2xl" />
                  <button aria-label="Foto entfernen" onClick={() => set(i, { foto: '' })} className="absolute top-2 right-2 w-12 h-12 rounded-xl bg-white/90 text-warn flex items-center justify-center shadow">
                    <Trash2 size={24} />
                  </button>
                </div>
              ) : (
                <label className="min-h-14 rounded-2xl bg-brand text-white font-semibold text-lg flex items-center justify-center gap-2 cursor-pointer">
                  <Camera size={26} /> Foto aufnehmen
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) set(i, { foto: await compressImage(f) });
                    }}
                  />
                </label>
              )}
              <TextInput label="Ort" value={p.ort} onChange={(v) => set(i, { ort: v })} required placeholder="z.B. Regal 14, Gang B" />
              <TextArea label="Bemerkung" value={p.bemerkung} onChange={(v) => set(i, { bemerkung: v })} />
            </div>
          )}
        </Card>
      ))}
      <Card className="space-y-3">
        <TextArea label="Allgemeine Bemerkung (optional)" value={bemerkung} onChange={setBemerkung} />
        <CheckDateField value={datum} onChange={setDatum} error={datumErr} />
        <TextInput label="Name" value={nameVal} onChange={setName} required />
        <SignaturePad value={sig} onChange={setSig} />
      </Card>
      {tried && <MissingList items={missing} />}
      <Button variant="ok" className="w-full min-h-14 text-lg" onClick={save}>
        <Save size={26} /> Lager-Check speichern
      </Button>
    </Page>
  );
}
