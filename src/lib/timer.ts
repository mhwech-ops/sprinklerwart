import type { TimerState } from './types';

export type TimerPhase = 'normal' | 'warn' | 'critical' | 'expired' | 'stopped';

export const WARN_MS = 3 * 60 * 1000;
export const CRITICAL_MS = 60 * 1000;

export function startTimer(durationMs: number, now: number): TimerState {
  return { startedAt: now, firstStartedAt: now, durationMs, restarts: [], stoppedAt: null };
}

export function restartTimer(t: TimerState, now: number): TimerState {
  return { ...t, startedAt: now, restarts: [...t.restarts, now], stoppedAt: null };
}

export function stopTimer(t: TimerState, now: number): TimerState {
  if (t.stoppedAt !== null) return t;
  return { ...t, stoppedAt: now };
}

export function remainingMs(t: TimerState, now: number): number {
  const ref = t.stoppedAt ?? now;
  return Math.max(0, t.startedAt + t.durationMs - ref);
}

export function timerPhase(t: TimerState, now: number): TimerPhase {
  if (t.stoppedAt !== null) return 'stopped';
  const r = remainingMs(t, now);
  if (r <= 0) return 'expired';
  if (r <= CRITICAL_MS) return 'critical';
  if (r <= WARN_MS) return 'warn';
  return 'normal';
}

/** mm:ss, aufgerundet auf volle Sekunden */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
