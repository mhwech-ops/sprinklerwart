import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, BookOpen, CalendarCheck, CalendarClock, ChevronRight, History, LifeBuoy, Settings, ShieldCheck, Warehouse } from 'lucide-react';
import type { ReactNode } from 'react';
import { db } from '../lib/db';
import { navigate } from '../lib/router';
import { dueInfo, fmtDate } from '../lib/dates';
import type { AnyCheck } from '../lib/types';
import { useSettings } from '../lib/hooks';
import { StatusPill } from '../components/ui';
import { MONTHLY_DRAFT_KEY } from './Monthly';

function lastOf(kind: string) {
  return db.checks.where('kind').equals(kind).reverse().sortBy('datum').then((a) => a[0] as AnyCheck | undefined);
}

function Tile({ title, icon, last, interval, to, color }: { title: string; icon: ReactNode; last: AnyCheck | undefined; interval: number; to: string; color: string }) {
  const due = dueInfo(last?.datum, interval);
  return (
    <button onClick={() => navigate(to)} className={`relative w-full text-left rounded-3xl p-5 text-white shadow-md active:scale-[0.99] transition ${color}`}>
      {due.overdue && (
        <span className="absolute -top-2 -right-2 bg-attn text-white text-sm font-bold px-3 py-1.5 rounded-full shadow flex items-center gap-1 border-2 border-white">
          <AlertTriangle size={16} /> Fällig!
        </span>
      )}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">{icon}</div>
        <div className="flex-1">
          <div className="text-2xl font-bold leading-tight">{title}</div>
        </div>
        <ChevronRight size={32} />
      </div>
      <div className="mt-4 bg-white rounded-2xl p-3 text-gray-900 space-y-1 text-base">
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

function MenuItem({ icon, label, to }: { icon: ReactNode; label: string; to: string }) {
  return (
    <button onClick={() => navigate(to)} className="bg-white rounded-2xl shadow-sm min-h-24 p-3 flex flex-col items-center justify-center gap-2 text-brand font-semibold active:bg-brand/10">
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default function Home() {
  const settings = useSettings();
  const lastWeekly = useLiveQuery(() => lastOf('weekly'), []);
  const lastMonthly = useLiveQuery(() => lastOf('monthly'), []);
  const hasDraft = typeof localStorage !== 'undefined' && !!localStorage.getItem(MONTHLY_DRAFT_KEY);

  return (
    <div className="min-h-screen">
      <header className="bg-brand text-white safe-top">
        <div className="max-w-2xl mx-auto px-4 py-5 flex items-center gap-3">
          <ShieldCheck size={40} />
          <div>
            <div className="text-2xl font-black leading-tight">Sprinklerwart</div>
            <div className="opacity-90">{[settings.objekt, settings.standort].filter(Boolean).join(' – ') || 'Digitales Kontrollbuch'}</div>
          </div>
        </div>
      </header>
      <main className="max-w-2xl mx-auto p-4 space-y-5 safe-bottom">
        {hasDraft && (
          <button onClick={() => navigate('/monat')} className="w-full rounded-2xl bg-attn text-white p-4 font-bold text-lg flex items-center gap-3 animate-alarm">
            <AlertTriangle size={28} /> Monatliche Kontrolle läuft noch – fortsetzen
          </button>
        )}
        <Tile title="Wöchentliche Kontrolle" icon={<CalendarCheck size={36} />} last={lastWeekly} interval={7} to="/woche" color="bg-brand" />
        <Tile title="Monatliche Funktionskontrolle" icon={<CalendarClock size={36} />} last={lastMonthly} interval={31} to="/monat" color="bg-[#163A5B]" />
        <div className="grid grid-cols-2 gap-3">
          <MenuItem icon={<History size={30} />} label="Verlauf" to="/verlauf" />
          <MenuItem icon={<Warehouse size={30} />} label="Lager-Check" to="/lager" />
          <MenuItem icon={<BookOpen size={30} />} label="Regeln" to="/regeln" />
          <MenuItem icon={<LifeBuoy size={30} />} label="Wenn etwas nicht stimmt" to="/hilfe" />
          <MenuItem icon={<Settings size={30} />} label="Einstellungen" to="/einstellungen" />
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
