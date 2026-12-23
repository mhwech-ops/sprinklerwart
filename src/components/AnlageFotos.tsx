import { useState } from 'react';
import { Camera, X } from 'lucide-react';
import type { Anlage, AnlageFoto } from '../lib/types';

/** Foto mit nummerierten Markierungen; onTap liefert relative Koordinaten (0..1) */
export function FotoMarker({ foto, onTap, active }: { foto: AnlageFoto; onTap?: (x: number, y: number) => void; active?: number | null }) {
  return (
    <div
      className={`relative select-none ${onTap ? 'cursor-crosshair' : ''}`}
      onClick={(e) => {
        if (!onTap) return;
        const r = e.currentTarget.getBoundingClientRect();
        onTap(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      }}
    >
      <img src={foto.bild} alt={foto.titel || 'Anlagen-Foto'} className="w-full rounded-xl block" draggable={false} />
      {foto.punkte.map((p, i) => (
        <span
          key={i}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-7 h-7 px-1 rounded-full border-2 border-white text-white text-sm font-black flex items-center justify-center shadow-lg pointer-events-none ${active === i ? 'bg-attn scale-125' : 'bg-warn'}`}
        >
          {i + 1}
        </span>
      ))}
    </div>
  );
}

export function FotoLegende({ foto }: { foto: AnlageFoto }) {
  if (!foto.punkte.length) return null;
  return (
    <ol className="space-y-1">
      {foto.punkte.map((p, i) => (
        <li key={i} className="flex gap-2 items-start">
          <span className="shrink-0 w-7 h-7 rounded-full bg-warn text-white text-sm font-black flex items-center justify-center">{i + 1}</span>
          <span className="pt-0.5">{p.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Knopf + Vollbild-Ansicht aller Fotos einer Anlage (fuer die Kontrollen) */
export function AnlageFotosButton({ anlage }: { anlage: Pick<Anlage, 'name' | 'bereich' | 'fotos'> }) {
  const [open, setOpen] = useState(false);
  const fotos = anlage.fotos ?? [];
  if (!fotos.length) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 min-h-12 px-3 rounded-xl bg-brand text-white font-bold flex items-center gap-2"
      >
        <Camera size={22} /> Fotos
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Anlagen-Fotos">
          <div className="max-w-3xl mx-auto bg-bg min-h-screen safe-top safe-bottom">
            <div className="sticky top-0 bg-brand text-white flex items-center gap-2 px-3 h-14 z-10">
              <h2 className="flex-1 font-bold text-lg truncate">Fotos – {anlage.name}</h2>
              <button aria-label="Schliessen" onClick={() => setOpen(false)} className="w-12 h-12 rounded-xl flex items-center justify-center active:bg-white/15">
                <X size={28} />
              </button>
            </div>
            <div className="p-3 space-y-4">
              {fotos.map((f) => (
                <section key={f.id} className="bg-white rounded-2xl shadow-sm p-3 space-y-3">
                  {f.titel && <h3 className="font-bold text-brand text-lg">{f.titel}</h3>}
                  <FotoMarker foto={f} />
                  <FotoLegende foto={f} />
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
