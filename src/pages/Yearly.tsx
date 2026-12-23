import { useState } from 'react';
import { Save, Siren } from 'lucide-react';
import { Alert, Button, CallButton, Card, CheckDateField, MissingList, Page, TextArea, TextInput, YesNo } from '../components/ui';
import { SignaturePad } from '../components/SignaturePad';
import { AnlageBadge } from '../components/AnlageBadge';
import { useCurrentAnlage, useSettings } from '../lib/hooks';
import { anlageLabel } from '../lib/defaults';
import { addCheck } from '../lib/db';
import { applyCheckDate, checkDateError } from '../lib/edit';
import { YEARLY_LABEL, otherDeviations } from '../lib/kontrollbuch';
import { navigate } from '../lib/router';
import type { Anlage, YearlyCheck } from '../lib/types';

export default function Yearly() {
  const { anlage } = useCurrentAnlage();
  if (!anlage) return <Page title="Jährliche Kontrolle"><p>Lade …</p></Page>;
  return <YearlyForm key={anlage.id} anlage={anlage} />;
}

function YearlyForm({ anlage: a }: { anlage: Anlage }) {
  const s = useSettings();
  const [ok, setOk] = useState<boolean | null>(null);
  const [bemerkung, setBemerkung] = useState('');
  const [datum, setDatum] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [sig, setSig] = useState('');
  const [tried, setTried] = useState(false);
  const nameVal = name ?? s.sprinklerwart;
  const datumErr = checkDateError(datum);

  const missing: string[] = [];
  if (ok === null) missing.push('Probealarm in Ordnung / nicht in Ordnung');
  if (ok === false && !bemerkung.trim()) missing.push('Bemerkung zum Mangel');
  if (!nameVal.trim()) missing.push('Name');
  if (!sig) missing.push('Unterschrift');

  const save = async () => {
    setTried(true);
    if (missing.length || datumErr) return;
    const base: YearlyCheck = {
      kind: 'yearly',
      datum: new Date().toISOString(),
      name: nameVal.trim(),
      status: 'ok',
      abweichungen: [],
      bemerkung: bemerkung.trim(),
      unterschrift: sig,
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
      probealarmOk: ok,
    };
    const abw = otherDeviations(base);
    const id = await addCheck(applyCheckDate({ ...base, abweichungen: abw, status: abw.length ? 'abweichung' : 'ok' }, datum));
    navigate(`/verlauf/${id}`);
  };

  return (
    <Page title="Jährliche Kontrolle">
      <AnlageBadge anlage={a} />
      <Alert tone="orange" icon={<Siren size={26} />} title="Probealarm zur öffentlichen Feuermeldestelle">
        Vorher Feuerwehr / Alarmzentrale informieren und nach dem Test zurückmelden. Meist zusammen mit der Fachfirma.
      </Alert>
      <CallButton number={s.telFeuerwehr} label="Feuerwehr / Alarmzentrale" variant="primary" className="w-full" />
      <Card className="space-y-3">
        <p className="text-lg font-semibold">1. {YEARLY_LABEL}</p>
        <YesNo value={ok} onChange={setOk} yes="in Ordnung" no="nicht in Ordnung" />
        <TextArea label={ok === false ? 'Bemerkung zum Mangel' : 'Bemerkung (optional)'} value={bemerkung} onChange={setBemerkung} required={ok === false} />
      </Card>
      <Card className="space-y-3">
        <CheckDateField value={datum} onChange={setDatum} error={datumErr} />
        <TextInput label="Name" value={nameVal} onChange={setName} required />
        <SignaturePad value={sig} onChange={setSig} />
      </Card>
      {tried && <MissingList items={missing} />}
      <Button variant="ok" className="w-full min-h-14 text-lg" onClick={save}>
        <Save size={24} /> Jährliche Kontrolle speichern
      </Button>
    </Page>
  );
}
