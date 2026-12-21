import { useEffect, useState } from 'react';
import { Building2, Save } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Alert, Button, Card, Page, TextInput } from '../components/ui';
import { db, saveSettings } from '../lib/db';
import { DEFAULT_SETTINGS, NOTRUF_EURO, NOTRUF_FEUERWEHR } from '../lib/defaults';
import { navigate } from '../lib/router';
import type { Settings } from '../lib/types';

export default function SettingsPage() {
  const stored = useLiveQuery(() => db.settings.get('main').then((x) => x ?? null), []);
  const [f, setF] = useState<Settings | null>(null);
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);

  useEffect(() => {
    if (stored !== undefined && f === null) {
      const s = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
      setF(s);
    }
  }, [stored, f]);

  if (!f) return <Page title="Einstellungen"><p>Lade …</p></Page>;

  const set = (patch: Partial<Settings>) => { setF({ ...f, ...patch }); setMsg(null); };
  const save = async () => {
    const out: Settings = { ...f };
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

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Anlagen</h2>
        <p className="text-gray-700">Sollwerte und Schieber werden pro Anlage gepflegt.</p>
        <Button variant="outline" className="w-full" onClick={() => navigate('/anlagen')}>
          <Building2 size={22} /> Anlagen verwalten
        </Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Timer</h2>
        <TextInput type="number" label="Timer-Dauer Testmodus (Minuten)" value={String(f.timerMinuten)} onChange={(v) => set({ timerMinuten: Number(v) })} />
      </Card>

      {msg && <Alert tone={msg.tone} title={msg.text} />}
      <Button variant="ok" className="w-full min-h-14 text-lg sticky bottom-4" onClick={save}>
        <Save size={24} /> Einstellungen speichern
      </Button>
    </Page>
  );
}
