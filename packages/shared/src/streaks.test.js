import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  currentStreak,
  goalProgress,
  lastSevenDays,
  localDay,
  longestStreak,
} from './streaks.js';

describe('localDay', () => {
  it('uses the student’s own time zone', () => {
    const moment = Date.UTC(2026, 11, 1, 20, 0); // 20:00 UTC on 1 December
    assert.equal(localDay(moment, 'UTC'), '2026-12-01');
    assert.equal(localDay(moment, 'Asia/Kolkata'), '2026-12-02'); // already 01:30 next day
    assert.equal(localDay(moment, 'America/Los_Angeles'), '2026-12-01');
  });

  it('falls back to UTC for an unknown time zone', () => {
    assert.equal(localDay(Date.UTC(2026, 0, 1, 12), 'Not/AZone'), '2026-01-01');
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  });
});

describe('currentStreak', () => {
  it('survives midnight in the student’s time zone', () => {
    const tz = 'Asia/Kolkata';
    // 23:50 and 00:10 in India are the same UTC day (18:20 and 18:40 UTC)...
    const before = Date.UTC(2026, 11, 1, 18, 20);
    const after = Date.UTC(2026, 11, 1, 18, 40);
    assert.equal(localDay(before, 'UTC'), localDay(after, 'UTC'));
    // ...but two different days for the student, so the streak is 2.
    const days = [localDay(before, tz), localDay(after, tz)];
    assert.deepEqual(days, ['2026-12-01', '2026-12-02']);
    assert.equal(currentStreak(days, '2026-12-02'), 2);
  });

  it('breaks after a missed day', () => {
    assert.equal(currentStreak(['2026-11-28', '2026-11-29', '2026-12-01'], '2026-12-01'), 1);
    assert.equal(currentStreak(['2026-11-28', '2026-11-29'], '2026-12-01'), 0);
  });

  it('stays alive until today is over', () => {
    assert.equal(currentStreak(['2026-11-29', '2026-11-30'], '2026-12-01'), 2);
  });
});

describe('longestStreak', () => {
  it('finds the longest run', () => {
    assert.equal(
      longestStreak(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11']),
      3,
    );
    assert.equal(longestStreak([]), 0);
  });
});

describe('weekly chart and goal', () => {
  it('lists the last seven days, oldest first', () => {
    const week = lastSevenDays({ '2026-12-01': { cards: 12, seconds: 300 } }, '2026-12-01');
    assert.equal(week.length, 7);
    assert.equal(week[0].day, '2026-11-25');
    assert.deepEqual(week[6], { day: '2026-12-01', cards: 12, minutes: 5 });
  });

  it('measures the goal in cards or minutes', () => {
    assert.equal(goalProgress({ cards: 10 }, 20), 0.5);
    assert.equal(goalProgress({ seconds: 900 }, 10, 'minutes'), 1);
    assert.equal(goalProgress(undefined, 20), 0);
  });
});
