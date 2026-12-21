import type { Sollwert } from '../lib/types';
import { fmtDate } from '../lib/dates';

export interface Point {
  t: number;
  vor: number | null;
  nach: number | null;
}

/** Kleines SVG-Liniendiagramm Druck VOR/NACH mit Sollbereich als Band */
export function PressureChart({ points, sollVor, sollNach }: { points: Point[]; sollVor: Sollwert; sollNach: Sollwert }) {
  const data = points.filter((p) => p.vor !== null || p.nach !== null).sort((a, b) => a.t - b.t).slice(-30);
  if (data.length < 2) {
    return <p className="text-gray-600">Für das Diagramm braucht es mindestens 2 Kontrollen mit Druckwerten.</p>;
  }
  const W = 600, H = 260, L = 40, R = 10, T = 10, B = 30;
  const vals = data.flatMap((p) => [p.vor, p.nach]).filter((v): v is number => v !== null && !Number.isNaN(v));
  const yMin = Math.floor(Math.min(sollVor.min, ...vals) - 0.5);
  const yMax = Math.ceil(Math.max(sollNach.max, ...vals) + 0.5);
  const t0 = data[0].t, t1 = data[data.length - 1].t;
  const x = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B);
  const path = (key: 'vor' | 'nach') =>
    data
      .filter((p) => p[key] !== null && !Number.isNaN(p[key]))
      .map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p[key]!).toFixed(1)}`)
      .join(' ');
  const ticks: number[] = [];
  const step = yMax - yMin > 8 ? 2 : 1;
  for (let v = yMin; v <= yMax; v += step) ticks.push(v);

  const band = (s: Sollwert, color: string) => (
    <rect x={L} width={W - L - R} y={y(s.max)} height={Math.max(1, y(s.min) - y(s.max))} fill={color} opacity={0.15} />
  );

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Druckverlauf VOR und NACH Alarmventil">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e5e7eb" />
            <text x={L - 6} y={y(v) + 4} fontSize="12" textAnchor="end" fill="#6b7280">
              {v}
            </text>
          </g>
        ))}
        {band(sollVor, '#2E8B57')}
        {band(sollNach, '#1F4E79')}
        <path d={path('vor')} fill="none" stroke="#2E8B57" strokeWidth={3} />
        <path d={path('nach')} fill="none" stroke="#1F4E79" strokeWidth={3} />
        {data.map((p, i) => (
          <g key={i}>
            {p.vor !== null && <circle cx={x(p.t)} cy={y(p.vor)} r={4} fill="#2E8B57" />}
            {p.nach !== null && <circle cx={x(p.t)} cy={y(p.nach)} r={4} fill="#1F4E79" />}
          </g>
        ))}
        <text x={L} y={H - 8} fontSize="12" fill="#6b7280">{fmtDate(t0)}</text>
        <text x={W - R} y={H - 8} fontSize="12" fill="#6b7280" textAnchor="end">{fmtDate(t1)}</text>
      </svg>
      <div className="flex flex-wrap gap-4 text-sm mt-2">
        <span className="flex items-center gap-2"><span className="w-4 h-1.5 bg-ok rounded" /> Druck VOR</span>
        <span className="flex items-center gap-2"><span className="w-4 h-1.5 bg-brand rounded" /> Druck NACH</span>
        <span className="flex items-center gap-2"><span className="w-4 h-3 bg-gray-300 rounded" /> Sollbereich</span>
      </div>
    </div>
  );
}
