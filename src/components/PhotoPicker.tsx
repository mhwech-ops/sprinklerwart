import { Camera, Images } from 'lucide-react';

/** Zwei Knoepfe: Foto mit Kamera aufnehmen oder aus Galerie / Archiv waehlen */
export function PhotoPicker({ onFiles, multiple = false, disabled = false, variant = 'solid' }: { onFiles: (files: File[]) => void; multiple?: boolean; disabled?: boolean; variant?: 'solid' | 'outline' }) {
  const cls =
    variant === 'solid'
      ? 'bg-brand text-white'
      : 'border-2 border-dashed border-brand text-brand bg-white';
  const input = (capture: boolean) => (
    <input
      type="file"
      accept="image/*"
      {...(capture ? { capture: 'environment' as const } : { multiple })}
      className="hidden"
      disabled={disabled}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        if (files.length) onFiles(files);
      }}
    />
  );
  return (
    <div className={`grid grid-cols-2 gap-2 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <label className={`min-h-14 rounded-2xl font-semibold text-lg flex items-center justify-center gap-2 cursor-pointer ${cls}`}>
        <Camera size={24} /> Kamera
        {input(true)}
      </label>
      <label className={`min-h-14 rounded-2xl font-semibold text-lg flex items-center justify-center gap-2 cursor-pointer ${cls}`}>
        <Images size={24} /> Galerie
        {input(false)}
      </label>
    </div>
  );
}
