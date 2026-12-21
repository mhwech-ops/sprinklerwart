import { describe, expect, it } from 'vitest';
import { formatCountdown, remainingMs, restartTimer, startTimer, stopTimer, timerPhase } from './timer';

const MIN = 60_000;

describe('10-Minuten-Timer', () => {
  const t0 = 1_000_000;
  const t = startTimer(10 * MIN, t0);

  it('startet mit voller Dauer', () => {
    expect(remainingMs(t, t0)).toBe(10 * MIN);
    expect(timerPhase(t, t0)).toBe('normal');
    expect(formatCountdown(remainingMs(t, t0))).toBe('10:00');
  });

  it('ab 3 Min. Rest orange (warn)', () => {
    expect(timerPhase(t, t0 + 7 * MIN - 1)).toBe('normal');
    expect(timerPhase(t, t0 + 7 * MIN)).toBe('warn');
  });

  it('ab 1 Min. Rest rot (critical)', () => {
    expect(timerPhase(t, t0 + 9 * MIN - 1)).toBe('warn');
    expect(timerPhase(t, t0 + 9 * MIN)).toBe('critical');
  });

  it('bei 0 abgelaufen, nie negativ', () => {
    expect(timerPhase(t, t0 + 10 * MIN)).toBe('expired');
    expect(remainingMs(t, t0 + 15 * MIN)).toBe(0);
    expect(formatCountdown(0)).toBe('0:00');
  });

  it('Neustart setzt Zeit zurück und protokolliert', () => {
    const r = restartTimer(t, t0 + 9.5 * MIN);
    expect(r.restarts).toEqual([t0 + 9.5 * MIN]);
    expect(r.firstStartedAt).toBe(t0);
    expect(remainingMs(r, t0 + 9.5 * MIN)).toBe(10 * MIN);
    expect(timerPhase(r, t0 + 10 * MIN)).toBe('normal');
    const r2 = restartTimer(r, t0 + 12 * MIN);
    expect(r2.restarts).toHaveLength(2);
  });

  it('Stop friert die Restzeit ein', () => {
    const s = stopTimer(t, t0 + 4 * MIN);
    expect(timerPhase(s, t0 + 20 * MIN)).toBe('stopped');
    expect(remainingMs(s, t0 + 20 * MIN)).toBe(6 * MIN);
    // erneutes Stoppen aendert nichts
    expect(stopTimer(s, t0 + 8 * MIN).stoppedAt).toBe(t0 + 4 * MIN);
  });

  it('Countdown-Format rundet auf', () => {
    expect(formatCountdown(59_001)).toBe('1:00');
    expect(formatCountdown(61_000)).toBe('1:01');
  });
});
