import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, Check, MapPin, Trash2, X } from 'lucide-react';
import { Alert, Button, Card, Page, TextInput } from '../components/ui';
import { FotoMarker } from '../components/AnlageFotos';
import { PhotoPicker } from '../components/PhotoPicker';
import { db } from '../lib/db';
import { anlageLabel } from '../lib/defaults';
import { compressImage } from '../lib/image';
import type { AnlageFoto } from '../lib/types';

/** Schnellauswahl fuer typische Komponenten einer Sprinkleranlage */
export const KOMPONENTEN = [
  'Alarmventil',
  'Manometer Druck VOR Alarmventil',
  'Manometer Druck NACH Alarmventil',
  'Absperrschieber unten (vor Alarmventil)',
  'Absperrschieber oben (nach Alarmventil)',
  'Hauptabsperrschieber Zuleitung',
  'Entleerungsventil 2" (Abströmprüfung)',
  'Alarmprobeventil',
  'Alarm-Absperrhahn',
  'Druckschalter (Alarm)',
  'Schnüffelventil',
  'Sprinklerprüfbox / Tableau',
  'Schmutzfänger / Filter',
  'Rückflussverhinderer',
  'Druckminderer',
  'Pumpe',
  'Hauptschalter Pumpe',
  'Glykol-/Frostschutzbehälter',
  'Frostschutz Füllhahn',
  'Frostschutz Entnahme',
  'Vorrats-/Zwischenbehälter',
  'Leitung ins Sprinklernetz',
];

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export default function AnlageFotosEdit({ id }: { id: number }) {
  const anlage = useLiveQuery(() => db.anlagen.get(id).then((x) => x ?? null), [id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (anlage === undefined) return <Page title="Fotos" back={`/anlage/${id}`}><p>Lade …</p></Page>;
  if (anlage === null) return <Page title="Fotos" back="/anlagen"><p>Anlage nicht gefunden.</p></Page>;
  const fotos = anlage.fotos ?? [];
  const store = (next: AnlageFoto[]) => db.anlagen.update(id, { fotos: next });
  const update = (fid: string, patch: Partial<AnlageFoto>) => store(fotos.map((f) => (f.id === fid ? { ...f, ...patch } : f)));

  const add = async (files: File[]) => {
    setBusy(true);
    setErr('');
    const neu: AnlageFoto[] = [];
    let failed = 0;
    for (const file of files) {
      try {
        neu.push({ id: newId(), bild: await compressImage(file, 1600, 0.8), titel: '', punkte: [] });
      } catch {
        failed++;
      }
    }
    try {
      // aktuellen Stand neu lesen, falls inzwischen etwas geaendert wurde
      const cur = (await db.anlagen.get(id))?.fotos ?? [];
      if (neu.length) await store([...cur, ...neu]);
      if (failed) setErr(`${failed} Foto${failed > 1 ? 's' : ''} konnte${failed > 1 ? 'n' : ''} nicht gelesen werden.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title={`Fotos – ${anlageLabel(anlage)}`} back={`/anlage/${id}`}>
      <Alert tone="blue" title="So geht's">
        Foto mit der Kamera aufnehmen oder aus der Galerie wählen (auch mehrere), dann «Punkt setzen» und auf die Komponente im Foto tippen. Bezeichnung wählen oder eintippen. Alles wird sofort gespeichert.
      </Alert>
      {fotos.map((f, i) => (
        <FotoEditor
          key={f.id}
          foto={f}
          onChange={(p) => void update(f.id, p)}
          onDelete={() => void store(fotos.filter((x) => x.id !== f.id))}
          onMove={(dir) => {
            const j = i + dir;
            if (j < 0 || j >= fotos.length) return;
            const a = [...fotos];
            [a[i], a[j]] = [a[j], a[i]];
            void store(a);
          }}
        />
      ))}
      {err && <Alert tone="red" title={err} />}
      <div className="space-y-1">
        <p className="font-semibold text-center">{busy ? 'Wird verarbeitet …' : 'Foto hinzufügen'}</p>
        <PhotoPicker variant="outline" multiple disabled={busy} onFiles={(files) => void add(files)} />
      </div>
    </Page>
  );
}

function FotoEditor({ foto, onChange, onDelete, onMove }: { foto: AnlageFoto; onChange: (p: Partial<AnlageFoto>) => void; onDelete: () => void; onMove: (dir: -1 | 1) => void }) {
  const [mode, setMode] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [text, setText] = useState('');
  const [active, setActive] = useState<number | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const preview: AnlageFoto = pending ? { ...foto, punkte: [...foto.punkte, { ...pending, text: '' }] } : foto;
  const commit = (t: string) => {
    if (!pending || !t.trim()) return;
    onChange({ punkte: [...foto.punkte, { ...pending, text: t.trim() }] });
    setPending(null);
    setText('');
  };
  const setPunkt = (i: number, t: string) => onChange({ punkte: foto.punkte.map((p, j) => (j === i ? { ...p, text: t } : p)) });

  return (
    <Card className="space-y-3">
      <TextInput label="Titel (z.B. Alarmventilstation)" value={foto.titel} onChange={(v) => onChange({ titel: v })} />
      <div className={mode ? 'ring-4 ring-attn rounded-xl' : ''}>
        <FotoMarker foto={preview} active={pending ? preview.punkte.length - 1 : active} onTap={mode ? (x, y) => setPending({ x, y }) : undefined} />
      </div>

      {!pending && (
        <Button variant={mode ? 'primary' : 'outline'} className="w-full" onClick={() => setMode(!mode)}>
          <MapPin size={22} /> {mode ? 'Fertig mit Punkte setzen' : 'Punkt setzen'}
        </Button>
      )}
      {mode && !pending && <p className="text-center font-semibold text-attn">Jetzt auf die Komponente im Foto tippen.</p>}

      {pending && (
        <div className="space-y-2 rounded-xl bg-attn/10 p-3">
          <p className="font-bold">Punkt {preview.punkte.length}: Bezeichnung</p>
          <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
            {KOMPONENTEN.map((k) => (
              <button key={k} type="button" onClick={() => commit(k)} className="px-3 py-2 rounded-full bg-white border-2 border-gray-300 text-sm font-semibold active:bg-brand active:text-white">
                {k}
              </button>
            ))}
          </div>
          <TextInput label="oder eigene Bezeichnung" value={text} onChange={setText} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => { setPending(null); setText(''); }}><X size={20} /> Abbrechen</Button>
            <Button variant="ok" onClick={() => commit(text)} disabled={!text.trim()}><Check size={20} /> Übernehmen</Button>
          </div>
        </div>
      )}

      {foto.punkte.length > 0 && (
        <ol className="space-y-2">
          {foto.punkte.map((p, i) => (
            <li key={i} className="flex items-center gap-2" onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <span className="shrink-0 w-8 h-8 rounded-full bg-warn text-white font-black flex items-center justify-center">{i + 1}</span>
              <input
                aria-label={`Bezeichnung Punkt ${i + 1}`}
                value={p.text}
                onChange={(e) => setPunkt(i, e.target.value)}
                className="flex-1 min-w-0 h-12 rounded-xl border-2 border-gray-300 px-3"
              />
              <button aria-label={`Punkt ${i + 1} löschen`} onClick={() => onChange({ punkte: foto.punkte.filter((_, j) => j !== i) })} className="w-12 h-12 rounded-xl text-warn flex items-center justify-center active:bg-warn/10">
                <Trash2 size={22} />
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="flex gap-2">
        <Button variant="outline" aria-label="Foto nach oben" onClick={() => onMove(-1)}><ArrowUp size={20} /></Button>
        <Button variant="outline" aria-label="Foto nach unten" onClick={() => onMove(1)}><ArrowDown size={20} /></Button>
        {confirmDel ? (
          <Button variant="danger" className="flex-1" onClick={onDelete}><Trash2 size={20} /> Wirklich löschen</Button>
        ) : (
          <Button variant="outline" className="flex-1 text-warn" onClick={() => setConfirmDel(true)}><Trash2 size={20} /> Foto löschen</Button>
        )}
      </div>
    </Card>
  );
}
