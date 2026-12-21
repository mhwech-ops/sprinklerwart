import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Download, FileJson, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import { Alert, Button, Card, Page, StatusPill } from '../components/ui';
import { PressureChart, type Point } from '../components/PressureChart';
import { db, exportBackup, importBackup, validateBackup } from '../lib/db';
import { useSettings } from '../lib/hooks';
import { fmtDate, fmtTime, monthKey, monthLabel } from '../lib/dates';
import { checksToCsv, downloadBlob, kindLabel } from '../lib/csv';
import { monthReportPdf } from '../lib/pdf';
import { parseBar } from '../lib/validation';
import { navigate } from '../lib/router';
import type { AnyCheck } from '../lib/types';

export default function History() {
  const s = useSettings();
  const checks = useLiveQuery(() => db.checks.orderBy('datum').reverse().toArray(), []) ?? [];
  const [kind, setKind] = useState<'all' | 'weekly' | 'monthly' | 'lager'>('all');
  const [month, setMonth] = useState<string>('all');
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const months = useMemo(() => Array.from(new Set(checks.map((c) => monthKey(c.datum)))).sort().reverse(), [checks]);
  const filtered = checks.filter((c) => (kind === 'all' || c.kind === kind) && (month === 'all' || monthKey(c.datum) === month));

  const points: Point[] = checks.flatMap((c: AnyCheck) => {
    if (c.kind === 'weekly') return [{ t: new Date(c.datum).getTime(), vor: c.druckVor, nach: c.druckNach }];
    if (c.kind === 'monthly' && c.status !== 'abgebrochen')
      return [{ t: new Date(c.datum).getTime(), vor: parseBar(c.data.rueckDruckVor), nach: parseBar(c.data.rueckDruckNach) }];
    return [];
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const reportMonth = month === 'all' ? monthKey(new Date()) : month;

  const doImport = async (f: File) => {
    try {
      const json = JSON.parse(await f.text());
      if (!validateBackup(json)) throw new Error('Keine gültige Sprinklerwart-Sicherung.');
      if (!confirm(`Sicherung vom ${fmtDate(json.exportedAt)} mit ${json.checks.length} Kontrollen einlesen?\n\nACHTUNG: Alle aktuellen Daten auf diesem Gerät werden ersetzt.`)) return;
      const n = await importBackup(json);
      setMsg({ tone: 'green', text: `${n} Kontrollen wiederhergestellt.` });
    } catch (e) {
      setMsg({ tone: 'red', text: `Import fehlgeschlagen: ${(e as Error).message}` });
    }
  };

  return (
    <Page title="Verlauf">
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-sm font-semibold text-gray-600">Art</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="w-full h-14 rounded-xl border-2 border-gray-300 px-3 bg-white">
              <option value="all">Alle</option>
              <option value="weekly">Wöchentlich</option>
              <option value="monthly">Monatlich</option>
              <option value="lager">Lager-Check</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-semibold text-gray-600">Monat</span>
            <select value={month} onChange={(e) => setMonth(e.target.value)} className="w-full h-14 rounded-xl border-2 border-gray-300 px-3 bg-white">
              <option value="all">Alle</option>
              {months.map((m) => (
                <option key={m} value={m}>{monthLabel(m)}</option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      {filtered.length === 0 && <p className="text-center text-gray-600 py-6">Keine Kontrollen gefunden.</p>}
      <div className="space-y-2">
        {filtered.map((c) => (
          <button key={c.id} onClick={() => navigate(`/verlauf/${c.id}`)} className="w-full bg-white rounded-2xl shadow-sm p-4 flex items-center gap-3 text-left active:bg-brand/5">
            <span className={`w-3 self-stretch rounded-full ${c.status === 'ok' ? 'bg-ok' : 'bg-warn'}`} />
            <div className="flex-1 min-w-0">
              <div className="font-bold">{kindLabel(c.kind)}</div>
              <div className="text-gray-600 text-base">{fmtDate(c.datum)}, {fmtTime(c.datum)} · {c.name}</div>
            </div>
            <StatusPill status={c.status} />
            <ChevronRight className="text-gray-400" />
          </button>
        ))}
      </div>

      <Card className="space-y-2">
        <h2 className="font-bold text-lg text-brand">Druckverlauf</h2>
        <PressureChart points={points} sollVor={s.sollVor} sollNach={s.sollNach} />
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-lg text-brand">Export & Sicherung</h2>
        <Button className="w-full" onClick={() => {
          const list = checks.filter((c) => monthKey(c.datum) === reportMonth);
          void downloadBlob(monthReportPdf(list, reportMonth, s).output('blob'), `Monatsbericht_${reportMonth}.pdf`, 'application/pdf');
        }}>
          <FileText size={22} /> Monatsbericht PDF ({monthLabel(reportMonth)})
        </Button>
        <Button variant="outline" className="w-full" onClick={() => void downloadBlob(checksToCsv([...checks].reverse()), `sprinklerwart_${stamp}.csv`, 'text/csv;charset=utf-8')}>
          <FileSpreadsheet size={22} /> Alle Daten als CSV
        </Button>
        <Button variant="outline" className="w-full" onClick={async () => downloadBlob(JSON.stringify(await exportBackup(), null, 1), `sprinklerwart_backup_${stamp}.json`, 'application/json')}>
          <FileJson size={22} /> Sicherung als JSON (Backup)
        </Button>
        <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
          <Upload size={22} /> JSON-Sicherung wiederherstellen
        </Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        {msg && <Alert tone={msg.tone} title={msg.text} />}
        <p className="text-sm text-gray-600 flex gap-2"><Download size={18} className="shrink-0" /> Tipp: Regelmässig eine JSON-Sicherung machen und z.B. per Mail an sich selbst oder auf einen USB-Stick ablegen. Die Daten liegen nur auf diesem Gerät.</p>
      </Card>
    </Page>
  );
}
