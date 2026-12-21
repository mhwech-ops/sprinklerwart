export function fmtDate(d: Date | number | string): string {
  return new Date(d).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function fmtTime(d: Date | number | string): string {
  return new Date(d).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
}
export function fmtDateTime(d: Date | number | string): string {
  return `${fmtDate(d)}, ${fmtTime(d)}`;
}
export function monthKey(d: Date | number | string): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('de-CH', { month: 'long', year: 'numeric' });
}
export const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(iso: string, now: Date = new Date()): number {
  return (now.getTime() - new Date(iso).getTime()) / DAY_MS;
}

/** Faelligkeit: woechentlich +7 Tage, monatlich +31 Tage */
export function dueInfo(lastIso: string | undefined, intervalDays: number, now: Date = new Date()) {
  if (!lastIso) return { overdue: true, dueDate: null as Date | null, daysLeft: null as number | null };
  const due = new Date(new Date(lastIso).getTime() + intervalDays * DAY_MS);
  const daysLeft = Math.ceil((due.getTime() - now.getTime()) / DAY_MS);
  return { overdue: daysSince(lastIso, now) > intervalDays, dueDate: due, daysLeft };
}
