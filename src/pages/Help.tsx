import type { ReactNode } from 'react';
import { AlarmClock, Droplets, Gauge, HelpCircle, Siren, TrendingDown } from 'lucide-react';
import { CallButton, Card, Page } from '../components/ui';
import { useSettings } from '../lib/hooks';
import { NOTRUF_EURO, NOTRUF_FEUERWEHR } from '../lib/defaults';

function Item({ icon, title, color, children, calls }: { icon: ReactNode; title: string; color: string; children: ReactNode; calls: ReactNode }) {
  return (
    <Card className={`border-l-8 ${color} space-y-3`}>
      <div className="flex gap-3 items-start">
        <div className="shrink-0">{icon}</div>
        <div>
          <div className="font-bold text-lg leading-snug">{title}</div>
          <div className="text-gray-800 mt-1 leading-snug">{children}</div>
        </div>
      </div>
      <div className="space-y-2">{calls}</div>
    </Card>
  );
}

export function HelpContent() {
  const s = useSettings();
  return (
    <div className="space-y-3">
      <Item icon={<Gauge size={30} className="text-warn" />} color="border-warn" title="Druck ausserhalb Sollbereich"
        calls={<><CallButton number={s.telVorgesetzter} label="Vorgesetzter" variant="primary" className="w-full" /><CallButton number={s.telFachfirma} label="Fachfirma" variant="outline" className="w-full" /></>}>
        Nicht selbst nachregeln. Wert notieren, Vorgesetzten und Fachfirma informieren.
      </Item>
      <Item icon={<Siren size={30} className="text-warn" />} color="border-warn" title="Anzeige bleibt rot / Störung nicht quittierbar"
        calls={<><CallButton number={s.telFachfirma} label="Fachfirma" variant="primary" className="w-full" /><CallButton number={s.telFeuerwehr} label="Feuerwehr / Alarmzentrale" className="w-full" /></>}>
        Schieberstellung nochmals prüfen. Sonst Fachfirma und Feuerwehr informieren.
      </Item>
      <Item icon={<AlarmClock size={30} className="text-warn" />} color="border-warn" title="10 Minuten überschritten, Alarm läuft"
        calls={<CallButton number={s.telFeuerwehr} label="SOFORT Feuerwehr / Alarmzentrale" className="w-full" />}>
        Sofort Feuerwehr / Alarmzentrale anrufen und Fehlalarm melden.
      </Item>
      <Item icon={<Droplets size={30} className="text-glycol" />} color="border-glycol" title="Glykolstand zu tief"
        calls={<><CallButton number={s.telVorgesetzter} label="Vorgesetzter" variant="glycol" className="w-full" /><CallButton number={s.telFachfirma} label="Fachfirma" variant="outline" className="w-full" /></>}>
        <b>Nicht mit Wasser auffüllen!</b> Melden, Fachfirma nachfüllen lassen.
      </Item>
      <Item icon={<TrendingDown size={30} className="text-attn" />} color="border-attn" title="Druck baut sich nicht auf"
        calls={<CallButton number={s.telFachfirma} label="Fachfirma" variant="attn" className="w-full" />}>
        Pumpen prüfen. Sonst Fachfirma anrufen – Anlage evtl. nicht betriebsbereit!
      </Item>
      <Item icon={<HelpCircle size={30} className="text-brand" />} color="border-brand" title="Unsicher?"
        calls={<CallButton number={s.telVorgesetzter} label="Vorgesetzter" variant="primary" className="w-full" />}>
        Abbrechen. Anlage im sicheren Zustand lassen (alles offen / grün). Nachfragen.
      </Item>
      <Card className="space-y-2">
        <div className="font-bold text-lg">Notruf</div>
        <div className="grid grid-cols-2 gap-2">
          <CallButton number={NOTRUF_FEUERWEHR} label="Feuerwehr" />
          <CallButton number={NOTRUF_EURO} label="Notruf" />
        </div>
      </Card>
    </div>
  );
}

export default function Help() {
  return (
    <Page title="Wenn etwas nicht stimmt">
      <HelpContent />
    </Page>
  );
}
