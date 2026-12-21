import { useState } from 'react';
import { LifeBuoy, X } from 'lucide-react';
import { HelpContent } from '../pages/Help';

/** Hilfe als Overlay, damit laufende Eingaben nicht verloren gehen */
export function HelpHint({ text }: { text?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="w-full text-left rounded-xl bg-attn/10 border-2 border-attn p-3 flex gap-3 items-start">
        <LifeBuoy className="text-attn shrink-0" size={24} />
        <span>
          {text ? `${text} ` : ''}
          <span className="font-semibold text-brand underline">Wenn etwas nicht stimmt – Hilfe öffnen</span>
        </span>
      </button>
      {open && <HelpOverlay onClose={() => setOpen(false)} />}
    </>
  );
}

export function HelpOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="bg-bg w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 space-y-3 safe-bottom" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between sticky top-0 bg-bg py-1">
          <h2 className="text-2xl font-bold text-brand">Wenn etwas nicht stimmt</h2>
          <button aria-label="Schliessen" onClick={onClose} className="w-12 h-12 rounded-xl flex items-center justify-center bg-white shadow">
            <X size={28} />
          </button>
        </div>
        <HelpContent />
      </div>
    </div>
  );
}
