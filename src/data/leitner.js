import { addDays, toLocalDateString } from './streak.js';

export const LEITNER_INTERVALS = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
};

export const MAX_BOX = 4;
export const DEFAULT_REVIEW_LIMIT = 10;

/**
 * Create a new saved phrase entry starting in Box 1, due immediately.
 * @param {string} [today=toLocalDateString()]
 * @param {string} [nowIso=new Date().toISOString()]
 * @returns {{ box: number, due: string, addedAt: string }}
 */
export function createSavedEntry(today = toLocalDateString(), nowIso = new Date().toISOString()) {
  return {
    box: 1,
    due: today,
    addedAt: nowIso,
  };
}

/**
 * Advance or reset a saved card after review.
 * @param {{ box?: number, due?: string, addedAt?: string }} entry
 * @param {boolean} remembered
 * @param {string} [today=toLocalDateString()]
 * @returns {{ box: number, due: string, addedAt?: string }}
 */
export function reviewCard(entry, remembered, today = toLocalDateString()) {
  const safeEntry = entry || createSavedEntry(today);

  if (!remembered) {
    return {
      ...safeEntry,
      box: 1,
      due: today,
    };
  }

  const currentBox = Math.min(MAX_BOX, Math.max(1, Number(safeEntry.box) || 1));
  const intervalDays = LEITNER_INTERVALS[currentBox];
  const nextBox = Math.min(MAX_BOX, currentBox + 1);

  return {
    ...safeEntry,
    box: nextBox,
    due: addDays(today, intervalDays),
  };
}

/**
 * Check whether a saved card is due for review on or before `today`.
 * @param {{ due?: string }} entry
 * @param {string} [today=toLocalDateString()]
 * @returns {boolean}
 */
export function isCardDue(entry, today = toLocalDateString()) {
  return Boolean(entry && typeof entry.due === 'string' && entry.due <= today);
}

/**
 * Return due cards ordered by earliest due date, lowest box, then earliest addedAt,
 * capped at `limit` (default 10) to keep review sessions calm and short.
 * @param {Record<string, { box: number, due: string, addedAt?: string }>} savedMap
 * @param {string} [today=toLocalDateString()]
 * @param {number} [limit=DEFAULT_REVIEW_LIMIT]
 * @returns {Array<{ phraseId: string, box: number, due: string, addedAt?: string }>}
 */
export function getDueCards(savedMap, today = toLocalDateString(), limit = DEFAULT_REVIEW_LIMIT) {
  if (!savedMap || typeof savedMap !== 'object') {
    return [];
  }

  return Object.entries(savedMap)
    .filter(([, entry]) => isCardDue(entry, today))
    .map(([phraseId, entry]) => ({ phraseId, ...entry }))
    .sort((a, b) => {
      if (a.due !== b.due) return a.due.localeCompare(b.due);
      if (a.box !== b.box) return a.box - b.box;
      return String(a.addedAt || '').localeCompare(String(b.addedAt || ''));
    })
    .slice(0, Math.max(0, limit));
}
