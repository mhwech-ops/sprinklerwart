import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, ArrowLeft, ArrowRight, Ban, Clock, Droplets, Play, Save, Siren } from 'lucide-react';
import { Alert, BarInput, Button, CallButton, Card, CheckDateField, CheckRow, MissingList, Page, StepHeader, TextArea, TextInput, YesNo } from '../components/ui';
import { SignaturePad } from '../components/SignaturePad';
import { TimerBar } from '../components/TimerBar';
import { HelpHint } from '../components/HelpSheet';
import { db, addCheck } from '../lib/db';
import { applyCheckDate, checkDateError } from '../lib/edit';
import { DEFAULT_SETTINGS } from '../lib/defaults';
import { canFinish, monthlySteps, monthlyDeviations, newMonthlyData, openItems, schieberComplete } from '../lib/monthly';
import { restartTimer, startTimer, stopTimer, formatDuration } from '../lib/timer';
import { checkRange, formatBar, isIdealTime, isUnfavourableTime, nachGreaterThanVor, parseBar, rangeMessage } from '../lib/validation';
import { fmtTime } from '../lib/dates';
import { navigate } from '../lib/router';
import { unlockAudio } from '../lib/alarm';
import type { Anlage, MonthlyCheck, MonthlyData, SchieberCheck, Settings } from '../lib/types';
import { useCurrentAnlage } from '../lib/hooks';
import { anlageLabel, hasGlykol } from '../lib/defaults';
import { AnlageBadge } from '../components/AnlageBadge';

export const MONTHLY_DRAFT_KEY = 'sprinklerwart.monthlyDraft';

interface Draft {
  step: number;
  data: MonthlyData;
  /** Anlage, fuer die die laufende Kontrolle gilt */
  anlageId?: number;
  /** Manuell gewaehltes Datum (Nachtrag), null/fehlt = jetzt */
  datum?: string | null;
}

const TITLES = [
  'A1 · Zeitpunkt prüfen',
  'A2 · Feuerwehr / Alarmzentrale informieren',
  'A3 · Testmodus setzen',
  'B4 · Schiebergängigkeit',
  'B5 · Probealarm',
  'B6 · Abströmprüfung 2-Zoll-Hahn',
  'C7 · Druck wiederhergestellt',
  'C8 · Schnüffelventil',
  'C9 · Memory quittieren, Testmodus beenden',
  'C10 · Glykol-Bestätigung',
  'C11 · Feuerwehr zurückmelden',
  'C12 · Lager & bauliche Gegebenheiten',
  'C13 · Endkontrolle',
  'C14 · Abschluss',
];
const TOTAL = TITLES.length;

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(MONTHLY_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

export default function Monthly() {
  const stored = useLiveQuery(() => db.settings.get('main').then((x) => x ?? null), []);
  const { anlage: current, anlagen } = useCurrentAnlage();
  if (stored === undefined || !anlagen || !current) return <Page title="Monatliche Funktionskontrolle"><p>Lade …</p></Page>;
  const settings: Settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  // Laeuft schon eine Kontrolle, gilt deren Anlage
  const draft = loadDraft();
  const anlage = (draft?.anlageId !== undefined && anlagen.find((a) => a.id === draft.anlageId)) || current;
  return <MonthlyWizard key={anlage.id} settings={settings} anlage={anlage} />;
}

function MonthlyWizard({ settings: s, anlage: a }: { settings: Settings; anlage: Anlage }) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft() ?? { step: 0, data: newMonthlyData(a, s.sprinklerwart, Date.now()), anlageId: a.id });
  const [showMissing, setShowMissing] = useState(false);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const { step, data: d } = draft;
  const datumErr = checkDateError(draft.datum ?? null);
  const glykol = hasGlykol(a);
  const steps = monthlySteps(TOTAL, glykol);
  const idx = steps.indexOf(step);
  const nextStep = (n: number) => steps.find((x) => x > n) ?? n;
  const prevStep = (n: number) => [...steps].reverse().find((x) => x < n) ?? 1;

  // Entwurf sichern (ueberlebt Neuladen / Hilfe-Seite / Akku leer)
  useEffect(() => {
    if (step > 0) localStorage.setItem(MONTHLY_DRAFT_KEY, JSON.stringify(draft));
  }, [draft, step]);

  const update = (patch: Partial<MonthlyData>) => setDraft((dr) => ({ ...dr, data: { ...dr.data, ...patch } }));
  const goto = (n: number) => {
    setShowMissing(false);
    setDraft((dr) => ({ ...dr, step: n }));
    window.scrollTo(0, 0);
  };

  const now = new Date();
  const unfavourable = isUnfavourableTime(now);

  // Pflicht-Gates fuer die Vorbereitung (hart), sonst weich
  const stepMissing = (n: number): string[] => {
    switch (n) {
      case 1: return d.zeitWarnungBestaetigt ? [] : ['Zeitpunkt bestätigen'];
      case 2: return d.feuerwehrInformiert ? [] : ['Feuerwehr / Alarmzentrale informiert'];
      case 3: return d.timer ? [] : ['Testmodus setzen und Timer starten'];
      default: return [];
    }
  };
  const softMissing = (n: number): string[] => {
    const all = openItems(d, a);
    const map: Record<number, (x: string) => boolean> = {
      4: (x) => x.startsWith('Schieber'),
      5: (x) => x.startsWith('Probealarm') || x.startsWith('Alarmprobeventil'),
      6: (x) => x.startsWith('Abström') || x.startsWith('2-Zoll'),
      7: (x) => x.startsWith('Druck'),
      8: (x) => x.startsWith('Schnüffel'),
      9: (x) => x.startsWith('Memory'),
      10: (x) => x.startsWith('Glykol'),
      11: (x) => x.startsWith('Feuerwehr zurück'),
      12: (x) => x.startsWith('Lager'),
      13: (x) => x.startsWith('Endkontrolle') || x.startsWith('Abweichung') || x.startsWith('Bemerkung'),
    };
    return map[n] ? all.filter(map[n]) : [];
  };

  const next = () => {
    if (step === 1 && !unfavourable && !d.zeitWarnungBestaetigt) {
      update({ zeitWarnungBestaetigt: true });
      goto(2);
      return;
    }
    if (stepMissing(step).length) {
      setShowMissing(true);
      return;
    }
    goto(nextStep(step));
  };

  const devs = monthlyDeviations(d, a);
  const open = openItems(d, a);

  const finish = async () => {
    if (!canFinish(d, a) || datumErr) {
      setShowMissing(true);
      return;
    }
    const end = Date.now();
    const timer = d.timer ? stopTimer(d.timer, end) : null;
    const check: MonthlyCheck = {
      kind: 'monthly',
      datum: new Date(end).toISOString(),
      name: d.name.trim(),
      status: devs.length ? 'abweichung' : 'ok',
      abweichungen: devs,
      bemerkung: d.bemerkung.trim(),
      unterschrift: d.unterschrift,
      objekt: s.objekt,
      anlageId: a.id!,
      anlageName: anlageLabel(a),
      glykol,
      data: { ...d, timer },
      endeAt: end,
      dauerMs: end - d.startedAt,
      sollwerte: { sollVor: a.sollVor, sollNach: a.sollNach, sollAbstroem: a.sollAbstroem },
    };
    const id = await addCheck(applyCheckDate(check, draft.datum ?? null));
    localStorage.removeItem(MONTHLY_DRAFT_KEY);
    navigate(`/verlauf/${id}`);
  };

  const abort = async () => {
    const started = d.feuerwehrInformiert || d.timer;
    if (started) {
      const end = Date.now();
      const check: MonthlyCheck = {
        kind: 'monthly',
        datum: new Date(end).toISOString(),
        name: d.name.trim() || s.sprinklerwart,
        status: 'abgebrochen',
        abweichungen: ['Kontrolle abgebrochen', ...open.map((o) => `Offen: ${o}`)],
        bemerkung: d.bemerkung.trim(),
        unterschrift: d.unterschrift,
        objekt: s.objekt,
        anlageId: a.id!,
        anlageName: anlageLabel(a),
        glykol,
        data: { ...d, timer: d.timer ? stopTimer(d.timer, end) : null },
        endeAt: end,
        dauerMs: end - d.startedAt,
        sollwerte: { sollVor: a.sollVor, sollNach: a.sollNach, sollAbstroem: a.sollAbstroem },
      };
      await addCheck(check);
    }
    localStorage.removeItem(MONTHLY_DRAFT_KEY);
    navigate('/');
  };

  const setSchieber = (i: number, patch: Partial<SchieberCheck>) =>
    update({ schieber: d.schieber.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const rAb = checkRange(parseBar(d.abstroemDruck), a.sollAbstroem);
  const vor = parseBar(d.rueckDruckVor);
  const nach = parseBar(d.rueckDruckNach);
  const rVor = checkRange(vor, a.sollVor);
  const rNach = checkRange(nach, a.sollNach);
  const order = nachGreaterThanVor(vor, nach);

  // ------------- Startbildschirm -------------
  if (step === 0) {
    return (
      <Page title="Monatliche Funktionskontrolle">
        <AnlageBadge anlage={a} />
        <Alert tone="red" title="Echte Eingriffe an der Anlage.">
          Nur mit Einweisung, nie unter Zeitdruck.
        </Alert>
        <Card className="space-y-2">
          <p className="font-semibold">Ablauf:</p>
          <ol className="list-decimal pl-6 space-y-1">
            <li><b>A – Vorbereitung:</b> Zeitpunkt, Feuerwehr informieren, Testmodus (10-Min.-Timer)</li>
            <li><b>B – Prüfschritte:</b> Schieber, Probealarm, Abströmprüfung</li>
            <li><b>C – Rückstellung:</b> Druck, Schnüffelventil, Memory, {glykol ? 'Glykol, ' : ''}Feuerwehr zurückmelden, Lager &amp; bauliche Gegebenheiten, Endkontrolle</li>
          </ol>
        </Card>
        <Button className="w-full min-h-14 text-lg" onClick={() => setDraft({ step: 1, data: newMonthlyData(a, s.sprinklerwart, Date.now()), anlageId: a.id })}>
          <Play size={26} /> Kontrolle starten
        </Button>
        <Button variant="outline" className="w-full" onClick={() => navigate('/')}>
          Zurück
        </Button>
      </Page>
    );
  }

  return (
    <Page
      title="Monatliche Kontrolle"
      back={null}
      sub={d.timer && <TimerBar timer={d.timer} feuerwehrTel={s.telFeuerwehr} onRestart={() => update({ timer: restartTimer(d.timer!, Date.now()) })} />}
      right={
        <button onClick={() => setConfirmAbort(true)} className="px-3 h-12 rounded-xl bg-white/15 active:bg-white/30 font-semibold flex items-center gap-1">
          <Ban size={20} /> Abbrechen
        </button>
      }
    >
      <div className="text-brand font-bold">{anlageLabel(a)}</div>
      <StepHeader step={idx + 1} total={steps.length} title={TITLES[step - 1]} />

      {/* ---------- A1 Zeitpunkt ---------- */}
      {step === 1 && (
        <Card className="space-y-3">
          <div className="flex items-center gap-3 text-lg">
            <Clock size={28} className="text-brand" />
            <span>
              Jetzt: <b>{now.toLocaleDateString('de-CH', { weekday: 'long' })}, {fmtTime(now)}</b>
            </span>
          </div>
          {unfavourable ? (
            <>
              <Alert tone="orange" title="Ungünstiger Zeitpunkt!">
                Ideal ist Di–Do vormittags, <b>nie Freitagnachmittag</b> oder am Wochenende (Fachfirma / Feuerwehr schwer erreichbar).
              </Alert>
              <CheckRow
                checked={d.zeitWarnungBestaetigt}
                onChange={(v) => update({ zeitWarnungBestaetigt: v })}
                label="Ich habe die Warnung gelesen und führe die Kontrolle trotzdem durch."
                required
              />
            </>
          ) : (
            <Alert tone={isIdealTime(now) ? 'green' : 'blue'} title={isIdealTime(now) ? 'Guter Zeitpunkt.' : 'Zeitpunkt in Ordnung.'}>
              Ideal ist Di–Do vormittags.
            </Alert>
          )}
        </Card>
      )}

      {/* ---------- A2 Feuerwehr ---------- */}
      {step === 2 && (
        <Card className="space-y-3">
          <Alert tone="red" icon={<Siren size={26} />} title="Zuerst Feuerwehr / Alarmzentrale anrufen!">
            Ein Fehlalarm kostet ca. <b>CHF 1'200.–</b>. Melden: Objekt, Grund (monatliche Sprinklerkontrolle), voraussichtliche Dauer.
          </Alert>
          <CallButton number={s.telFeuerwehr} label="Anrufen" className="w-full min-h-14 text-lg" />
          <CheckRow
            checked={d.feuerwehrInformiert}
            onChange={(v) => update({ feuerwehrInformiert: v, feuerwehrInformiertAt: v ? Date.now() : null })}
            label="Feuerwehr / Alarmzentrale informiert"
            hint={d.feuerwehrInformiertAt ? `Uhrzeit: ${fmtTime(d.feuerwehrInformiertAt)}` : 'Uhrzeit wird automatisch gespeichert'}
            required
          />
        </Card>
      )}

      {/* ---------- A3 Testmodus ---------- */}
      {step === 3 && (
        <Card className="space-y-3">
          <p>Testmodus an der Brandmeldezentrale setzen. Danach den Timer starten – der Testmodus gilt <b>maximal {s.timerMinuten} Minuten</b>.</p>
          {!d.feuerwehrInformiert && <Alert tone="red" title="Feuerwehr noch nicht informiert!" />}
          {d.timer ? (
            <Alert tone="green" title={`Timer läuft seit ${fmtTime(d.timer.firstStartedAt)}`}>
              Der Countdown bleibt oben immer sichtbar. Ab 3 Min. Rest orange + Vibration, ab 1 Min. rot + Ton.
            </Alert>
          ) : (
            <Button
              variant="attn"
              className="w-full min-h-16 text-lg"
              disabled={!d.feuerwehrInformiert}
              onClick={() => {
                unlockAudio();
                update({ timer: startTimer(s.timerMinuten * 60_000, Date.now()) });
              }}
            >
              <Play size={28} /> Testmodus gesetzt – Timer starten
            </Button>
          )}
        </Card>
      )}

      {/* ---------- B4 Schieber ---------- */}
      {step === 4 && (
        <>
          <p>Pro Schieber der Reihe nach abhaken:</p>
          {d.schieber.length === 0 && <Alert tone="orange" title="Keine Schieber erfasst">Liste in den Einstellungen pflegen.</Alert>}
          {d.schieber.map((x, i) => (
            <Card key={i} className={`space-y-2 border-2 ${schieberComplete(x) ? 'border-ok' : 'border-transparent'}`}>
              <div className="font-bold text-lg text-brand">{x.name}</div>
              <CheckRow checked={x.bewegt} onChange={(v) => setSchieber(i, { bewegt: v })} label="1. Schieber bewegt" />
              <CheckRow checked={x.stoerung} onChange={(v) => setSchieber(i, { stoerung: v })} label="2. Störungsmeldung erschienen" />
              <CheckRow checked={x.offen} onChange={(v) => setSchieber(i, { offen: v })} label="3. Zurück in Offen-Stellung (grün)" />
              <CheckRow checked={x.quittiert} onChange={(v) => setSchieber(i, { quittiert: v })} label="4. Über Memory quittiert" />
            </Card>
          ))}
          <HelpHint text="Anzeige bleibt rot oder Störung nicht quittierbar?" />
        </>
      )}

      {/* ---------- B5 Probealarm ---------- */}
      {step === 5 && (
        <Card className="space-y-3">
          <CheckRow checked={d.probealarmAusgeloest} onChange={(v) => update({ probealarmAusgeloest: v })} label="Probealarm über Alarmprobeventil ausgelöst" required />
          <p className="font-semibold text-lg">Alarm angezeigt / Glocke gehört?</p>
          <YesNo value={d.alarmAngezeigt} onChange={(v) => update({ alarmAngezeigt: v })} />
          {d.alarmAngezeigt === false && (
            <Alert tone="red" title="Kein Alarm!">Als Abweichung festhalten und Fachfirma informieren.</Alert>
          )}
          <CheckRow checked={d.alarmprobeventilGeschlossen} onChange={(v) => update({ alarmprobeventilGeschlossen: v })} label="Alarmprobeventil wieder geschlossen" required />
        </Card>
      )}

      {/* ---------- B6 Abstroemung ---------- */}
      {step === 6 && (
        <Card className="space-y-3">
          {glykol && <Alert tone="teal" icon={<Droplets size={26} />} title="Nicht im Glykol-Bereich ohne Rücksprache." />}
          <BarInput label="Druck beim Abströmen (2-Zoll-Entleerhahn)" value={d.abstroemDruck} onChange={(v) => update({ abstroemDruck: v })} result={rAb} message={rangeMessage(rAb, a.sollAbstroem)} />
          <CheckRow checked={d.hahnGeschlossen} onChange={(v) => update({ hahnGeschlossen: v })} label="2-Zoll-Hahn wieder geschlossen" required />
        </Card>
      )}

      {/* ---------- C7 Druck ---------- */}
      {step === 7 && (
        <Card className="space-y-4">
          <p>Druck über die Pumpen wiederhergestellt? Manometer erneut ablesen:</p>
          <BarInput label="Druck VOR Alarmventil" value={d.rueckDruckVor} onChange={(v) => update({ rueckDruckVor: v })} result={rVor} message={rangeMessage(rVor, a.sollVor)} />
          <BarInput label="Druck NACH Alarmventil" value={d.rueckDruckNach} onChange={(v) => update({ rueckDruckNach: v })} result={rNach} message={rangeMessage(rNach, a.sollNach)} />
          {order === false && (
            <Alert tone="red" title="Druck NACH ist nicht höher als Druck VOR!">VOR {formatBar(vor)} · NACH {formatBar(nach)}</Alert>
          )}
          {(rVor === 'low' || rVor === 'high' || rNach === 'low' || rNach === 'high') && (
            <HelpHint text="Druck baut sich nicht auf oder liegt ausserhalb Soll?" />
          )}
        </Card>
      )}

      {/* ---------- C8 ---------- */}
      {step === 8 && (
        <Card className="space-y-3">
          <CheckRow checked={d.schnueffelventil} onChange={(v) => update({ schnueffelventil: v })} label="Schnüffelventil bedient" required />
        </Card>
      )}

      {/* ---------- C9 ---------- */}
      {step === 9 && (
        <Card className="space-y-3">
          <CheckRow
            checked={d.testmodusBeendet}
            onChange={(v) => {
              const t = Date.now();
              update({
                testmodusBeendet: v,
                testmodusBeendetAt: v ? t : null,
                timer: d.timer ? (v ? stopTimer(d.timer, t) : { ...d.timer, stoppedAt: null }) : null,
              });
            }}
            label="Memory quittiert, Testmodus beendet"
            hint={d.testmodusBeendetAt ? `Beendet um ${fmtTime(d.testmodusBeendetAt)} – Timer gestoppt` : 'Stoppt den Timer'}
            required
          />
        </Card>
      )}

      {/* ---------- C10 Glykol ---------- */}
      {step === 10 && glykol && (
        <Card className="space-y-3">
          <Alert tone="teal" icon={<Droplets size={26} />} title="Glykol-System: nie Frischwasser einspeisen!" />
          <CheckRow checked={d.glykolBestaetigt} onChange={(v) => update({ glykolBestaetigt: v })} label="Es wurde kein Frischwasser ins Glykol-System eingespeist." required />
        </Card>
      )}

      {/* ---------- C11 Feuerwehr zurueck ---------- */}
      {step === 11 && (
        <Card className="space-y-3">
          {!d.testmodusBeendet && <Alert tone="orange" title="Testmodus ist noch nicht beendet (Schritt C9)." />}
          <CallButton number={s.telFeuerwehr} label="Feuerwehr / Alarmzentrale" variant="primary" className="w-full" />
          <CheckRow
            checked={d.feuerwehrZurueck}
            onChange={(v) => update({ feuerwehrZurueck: v, feuerwehrZurueckAt: v ? Date.now() : null })}
            label="Feuerwehr zurückgemeldet (Kontrolle beendet)"
            hint={d.feuerwehrZurueckAt ? `Uhrzeit: ${fmtTime(d.feuerwehrZurueckAt)}` : 'Uhrzeit wird automatisch gespeichert'}
            required
          />
        </Card>
      )}

      {/* ---------- C12 Lager / bauliche Gegebenheiten (Kontrollbuch Pkt. 6 + 7) ---------- */}
      {step === 12 && (
        <Card className="space-y-4">
          <p className="text-lg font-semibold">Lagernutzung, bauliche Gegebenheiten</p>
          <p className="text-gray-600 -mt-3">Nutzung unverändert? Keine Umbauten, neuen Wände, Decken oder Einbauten, die den Sprinklerschutz behindern?</p>
          <YesNo value={d.lagernutzungOk ?? null} onChange={(v) => update({ lagernutzungOk: v })} yes="in Ordnung" no="nicht in Ordnung" />
          <p className="text-lg font-semibold pt-2">Zulässige Lagerhöhen und Mindestabstände Lagergut zu Sprinkler</p>
          <p className="text-gray-600 -mt-3">Lagerhöhen eingehalten, genügend Abstand unter den Sprinklerköpfen?</p>
          <YesNo value={d.lagerhoehenOk ?? null} onChange={(v) => update({ lagerhoehenOk: v })} yes="in Ordnung" no="nicht in Ordnung" />
          {(d.lagernutzungOk === false || d.lagerhoehenOk === false) && (
            <Alert tone="red" title="Mangel festgestellt">Bei der Endkontrolle als Abweichung melden und Bemerkung erfassen.</Alert>
          )}
        </Card>
      )}

      {/* ---------- C13 Endkontrolle ---------- */}
      {step === 13 && (
        <Card className="space-y-3">
          <p className="font-semibold">Alles Pflicht:</p>
          <CheckRow checked={d.endAnzeigenGruen} onChange={(v) => update({ endAnzeigenGruen: v })} label="Alle Anzeigen GRÜN" required />
          <CheckRow checked={d.endKeineMemory} onChange={(v) => update({ endKeineMemory: v })} label="Keine offenen Memory-Meldungen" required />
          <CheckRow checked={d.endSchieberOffen} onChange={(v) => update({ endSchieberOffen: v })} label="Alle Schieber offen" required />
          <CheckRow checked={d.endVentileGeschlossen} onChange={(v) => update({ endVentileGeschlossen: v })} label="Alarmprobeventil und 2-Zoll-Hahn geschlossen" required />
          {devs.length === 0 ? (
            <CheckRow checked={d.endDrueckeSoll} onChange={(v) => update({ endDrueckeSoll: v })} label="Drücke im Sollbereich" required />
          ) : (
            <>
              <Alert tone="red" title="Abweichungen festgestellt:">
                <ul className="list-disc pl-5">{devs.map((x) => <li key={x}>{x}</li>)}</ul>
              </Alert>
              <CheckRow checked={d.abweichungGemeldet} onChange={(v) => update({ abweichungGemeldet: v })} label="Abweichung an Vorgesetzten / Fachfirma gemeldet" required />
              <TextArea label="Bemerkung zur Abweichung" value={d.bemerkung} onChange={(v) => update({ bemerkung: v })} required />
            </>
          )}
        </Card>
      )}

      {/* ---------- C14 Abschluss ---------- */}
      {step === 14 && (
        <>
          <Card className="space-y-3">
            {devs.length === 0 && <TextArea label="Bemerkung (optional)" value={d.bemerkung} onChange={(v) => update({ bemerkung: v })} />}
            <CheckDateField value={draft.datum ?? null} onChange={(v) => setDraft((dr) => ({ ...dr, datum: v }))} error={datumErr} />
            <TextInput label="Name" value={d.name} onChange={(v) => update({ name: v })} required />
            <SignaturePad value={d.unterschrift} onChange={(v) => update({ unterschrift: v })} />
          </Card>
          <Card className="space-y-1 text-base">
            <div className="font-bold text-lg text-brand mb-1">Protokoll</div>
            <Row l="Start" v={fmtTime(d.startedAt)} />
            <Row l="Feuerwehr informiert" v={d.feuerwehrInformiertAt ? fmtTime(d.feuerwehrInformiertAt) : '–'} />
            <Row l="Testmodus gesetzt" v={d.timer ? fmtTime(d.timer.firstStartedAt) : '–'} />
            <Row l="Timer-Neustarts" v={d.timer?.restarts.length ? d.timer.restarts.map(fmtTime).join(', ') : 'keine'} />
            <Row l="Testmodus beendet" v={d.testmodusBeendetAt ? fmtTime(d.testmodusBeendetAt) : '–'} />
            <Row l="Feuerwehr zurückgemeldet" v={d.feuerwehrZurueckAt ? fmtTime(d.feuerwehrZurueckAt) : '–'} />
            <Row l="Dauer bisher" v={formatDuration(Date.now() - d.startedAt)} />
          </Card>
          {open.length ? (
            <MissingList items={open} />
          ) : devs.length ? (
            <Alert tone="red" title="Gesamtstatus: ABWEICHUNG">{devs.join(' · ')}</Alert>
          ) : (
            <Alert tone="green" title="Alle Pflichtschritte erfüllt. Gesamtstatus: OK" />
          )}
          <Button variant="ok" className="w-full min-h-14 text-lg" disabled={open.length > 0} onClick={finish}>
            <Save size={26} /> Kontrolle abschliessen
          </Button>
        </>
      )}

      {showMissing && step < 13 && <MissingList items={stepMissing(step)} />}
      {step >= 4 && step < 13 && softMissing(step).length > 0 && (
        <div className="rounded-xl bg-attn/10 border-2 border-attn p-3 text-sm">
          <div className="font-bold text-[#9A4F0C] flex items-center gap-1"><AlertTriangle size={18} /> In diesem Schritt noch offen:</div>
          <ul className="list-disc pl-5">{softMissing(step).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="outline" onClick={() => goto(prevStep(step))} disabled={step === 1}>
          <ArrowLeft size={22} /> Zurück
        </Button>
        {step < TOTAL && (
          <Button onClick={next}>
            Weiter <ArrowRight size={22} />
          </Button>
        )}
      </div>

      {confirmAbort && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setConfirmAbort(false)}>
          <div className="bg-white rounded-3xl p-4 max-w-md w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-warn">Kontrolle abbrechen?</h2>
            <p>Anlage im <b>sicheren Zustand</b> lassen: alle Schieber offen, alle Anzeigen grün, Ventile und Hahn geschlossen.</p>
            {d.timer && !d.testmodusBeendet && <Alert tone="red" title="Testmodus beenden und Feuerwehr zurückmelden!" />}
            {d.timer && !d.feuerwehrZurueck && <CallButton number={s.telFeuerwehr} label="Feuerwehr" className="w-full" />}
            <p className="text-sm text-gray-600">
              {d.feuerwehrInformiert || d.timer ? 'Der Abbruch wird im Verlauf protokolliert (Status rot).' : 'Es wurde noch nichts protokolliert.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setConfirmAbort(false)}>Weiter prüfen</Button>
              <Button variant="danger" onClick={abort}>Abbrechen</Button>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}

function Row({ l, v }: { l: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-gray-600">{l}</span>
      <span className="font-semibold text-right">{v}</span>
    </div>
  );
}

