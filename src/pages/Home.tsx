import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, BookOpen, CalendarRange, ClipboardList, FileText, Building2, CalendarCheck, CalendarClock, ChevronRight, History, LifeBuoy, Settings, ShieldCheck, Warehouse } from 'lucide-react';
import type { ReactNode } from 'react';
import { db } from '../lib/db';
import { navigate } from '../lib/router';
import { dueInfo, fmtDate } from '../lib/dates';
import type { Anlage, AnyCheck } from '../lib/types';
import { selectAnlage, useCurrentAnlage, useSettings } from '../lib/hooks';
import { anlageLabel } from '../lib/defaults';
import { StatusPill } from '../components/ui';
import { useState } from 'react';
import { kontrollbuchPdf } from '../lib/kontrollbuchPdf';
import { AnlageFotosButton } from '../components/AnlageFotos';
import { downloadBlob } from '../lib/csv';
import { monthKey, monthLabel } from '../lib/dates';
import type { Settings as AppSettings } from '../lib/types';
import { MONTHLY_DRAFT_KEY, loadDraft } from './Monthly';

const WEEK = 7;
const MONTH = 31;
const YEAR = 366;

/** Letzte Kontrolle je Anlage und Art */
function useLastChecks() {
  return useLiveQuery(async () => {
    const all = await db.checks.where('kind').anyOf('weekly', 'monthly', 'yearly').toArray();
    const map = new Map<string, AnyCheck>();
    for (const c of all) {
      const k = `${c.anlageId}-${c.kind}`;
      const prev = map.get(k);
      if (!prev || prev.datum < c.datum) map.set(k, c);
    }
    return map;
  }, []);
}

function Tile({ title, icon, last, interval, to, color }: { title: string; icon: ReactNode; last: AnyCheck | undefined; interval: number; to: string; color: string }) {
  const due = dueInfo(last?.datum, interval);
  return (
    <button onClick={() => navigate(to)} className={`relative w-full text-left rounded-2xl p-3 text-white shadow-md active:scale-[0.99] transition ${color}`}>
      {due.overdue && (
        <span className="absolute -top-2 -right-2 bg-attn text-white text-sm font-bold px-3 py-1.5 rounded-full shadow flex items-center gap-1 border-2 border-white">
          <AlertTriangle size={16} /> Fällig!
        </span>
      )}
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">{icon}</div>
        <div className="flex-1">
          <div className="text-xl font-bold leading-tight">{title}</div>
        </div>
        <ChevronRight size={32} />
      </div>
      <div className="mt-3 bg-white rounded-xl p-2.5 text-gray-900 space-y-1 text-base">
        <div className="flex items-center justify-between gap-2">
          <span className="text-gray-600">Letzte:</span>
          {last ? (
            <span className="flex items-center gap-2 font-semibold">
              {fmtDate(last.datum)} <StatusPill status={last.status} />
            </span>
          ) : (
            <span className="font-semibold text-warn">noch keine</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-gray-600">Nächste fällig:</span>
          <span className={`font-semibold ${due.overdue ? 'text-attn' : ''}`}>
            {due.dueDate ? fmtDate(due.dueDate) : 'jetzt'}
            {due.overdue && last ? ` (überfällig)` : ''}
          </span>
        </div>
      </div>
    </button>
  );
}

function AnlageChip({ a, active, overdue, onClick }: { a: Anlage; active: boolean; overdue: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`relative min-h-14 rounded-xl border-2 px-3 py-1.5 text-left transition ${
        active ? 'bg-brand border-brand text-white shadow-md' : 'bg-white border-gray-300 text-gray-900'
      }`}
    >
      {overdue && <span className="absolute top-2 right-2 w-3.5 h-3.5 rounded-full bg-attn border-2 border-white" aria-label="Kontrolle fällig" />}
      <div className="font-bold text-lg leading-tight pr-4">{a.name}</div>
      {a.bereich && <div className={`text-sm leading-tight ${active ? 'opacity-90' : 'text-gray-600'}`}>{a.bereich}</div>}
    </button>
  );
}

function MenuItem({ icon, label, to }: { icon: ReactNode; label: string; to: string }) {
  return (
    <button onClick={() => navigate(to)} className="bg-white rounded-xl shadow-sm min-h-16 p-2 flex flex-col items-center justify-center gap-1 text-brand font-semibold active:bg-brand/10">
      {icon}
      <span>{label}</span>
    </button>
  );
}

/** Kontrollbuch-Seite (PDF) direkt von der Startseite: Monat + Anlage(n) waehlen */
function KontrollbuchCard({ anlage, anlagen, settings }: { anlage: Anlage; anlagen: Anlage[]; settings: AppSettings }) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return monthKey(d);
  });
  const [month, setMonth] = useState(months[0]);
  const [alle, setAlle] = useState(false);
  const [busy, setBusy] = useState(false);
  const multi = anlagen.length > 1;

  const create = async () => {
    setBusy(true);
    try {
      const targets = (alle && multi ? anlagen : [anlage]).map((a) => ({ id: a.id!, name: anlageLabel(a) }));
      const ids = new Set(targets.map((t) => t.id));
      const list = (await db.checks.toArray()).filter((c) => monthKey(c.datum) === month && ids.has(c.anlageId!));
      const suffix = alle && multi ? '' : `_${anlage.name.replace(/\s+/g, '-')}`;
      await downloadBlob(kontrollbuchPdf(list, month, settings, targets).output('blob'), `Kontrollbuch_${month}${suffix}.pdf`, 'application/pdf');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm p-3 space-y-2">
      <h2 className="font-bold text-brand flex items-center gap-2">
        <BookOpen size={20} /> Kontrollbuch-Seite (PDF)
      </h2>
      <div className="flex gap-2">
        <select aria-label="Monat" value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1 min-w-0 h-12 rounded-xl border-2 border-gray-300 px-2 bg-white">
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        {multi && (
          <select aria-label="Anlagen" value={alle ? 'alle' : 'eine'} onChange={(e) => setAlle(e.target.value === 'alle')} className="flex-1 min-w-0 h-12 rounded-xl border-2 border-gray-300 px-2 bg-white">
            <option value="eine">{anlage.name}</option>
            <option value="alle">Alle Anlagen</option>
          </select>
        )}
      </div>
      <button onClick={() => void create()} disabled={busy} className="w-full min-h-12 rounded-xl bg-brand text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60">
        <FileText size={22} /> {busy ? 'Wird erstellt …' : 'PDF erstellen'}
      </button>
    </section>
  );
}

export default function Home() {
  const settings = useSettings();
  const { anlage, anlagen } = useCurrentAnlage();
  const last = useLastChecks();
  const draft = loadDraft();
  const draftAnlage = draft ? anlagen?.find((a) => a.id === draft.anlageId) : undefined;

  const isOverdue = (a: Anlage) =>
    !!last && (dueInfo(last.get(`${a.id}-weekly`)?.datum, WEEK).overdue || dueInfo(last.get(`${a.id}-monthly`)?.datum, MONTH).overdue);

  return (
    <div className="min-h-screen">
      <header className="bg-brand text-white safe-top">
        <div className="max-w-3xl mx-auto px-3 py-3 flex items-center gap-3">
          <ShieldCheck size={40} />
          <div>
            <div className="text-2xl font-black leading-tight">Sprinklerwart</div>
            <div className="opacity-90">{[settings.objekt, settings.standort].filter(Boolean).join(' – ') || 'Digitales Kontrollbuch'}</div>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-3 space-y-3 safe-bottom">
        {draft && typeof localStorage !== 'undefined' && localStorage.getItem(MONTHLY_DRAFT_KEY) && (
          <button onClick={() => navigate('/monat')} className="w-full rounded-2xl bg-attn text-white p-4 font-bold text-lg flex items-center gap-3 animate-alarm text-left">
            <AlertTriangle size={28} className="shrink-0" /> Monatliche Kontrolle läuft noch{draftAnlage ? ` – ${anlageLabel(draftAnlage)}` : ''}. Fortsetzen
          </button>
        )}

        {anlagen && anlagen.length > 1 && (
          <section className="space-y-2">
            <h2 className="font-bold text-gray-700 flex items-center gap-2">
              <Building2 size={20} /> Anlage wählen
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {anlagen.map((a) => (
                <AnlageChip key={a.id} a={a} active={a.id === anlage?.id} overdue={isOverdue(a)} onClick={() => selectAnlage(a.id!)} />
              ))}
            </div>
          </section>
        )}
        {anlagen && anlagen.length === 1 && anlage && (
          <div className="flex items-center gap-2 text-brand font-bold text-lg">
            <Building2 size={22} /> {anlageLabel(anlage)}
          </div>
        )}

        {anlage?.fotos?.length ? (
          <div className="flex items-center justify-between gap-2 bg-white rounded-2xl shadow-sm p-2 pl-3">
            <span className="font-semibold text-gray-700">{anlage.fotos.length} Foto{anlage.fotos.length > 1 ? 's' : ''} mit Komponenten</span>
            <AnlageFotosButton anlage={anlage} />
          </div>
        ) : null}
        {anlage && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Tile title="Wöchentliche Kontrolle" icon={<CalendarCheck size={36} />} last={last?.get(`${anlage.id}-weekly`)} interval={WEEK} to="/woche" color="bg-brand" />
            <Tile title="Monatliche Funktionskontrolle" icon={<CalendarClock size={36} />} last={last?.get(`${anlage.id}-monthly`)} interval={MONTH} to="/monat" color="bg-[#163A5B]" />
            <Tile title="Jährliche Kontrolle" icon={<CalendarRange size={36} />} last={last?.get(`${anlage.id}-yearly`)} interval={YEAR} to="/jahr" color="bg-glycol" />
          </div>
        )}
        {anlage && anlagen && <KontrollbuchCard anlage={anlage} anlagen={anlagen} settings={settings} />}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <MenuItem icon={<History size={30} />} label="Verlauf" to="/verlauf" />
          <MenuItem icon={<Warehouse size={30} />} label="Lager-Check" to="/lager" />
          <MenuItem icon={<ClipboardList size={30} />} label="Meldungen & Wartung" to="/meldungen" />
          <MenuItem icon={<BookOpen size={30} />} label="Regeln" to="/regeln" />
          <MenuItem icon={<LifeBuoy size={30} />} label="Wenn etwas nicht stimmt" to="/hilfe" />
          <MenuItem icon={<Settings size={30} />} label="Einstellungen" to="/einstellungen" />
          <MenuItem icon={<Building2 size={30} />} label="Anlagen verwalten" to="/anlagen" />
        </div>
        {!settings.telFeuerwehr && (
          <button onClick={() => navigate('/einstellungen')} className="w-full text-left rounded-2xl border-l-8 border-attn bg-attn/10 p-4 font-semibold">
            Bitte zuerst in den Einstellungen die Telefonnummern (Feuerwehr / Alarmzentrale, Fachfirma, Vorgesetzter) erfassen.
          </button>
        )}
        <p className="text-sm text-gray-600 text-center">
          Alle Daten bleiben auf diesem Gerät. Massgebend sind die Sollwerte an der Anlage / im Kontrollbuch.
        </p>
      </main>
    </div>
  );
}
