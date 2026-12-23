import { Building2 } from 'lucide-react';
import { anlageLabel } from '../lib/defaults';
import type { Anlage } from '../lib/types';
import { AnlageFotosButton } from './AnlageFotos';

/** Zeigt deutlich, fuer welche Anlage gerade kontrolliert wird */
export function AnlageBadge({ anlage }: { anlage: Pick<Anlage, 'name' | 'bereich' | 'fotos'> }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-brand/10 border-2 border-brand px-4 py-3 text-brand">
      <Building2 size={26} className="shrink-0" />
      <div className="leading-tight flex-1 min-w-0">
        <div className="text-xs font-semibold uppercase opacity-80">Anlage</div>
        <div className="font-bold text-lg">{anlageLabel(anlage)}</div>
      </div>
      <AnlageFotosButton anlage={anlage} />
    </div>
  );
}
