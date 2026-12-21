import { useEffect, useRef, useState } from 'react';
import { AlarmClock, Phone, RotateCcw } from 'lucide-react';
import type { TimerState } from '../lib/types';
import { formatCountdown, remainingMs, timerPhase, type TimerPhase } from '../lib/timer';
import { beep, vibrate } from '../lib/alarm';

export function useNow(intervalMs = 250, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
}

/** Bildschirm wach halten, solange der Testmodus laeuft */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const req = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        /* nicht unterstuetzt */
      }
    };
    void req();
    const onVis = () => document.visibilityState === 'visible' && void req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [active]);
}

const STYLE: Record<TimerPhase, string> = {
  normal: 'bg-brand',
  warn: 'bg-attn',
  critical: 'bg-warn',
  expired: 'bg-warn animate-alarm',
  stopped: 'bg-ok',
};

export function TimerBar({ timer, onRestart, feuerwehrTel }: { timer: TimerState; onRestart: () => void; feuerwehrTel: string }) {
  const running = timer.stoppedAt === null;
  const now = useNow(250, running);
  const phase = timerPhase(timer, now);
  const rest = remainingMs(timer, now);
  const prev = useRef<TimerPhase>(phase);
  const lastExpiredBeep = useRef(0);
  useWakeLock(running);

  useEffect(() => {
    if (prev.current !== phase) {
      if (phase === 'warn') vibrate([300, 150, 300]);
      if (phase === 'critical') {
        vibrate([500, 200, 500]);
        beep(3);
      }
      if (phase === 'expired') {
        vibrate([800, 200, 800, 200, 800]);
        beep(6, 1040);
        lastExpiredBeep.current = Date.now();
      }
      prev.current = phase;
    } else if (phase === 'expired' && Date.now() - lastExpiredBeep.current > 10000) {
      // Alarm alle 10 s wiederholen, bis reagiert wird
      beep(4, 1040);
      vibrate([600, 200, 600]);
      lastExpiredBeep.current = Date.now();
    }
  }, [phase, now]);

  return (
    <div className={`text-white shadow-lg ${STYLE[phase]}`} role="timer" aria-live="polite">
      <div className="max-w-3xl mx-auto px-4 py-2 flex items-center gap-3">
        <AlarmClock size={30} className="shrink-0" />
        <div className="flex-1 leading-tight">
          <div className="text-xs uppercase font-semibold opacity-90">
            {phase === 'stopped' ? 'Testmodus beendet' : 'Testmodus – Restzeit'}
          </div>
          <div className="text-3xl font-black tabular-nums">{formatCountdown(rest)}</div>
        </div>
        {running && (
          <button
            type="button"
            onClick={onRestart}
            className="min-h-14 px-3 rounded-xl bg-white/20 active:bg-white/35 font-semibold flex items-center gap-1 text-base"
          >
            <RotateCcw size={22} /> Timer neu starten
          </button>
        )}
      </div>
      {phase === 'expired' && (
        <div className="max-w-3xl mx-auto px-4 pb-3 space-y-2">
          <div className="font-bold text-lg leading-snug">
            Zeit abgelaufen – Testmodus neu setzen oder sofort Feuerwehr informieren!
          </div>
          {feuerwehrTel && (
            <a href={`tel:${feuerwehrTel.replace(/[^\d+]/g, '')}`} className="min-h-14 rounded-xl bg-white text-warn font-bold flex items-center justify-center gap-2">
              <Phone size={22} /> Feuerwehr / Alarmzentrale anrufen
            </a>
          )}
        </div>
      )}
      {timer.restarts.length > 0 && phase !== 'expired' && (
        <div className="max-w-3xl mx-auto px-4 pb-1 text-xs opacity-90">Neustarts: {timer.restarts.length}</div>
      )}
    </div>
  );
}
