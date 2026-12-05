import { icon } from './icons.js';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escape dynamic strings before inserting into HTML templates.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Format 0-3 stars visually with a Gujarati screen-reader label.
 * @param {number} stars
 * @returns {string}
 */
export function renderStarsHtml(stars) {
  const safe = Math.min(3, Math.max(0, Math.round(Number(stars) || 0)));
  const parts = [];
  for (let i = 0; i < 3; i += 1) {
    parts.push(
      `<span class="star ${i < safe ? 'is-on' : ''}">${icon('star', { size: 20, fill: i < safe })}</span>`
    );
  }
  return `<span class="stars" role="img" aria-label="${safe} માંથી 3 તારા">${parts.join('')}</span>`;
}
