import {
  formatDuration,
  formatStopwatch,
  minutesFromParts,
  partsFromMinutes,
  speakDuration,
} from '../../shared/formatting/duration';
import { liveMinutes, minutesBetween, splitSession } from '../timer/session';

const at = (d: number, h: number, m = 0, s = 0) => new Date(2026, 9, d, h, m, s).getTime();

describe('timer sessions', () => {
  it('measure whole seconds in minutes', () => {
    expect(minutesBetween(at(11, 9), at(11, 9, 25, 30))).toBe(25.5);
    expect(minutesBetween(at(11, 9), at(11, 8))).toBe(0);
  });

  it('stay on one day when they do', () => {
    expect(splitSession(at(11, 9), at(11, 10, 30))).toEqual([
      { localDate: '2026-10-11', minutes: 90, loggedAt: at(11, 10, 30) },
    ]);
  });

  it('split at every midnight they cross', () => {
    const parts = splitSession(at(10, 23, 30), at(12, 0, 15));
    expect(parts.map((p) => [p.localDate, p.minutes])).toEqual([
      ['2026-10-10', 30],
      ['2026-10-11', 1440],
      ['2026-10-12', 15],
    ]);
    // A share that ran to midnight is logged at its day's last moment.
    expect(parts[0]!.loggedAt).toBe(at(11, 0) - 1);
  });

  it('keep the DST day at its true length', () => {
    // America/New_York falls back on 1 Nov 2026: that day has 25 hours.
    const parts = splitSession(at(31, 23), new Date(2026, 10, 2, 0, 0).getTime());
    expect(parts.map((p) => [p.localDate, p.minutes])).toEqual([
      ['2026-10-31', 60],
      ['2026-11-01', 1500],
    ]);
  });

  it('count only the part of a running session inside the current period', () => {
    expect(liveMinutes(at(10, 23), at(11, 1), at(11, 0))).toBe(60);
    expect(liveMinutes(at(11, 9), at(11, 9, 10), at(11, 0))).toBe(10);
  });
});

describe('time as text', () => {
  it('reads like people say it', () => {
    expect(formatDuration(0.75)).toBe('45s');
    expect(formatDuration(25.9)).toBe('25m');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(125)).toBe('2h 5m');
    expect(speakDuration(65)).toBe('1 hour 5 minutes');
    expect(speakDuration(0.5)).toBe('30 seconds');
  });

  it('runs like a stopwatch', () => {
    expect(formatStopwatch(7)).toBe('0:07');
    expect(formatStopwatch(25 * 60 + 7)).toBe('25:07');
    expect(formatStopwatch(3600 + 5 * 60 + 9)).toBe('1:05:09');
  });

  it('turns hours and minutes fields into minutes and back', () => {
    expect(minutesFromParts('1', '30')).toBe(90);
    expect(minutesFromParts('', '45')).toBe(45);
    expect(minutesFromParts('', '')).toBeNull();
    expect(minutesFromParts('1.5', '')).toBeNull();
    expect(partsFromMinutes(90.4)).toEqual({ hours: '1', minutes: '30' });
    expect(partsFromMinutes(45)).toEqual({ hours: '', minutes: '45' });
  });
});
