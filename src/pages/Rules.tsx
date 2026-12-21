import type { ReactNode } from 'react';
import { ArrowDownToLine, CheckCircle2, Droplets, Eye, ListChecks, PhoneCall, Timer } from 'lucide-react';
import { Card, Page } from '../components/ui';

const RULES: { icon: ReactNode; title: string; text: string; color: string }[] = [
  { icon: <Eye size={34} />, title: 'Wöchentlich = nur schauen', text: 'Nur ablesen, anschauen und aufschreiben.', color: 'bg-brand' },
  { icon: <PhoneCall size={34} />, title: 'Monatlich = zuerst Feuerwehr anrufen', text: "Fehlalarm kostet ca. CHF 1'200.–.", color: 'bg-warn' },
  { icon: <Timer size={34} />, title: 'Testmodus = max. 10 Minuten', text: 'Zeit immer überwachen.', color: 'bg-attn' },
  { icon: <ListChecks size={34} />, title: 'Monatliche Prüfpunkte', text: 'Schieber, Störungsmeldungen, Probealarm, Abströmung 2-Zoll-Hahn.', color: 'bg-brand' },
  { icon: <Droplets size={34} />, title: 'Glykol-System: nie Frischwasser', text: 'Niemals Frischwasser einspeisen. Bei tiefem Stand melden.', color: 'bg-glycol' },
  { icon: <CheckCircle2 size={34} />, title: 'Am Schluss alles GRÜN', text: 'Alle Memory-Meldungen quittiert.', color: 'bg-ok' },
  { icon: <ArrowDownToLine size={34} />, title: 'Mind. 50 cm frei', text: 'Unter den Sprinklerköpfen 50 cm frei. Fluchtwege frei.', color: 'bg-[#163A5B]' },
];

export default function Rules() {
  return (
    <Page title="Die 7 goldenen Regeln">
      {RULES.map((r, i) => (
        <Card key={i} className="flex gap-4 items-center">
          <div className={`w-16 h-16 shrink-0 rounded-2xl text-white flex items-center justify-center relative ${r.color}`}>
            {r.icon}
            <span className="absolute -top-2 -left-2 w-7 h-7 rounded-full bg-white text-gray-900 text-sm font-black flex items-center justify-center shadow">{i + 1}</span>
          </div>
          <div>
            <div className="font-bold text-lg leading-snug">{r.title}</div>
            <div className="text-gray-700 leading-snug">{r.text}</div>
          </div>
        </Card>
      ))}
    </Page>
  );
}
