/**
 * Daily goals and streaks. A "day" is a calendar date in the student's own time zone,
 * written as 'YYYY-MM-DD', so studying at 23:50 and again at 00:10 counts as two days
 * for them even when it is the same day in UTC.
 */

/**
 * The calendar date of a moment in a time zone.
 * @param {number} ms  ms since the epoch
 * @param {string} timeZone  IANA name such as 'Asia/Kolkata'; falls back to UTC if unknown
 * @returns {string} 'YYYY-MM-DD'
 */
export function localDay(ms, timeZone = 'UTC') {
  let zone = timeZone;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zone });
  } catch {
    zone = 'UTC';
  }
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

/**
 * Moves a 'YYYY-MM-DD' date by whole days.
 * @param {string} day
 * @param {number} n
 */
export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Days in a row with some study, counting back from today. If today has nothing yet the
 * streak is still alive (there is time left), so it counts back from yesterday instead.
 * @param {Iterable<string>} studiedDays  'YYYY-MM-DD' dates with at least one review
 * @param {string} today
 */
export function currentStreak(studiedDays, today) {
  const days = new Set(studiedDays);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/** The longest run of days in a row. */
export function longestStreak(studiedDays) {
  const sorted = [...new Set(studiedDays)].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of sorted) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/**
 * The last seven days ending today, oldest first, for the weekly chart.
 * @param {Record<string, { cards?: number, seconds?: number }>} activity  by day
 * @param {string} today
 */
export function lastSevenDays(activity, today) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const a = activity[day] || {};
    return { day, cards: a.cards || 0, minutes: Math.round((a.seconds || 0) / 60) };
  });
}

/**
 * How far today's goal is reached, from 0 to 1.
 * @param {{ cards?: number, seconds?: number } | undefined} todayActivity
 * @param {number} goal
 * @param {'cards' | 'minutes'} unit
 */
export function goalProgress(todayActivity, goal, unit = 'cards') {
  const done = unit === 'minutes' ? (todayActivity?.seconds || 0) / 60 : todayActivity?.cards || 0;
  return Math.min(1, goal > 0 ? done / goal : 0);
}
