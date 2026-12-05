const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Format a Date as a local-calendar YYYY-MM-DD string (avoids UTC day shifts).
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function toLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateParts(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Add an integer number of calendar days to a YYYY-MM-DD string.
 * @param {string} dateStr
 * @param {number} days
 * @returns {string}
 */
export function addDays(dateStr, days) {
  const utcMs = parseDateParts(dateStr) + days * MS_PER_DAY;
  const shifted = new Date(utcMs);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Compute exact integer day difference (toDateStr - fromDateStr).
 * @param {string} fromDateStr
 * @param {string} toDateStr
 * @returns {number}
 */
export function daysBetween(fromDateStr, toDateStr) {
  return Math.round((parseDateParts(toDateStr) - parseDateParts(fromDateStr)) / MS_PER_DAY);
}

/**
 * Evaluate the learner's current streak with forgiving 1-missed-day pause semantics.
 * @param {{ count?: number, lastDay?: string | null }} streak
 * @param {string} [today=toLocalDateString()]
 * @returns {{ count: number, status: 'idle' | 'done_today' | 'active' | 'paused' }}
 */
export function getEffectiveStreak(streak, today = toLocalDateString()) {
  if (!streak || !streak.lastDay || !streak.count || streak.count <= 0) {
    return { count: 0, status: 'idle' };
  }

  let diff;
  try {
    diff = daysBetween(streak.lastDay, today);
  } catch {
    return { count: 0, status: 'idle' };
  }

  if (diff <= 0) {
    return { count: streak.count, status: 'done_today' };
  }
  if (diff === 1) {
    return { count: streak.count, status: 'active' };
  }
  if (diff === 2) {
    return { count: streak.count, status: 'paused' };
  }
  return { count: 0, status: 'idle' };
}

/**
 * Update streak state when the learner completes practice today.
 * Missing 1 full day pauses the streak without resetting it; 2+ missed days start fresh at 1.
 * @param {{ count?: number, lastDay?: string | null }} streak
 * @param {string} [today=toLocalDateString()]
 * @returns {{ count: number, lastDay: string }}
 */
export function recordPracticeDay(streak, today = toLocalDateString()) {
  if (!streak || !streak.lastDay || !streak.count || streak.count <= 0) {
    return { count: 1, lastDay: today };
  }

  let diff;
  try {
    diff = daysBetween(streak.lastDay, today);
  } catch {
    return { count: 1, lastDay: today };
  }

  if (diff <= 0) {
    return { count: streak.count, lastDay: streak.lastDay };
  }
  if (diff === 1 || diff === 2) {
    return { count: streak.count + 1, lastDay: today };
  }
  return { count: 1, lastDay: today };
}
