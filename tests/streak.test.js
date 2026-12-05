import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  getEffectiveStreak,
  recordPracticeDay,
  toLocalDateString,
} from '../src/data/streak.js';

describe('streak & date helpers', () => {
  it('formats local date as YYYY-MM-DD and adds days across month boundaries', () => {
    const sample = new Date(2026, 0, 31, 23, 55); // Jan 31, 2026 23:55 local
    expect(toLocalDateString(sample)).toBe('2026-01-31');
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-01-30', '2026-02-02')).toBe(3);
  });

  it('starts a streak at 1 on first session and does not double-count the same day', () => {
    const day1 = recordPracticeDay({ count: 0, lastDay: null }, '2026-05-10');
    expect(day1).toEqual({ count: 1, lastDay: '2026-05-10' });

    const sameDay = recordPracticeDay(day1, '2026-05-10');
    expect(sameDay).toEqual({ count: 1, lastDay: '2026-05-10' });
  });

  it('increments on consecutive days and handles backwards clock safely', () => {
    const day2 = recordPracticeDay({ count: 1, lastDay: '2026-05-10' }, '2026-05-11');
    expect(day2).toEqual({ count: 2, lastDay: '2026-05-11' });

    const earlierClock = recordPracticeDay(day2, '2026-05-09');
    expect(earlierClock).toEqual({ count: 2, lastDay: '2026-05-11' });
  });

  it('pauses forgivingly after 1 missed day and resumes without resetting to zero', () => {
    const streak = { count: 4, lastDay: '2026-05-10' };

    expect(getEffectiveStreak(streak, '2026-05-10')).toEqual({ count: 4, status: 'done_today' });
    expect(getEffectiveStreak(streak, '2026-05-11')).toEqual({ count: 4, status: 'active' });
    // Missed May 11, opened May 12 (diff === 2): paused, keeps 4
    expect(getEffectiveStreak(streak, '2026-05-12')).toEqual({ count: 4, status: 'paused' });
    expect(recordPracticeDay(streak, '2026-05-12')).toEqual({ count: 5, lastDay: '2026-05-12' });
  });

  it('resets after 2 or more missed days', () => {
    const streak = { count: 4, lastDay: '2026-05-10' };
    // Missed May 11 and May 12, opened May 13 (diff === 3)
    expect(getEffectiveStreak(streak, '2026-05-13')).toEqual({ count: 0, status: 'idle' });
    expect(recordPracticeDay(streak, '2026-05-13')).toEqual({ count: 1, lastDay: '2026-05-13' });
  });
});
