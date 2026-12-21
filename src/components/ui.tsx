import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Info, Phone, X, XCircle } from 'lucide-react';
import { navigate } from '../lib/router';
import type { RangeResult } from '../lib/validation';

type Variant = 'primary' | 'danger' | 'ok' | 'attn' | 'glycol' | 'ghost' | 'outline';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-white active:bg-brand-dark',
  danger: 'bg-warn text-white active:brightness-90',
  ok: 'bg-ok text-white active:brightness-90',
  attn: 'bg-attn text-white active:brightness-90',
  glycol: 'bg-glycol text-white active:brightness-90',
  ghost: 'bg-transparent text-brand active:bg-brand/10',
  outline: 'bg-white text-brand border-2 border-brand active:bg-brand/10',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`min-h-12 px-4 rounded-xl font-semibold text-base flex items-center justify-center gap-2 shadow-sm disabled:opacity-40 disabled:shadow-none transition ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function CallButton({ number, label, variant = 'danger', className = '' }: { number: string; label: string; variant?: Variant; className?: string }) {
  if (!number) {
    return (
      <Button variant="outline" className={className} onClick={() => navigate('/einstellungen')}>
        <Phone size={22} /> {label}: Nummer fehlt – in Einstellungen erfassen
      </Button>
    );
  }
  return (
    <a
      href={`tel:${number.replace(/[^\d+]/g, '')}`}
      className={`min-h-12 px-4 rounded-xl font-semibold text-base flex items-center justify-center gap-2 shadow-sm ${VARIANT[variant]} ${className}`}
    >
      <Phone size={22} /> {label} <span className="font-normal opacity-90">({number})</span>
    </a>
  );
}

export function Page({ title, back = '/', children, right, sub }: { title: string; back?: string | null; children: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-brand text-white safe-top sticky top-0 z-30 shadow">
        <div className="flex items-center gap-2 px-2 h-14 max-w-3xl mx-auto">
          {back !== null && (
            <button aria-label="Zurück" className="w-12 h-12 rounded-xl flex items-center justify-center active:bg-white/15" onClick={() => navigate(back)}>
              <ArrowLeft size={28} />
            </button>
          )}
          <h1 className="text-lg font-bold flex-1 truncate pl-1">{title}</h1>
          {right}
        </div>
        {sub}
      </header>
      <main className="flex-1 w-full max-w-3xl mx-auto p-3 safe-bottom space-y-3">{children}</main>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl shadow-sm p-3 ${className}`}>{children}</div>;
}

type Tone = 'red' | 'orange' | 'green' | 'blue' | 'teal';
const TONE: Record<Tone, string> = {
  red: 'bg-warn/10 border-warn text-warn',
  orange: 'bg-attn/10 border-attn text-[#9A4F0C]',
  green: 'bg-ok/10 border-ok text-ok',
  blue: 'bg-brand/10 border-brand text-brand',
  teal: 'bg-glycol/10 border-glycol text-glycol',
};

export function Alert({ tone = 'blue', title, children, icon }: { tone?: Tone; title?: string; children?: ReactNode; icon?: ReactNode }) {
  const Icon = icon ?? (tone === 'green' ? <CheckCircle2 size={26} /> : tone === 'blue' ? <Info size={26} /> : <AlertTriangle size={26} />);
  return (
    <div role={tone === 'red' ? 'alert' : undefined} className={`border-l-8 rounded-xl p-4 flex gap-3 ${TONE[tone]}`}>
      <div className="shrink-0 mt-0.5">{Icon}</div>
      <div className="space-y-1">
        {title && <div className="font-bold text-lg leading-snug">{title}</div>}
        {children && <div className="text-gray-800 leading-snug">{children}</div>}
      </div>
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  hint,
  required,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`w-full text-left min-h-14 rounded-2xl border-2 p-3 flex items-center gap-4 transition disabled:opacity-40 ${
        checked ? 'border-ok bg-ok/10' : 'border-gray-300 bg-white'
      }`}
    >
      <span className={`shrink-0 w-10 h-10 rounded-xl border-2 flex items-center justify-center ${checked ? 'bg-ok border-ok text-white' : 'border-gray-400 bg-white'}`}>
        {checked && <Check size={28} strokeWidth={3} />}
      </span>
      <span className="flex-1">
        <span className="font-semibold block leading-snug">
          {label}
          {required && <span className="text-warn"> *</span>}
        </span>
        {hint && <span className="text-sm text-gray-600 block mt-0.5">{hint}</span>}
      </span>
    </button>
  );
}

export function YesNo({ value, onChange, yes = 'Ja', no = 'Nein' }: { value: boolean | null; onChange: (v: boolean) => void; yes?: string; no?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        aria-pressed={value === true}
        onClick={() => onChange(true)}
        className={`min-h-16 rounded-2xl border-2 text-lg font-bold flex items-center justify-center gap-2 ${value === true ? 'bg-ok border-ok text-white' : 'bg-white border-gray-300 text-gray-800'}`}
      >
        <Check size={28} /> {yes}
      </button>
      <button
        type="button"
        aria-pressed={value === false}
        onClick={() => onChange(false)}
        className={`min-h-16 rounded-2xl border-2 text-lg font-bold flex items-center justify-center gap-2 ${value === false ? 'bg-warn border-warn text-white' : 'bg-white border-gray-300 text-gray-800'}`}
      >
        <X size={28} /> {no}
      </button>
    </div>
  );
}

export function BarInput({
  label,
  value,
  onChange,
  result,
  message,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  result: RangeResult;
  message: string;
  autoFocus?: boolean;
}) {
  const color =
    result === 'ok' ? 'border-ok bg-ok/5' : result === 'low' || result === 'high' || result === 'invalid' ? 'border-warn bg-warn/5' : 'border-gray-300 bg-white';
  const msgColor = result === 'ok' ? 'text-ok' : result === 'empty' ? 'text-gray-600' : 'text-warn';
  return (
    <label className="block space-y-2">
      <span className="font-semibold block">{label}</span>
      <div className="relative">
        <input
          inputMode="decimal"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
          placeholder="0,0"
          className={`w-full h-20 rounded-2xl border-4 text-3xl font-bold text-center pr-16 outline-none focus:ring-4 focus:ring-brand/30 ${color}`}
        />
        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-2xl text-gray-500 font-semibold">bar</span>
      </div>
      <span className={`flex items-center gap-2 font-semibold ${msgColor}`}>
        {result === 'ok' && <CheckCircle2 size={22} />}
        {(result === 'low' || result === 'high' || result === 'invalid') && <XCircle size={22} />}
        {message}
      </span>
    </label>
  );
}

export function TextArea({ label, value, onChange, required, placeholder }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string }) {
  return (
    <label className="block space-y-1">
      <span className="font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      <textarea
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className={`w-full rounded-2xl border-2 p-3 outline-none focus:ring-4 focus:ring-brand/30 ${required && !value.trim() ? 'border-warn' : 'border-gray-300'}`}
      />
    </label>
  );
}

export function TextInput({ label, value, onChange, required, type = 'text', placeholder }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; type?: string; placeholder?: string }) {
  return (
    <label className="block space-y-1">
      <span className="font-semibold">
        {label}
        {required && <span className="text-warn"> *</span>}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full h-14 rounded-2xl border-2 px-4 outline-none focus:ring-4 focus:ring-brand/30 ${required && !value.trim() ? 'border-warn' : 'border-gray-300'}`}
      />
    </label>
  );
}

export function StatusPill({ status }: { status: string }) {
  const ok = status === 'ok';
  return (
    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-bold text-white ${ok ? 'bg-ok' : 'bg-warn'}`}>
      {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
      {ok ? 'OK' : status === 'abgebrochen' ? 'Abgebrochen' : 'Abweichung'}
    </span>
  );
}

export function MissingList({ items, title = 'Noch offen:' }: { items: string[]; title?: string }) {
  if (!items.length) return null;
  return (
    <div role="alert" className="rounded-2xl border-2 border-warn bg-warn/10 p-4">
      <div className="font-bold text-warn text-lg mb-2 flex items-center gap-2">
        <XCircle size={24} /> {title}
      </div>
      <ul className="space-y-1 list-disc pl-6 text-gray-900">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

export function StepHeader({ step, total, title }: { step: number; total: number; title: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm font-semibold text-gray-600">
        <span>
          Schritt {step} von {total}
        </span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div className="h-full bg-brand transition-all" style={{ width: `${(step / total) * 100}%` }} />
      </div>
      <h2 className="text-2xl font-bold text-brand pt-1">{title}</h2>
    </div>
  );
}

/** Datum der Kontrolle: null = automatisch jetzt; sonst Wert fuer datetime-local */
export function CheckDateField({ value, onChange, error }: { value: string | null; onChange: (v: string | null) => void; error?: string }) {
  const shown = value ?? (() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  })();
  return (
    <div className="space-y-1">
      <span className="font-semibold block">Datum und Uhrzeit der Kontrolle</span>
      <div className="flex gap-2">
        <input
          type="datetime-local"
          aria-label="Datum und Uhrzeit der Kontrolle"
          value={shown}
          onChange={(e) => onChange(e.target.value || null)}
          className={`flex-1 min-w-0 h-14 rounded-2xl border-2 px-3 outline-none focus:ring-4 focus:ring-brand/30 ${error ? 'border-warn' : 'border-gray-300'}`}
        />
        {value !== null && (
          <Button variant="outline" onClick={() => onChange(null)}>Jetzt</Button>
        )}
      </div>
      <span className={`text-sm block ${error ? 'text-warn font-semibold' : 'text-gray-600'}`}>
        {error || (value === null ? 'Automatisch: Zeitpunkt beim Speichern. Nur ändern, wenn du nachträgst.' : 'Wird als «nachgetragen» vermerkt.')}
      </span>
    </div>
  );
}
