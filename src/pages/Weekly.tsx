import { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Save } from 'lucide-react';
import { HelpHint } from '../components/HelpSheet';
import { Alert, BarInput, Button, Card, CheckDateField, MissingList, Page, StepHeader, TextArea, TextInput, YesNo } from '../components/ui';
import { SignaturePad } from '../components/SignaturePad';
import { useCurrentAnlage, useSettings } from '../lib/hooks';
import { anlageLabel, hasBehaelter, hasGlykol } from '../lib/defaults';
import { AnlageBadge } from '../components/AnlageBadge';
import { checkRange, formatBar, nachGreaterThanVor, parseBar, rangeMessage } from '../lib/validation';
import { weeklyAllMissing, weeklyDeviations, weeklyStepMissing, weeklySteps, type WeeklyInput } from '../lib/weekly';
import { addCheck } from '../lib/db';
import { applyCheckDate, checkDateError } from '../lib/edit';
import { fmtDateTime } from '../lib/dates';
import { navigate } from '../lib/router';
import type { Anlage, WeeklyCheck } from '../lib/types';

const TITLES = ['Druck VOR Alarmventil', 'Druck NACH Alarmventil', 'Stellungsanzeigen', 'Wasserstand Vorrats-/Zwischenbehälter', 'Glykolstand', 'Abschluss & Unterschrift'];

export default function Weekly() {
  const { anlage } = useCurrentAnlage();
  if (!anlage) return <Page title="Wöchentliche Kontrolle"><p>Lade …</p></Page>;
  return <WeeklyForm key={anlage.id} anlage={anlage} />;
}

function WeeklyForm({ anlage: a }: { anlage: Anlage }) {
  const s = useSettings();
  const [step, setStep] = useState(1);
  const [vor, setVor] = useState('');
  const [nach, setNach] = useState('');
  const [stellungOk, setStellungOk] = useState<boolean | null>(null);
  const [stellungBem, setStellungBem] = useState('');
  const [glykolOk, setGlykolOk] = useState<boolean | null>(null);
  const [wasserstandOk, setWasserstandOk] = useState<boolean | null>(null);
  const [bemerkung, setBemerkung] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [sig, setSig] = useState('');
  const [showMissing, setShowMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [datum, setDatum] = useState<string | null>(null);
  const datumErr = checkDateError(datum);

  const nameVal = name ?? s.sprinklerwart;
  const glykol = hasGlykol(a);
  const behaelter = hasBehaelter(a);
  const steps = weeklySteps(glykol, behaelter);
  const idx = steps.indexOf(step);
  const isLast = step === 6;
  const input: WeeklyInput = {
    druckVor: parseBar(vor),
    druckNach: parseBar(nach),
    stellungOk,
    stellungBemerkung: stellungBem,
    glykolOk,
    glykol,
    wasserstandOk,
    behaelter,
    name: nameVal,
    unterschrift: sig,
  };
  const rVor = checkRange(input.druckVor, a.sollVor);
  const rNach = checkRange(input.druckNach, a.sollNach);
  const order = nachGreaterThanVor(input.druckVor, input.druckNach);
  const missing = step <= 6 ? weeklyStepMissing(step, input) : weeklyAllMissing(input);
  const devs = weeklyDeviations(input, a);

  const next = () => {
    if (missing.length) {
      setShowMissing(true);
      return;
    }
    setShowMissing(false);
    setStep(isLast ? 7 : steps[idx + 1]);
    window.scrollTo(0, 0);
  };
  const prev = () => {
    setShowMissing(false);
    if (step === 1) navigate('/');
    else if (step === 7) setStep(6);
    else setStep(steps[idx - 1]);
  };

  const save = async () => {
    if (weeklyAllMissing(input).length || datumErr) return;
    setSaving(true);
    const check: WeeklyCheck = {
      kind: 'weekly',
      datum: new Date().toISOString(),
      name: nameVal.trim(),
      status: devs.length ? 'abweichung' : 'ok',
      abweichungen: devs,
      bemerkung: bemerkung.trim(),
      unterschrift: sig,
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
      druckVor: input.druckVor,
      druckNach: input.druckNach,
      stellungOk,
      stellungBemerkung: stellungBem.trim(),
      glykolOk: glykol ? glykolOk : null,
      wasserstandOk: behaelter ? wasserstandOk : null,
      behaelter,
      glykol,
      sollwerte: { sollVor: a.sollVor, sollNach: a.sollNach, sollAbstroem: a.sollAbstroem },
    };
    const id = await addCheck(applyCheckDate(check, datum));
    navigate(`/verlauf/${id}`);
  };

  return (
    <Page title="Wöchentliche Kontrolle">
      <AnlageBadge anlage={a} />
      <Alert tone="blue" icon={<Eye size={26} />} title="Nur ablesen, anschauen, aufschreiben.">
        Keine Testschaltung, keine Feuerwehrmeldung.
      </Alert>

      {step <= 6 && <StepHeader step={idx + 1} total={steps.length} title={TITLES[step - 1]} />}

      {step === 1 && (
        <Card className="space-y-3">
          <BarInput label="Manometer VOR Alarmventil (Ruhedruck)" value={vor} onChange={setVor} result={rVor} message={rangeMessage(rVor, a.sollVor)} autoFocus />
          {(rVor === 'low' || rVor === 'high') && <HelpHint text="Druck ausserhalb Sollbereich: nicht selbst nachregeln, notieren, Vorgesetzten und Fachfirma informieren." />}
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-3">
          <BarInput label="Manometer NACH Alarmventil (Hydrovar-Pumpe)" value={nach} onChange={setNach} result={rNach} message={rangeMessage(rNach, a.sollNach)} autoFocus />
          {order === false && (
            <Alert tone="red" title="Druck NACH ist nicht höher als Druck VOR!">
              VOR: {formatBar(input.druckVor)} · NACH: {formatBar(input.druckNach)}. Werte nochmals ablesen. Falls korrekt: Vorgesetzten und Fachfirma informieren.
            </Alert>
          )}
          {(rNach === 'low' || rNach === 'high') && <HelpHint text="Druck ausserhalb Sollbereich: nicht selbst nachregeln, notieren und melden." />}
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-3">
          <p className="text-lg font-semibold">Zeigen alle Stellungsanzeigen der Absperrorgane GRÜN?</p>
          <YesNo value={stellungOk} onChange={setStellungOk} />
          {stellungOk === false && (
            <>
              <TextArea label="Welche Anzeige / was ist auffällig?" value={stellungBem} onChange={setStellungBem} required />
              <HelpHint text="Anzeige bleibt rot: Schieberstellung prüfen, sonst Fachfirma und Feuerwehr informieren." />
            </>
          )}
        </Card>
      )}

      {step === 4 && behaelter && (
        <Card className="space-y-4">
          <p className="text-lg font-semibold">Ist der Wasserstand im Vorrats- oder Zwischenbehälter in Ordnung?</p>
          <YesNo value={wasserstandOk} onChange={setWasserstandOk} yes="in Ordnung" no="nicht in Ordnung" />
          {wasserstandOk === false && (
            <Alert tone="red" title="Wasserstand nicht in Ordnung">
              Notieren und sofort Vorgesetzten und Fachfirma informieren.
            </Alert>
          )}
        </Card>
      )}

      {step === 5 && glykol && (
        <Card className="space-y-3">
          <p className="text-lg font-semibold">Ist der Glykolstand im Vorratsbehälter in Ordnung?</p>
          <YesNo value={glykolOk} onChange={setGlykolOk} />
          {glykolOk === false && (
            <Alert tone="red" title="NICHT mit Wasser auffüllen!">
              Melden, Fachfirma nachfüllen lassen.
            </Alert>
          )}
        </Card>
      )}

      {step === 6 && (
        <Card className="space-y-3">
          <TextArea label="Bemerkung (optional)" value={bemerkung} onChange={setBemerkung} />
          <CheckDateField value={datum} onChange={setDatum} error={datumErr} />
          <TextInput label="Name" value={nameVal} onChange={setName} required />
          <SignaturePad value={sig} onChange={setSig} />
        </Card>
      )}

      {step === 7 && (
        <>
          <h2 className="text-2xl font-bold text-brand">Zusammenfassung</h2>
          <Card className="space-y-2">
            <SumRow label="Druck VOR" value={formatBar(input.druckVor)} ok={rVor === 'ok'} />
            <SumRow label="Druck NACH" value={formatBar(input.druckNach)} ok={rNach === 'ok' && order !== false} />
            <SumRow label="Stellungsanzeigen grün" value={stellungOk ? 'Ja' : 'Nein'} ok={!!stellungOk} />
            {behaelter && <SumRow label="Wasserstand Behälter" value={wasserstandOk ? 'in Ordnung' : 'nicht in Ordnung'} ok={!!wasserstandOk} />}
            {glykol && <SumRow label="Glykolstand in Ordnung" value={glykolOk ? 'Ja' : 'Nein'} ok={!!glykolOk} />}
            {datum && <SumRow label="Datum (nachgetragen)" value={fmtDateTime(new Date(datum))} />}
            <SumRow label="Name" value={nameVal} />
          </Card>
          {devs.length ? (
            <Alert tone="red" title="Gesamtstatus: ABWEICHUNG">
              <ul className="list-disc pl-5">
                {devs.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <p className="mt-2">Vorgesetzten und Fachfirma informieren.</p>
            </Alert>
          ) : (
            <Alert tone="green" title="Gesamtstatus: OK">Alle Werte im Sollbereich.</Alert>
          )}
          <Button variant="ok" className="w-full min-h-14 text-lg" onClick={save} disabled={saving}>
            <Save size={26} /> Kontrolle speichern
          </Button>
        </>
      )}

      {showMissing && <MissingList items={missing} />}

      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="outline" onClick={prev}>
          <ArrowLeft size={22} /> {step === 1 ? 'Abbrechen' : 'Zurück'}
        </Button>
        {step <= 6 && (
          <Button onClick={next}>
            {step === 6 ? 'Zusammenfassung' : 'Weiter'} <ArrowRight size={22} />
          </Button>
        )}
      </div>
    </Page>
  );
}

function SumRow({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex justify-between gap-3 border-b last:border-0 pb-2">
      <span className="text-gray-600">{label}</span>
      <span className={`font-bold ${ok === undefined ? '' : ok ? 'text-ok' : 'text-warn'}`}>{value}</span>
    </div>
  );
}
