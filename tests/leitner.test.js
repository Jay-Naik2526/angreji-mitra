import { describe, expect, it } from 'vitest';
import {
  createSavedEntry,
  getDueCards,
  isCardDue,
  reviewCard,
} from '../src/data/leitner.js';

describe('Leitner spaced repetition', () => {
  it('creates new entries in box 1 due today', () => {
    const entry = createSavedEntry('2026-05-10', '2026-05-10T09:00:00.000Z');
    expect(entry).toEqual({
      box: 1,
      due: '2026-05-10',
      addedAt: '2026-05-10T09:00:00.000Z',
    });
    expect(isCardDue(entry, '2026-05-10')).toBe(true);
  });

  it('advances boxes 1 -> 2 -> 3 -> 4 -> 4 with 1, 3, 7, 14 day intervals', () => {
    let card = createSavedEntry('2026-05-01', '2026-05-01T08:00:00.000Z');

    card = reviewCard(card, true, '2026-05-01');
    expect(card.box).toBe(2);
    expect(card.due).toBe('2026-05-02'); // +1 day

    card = reviewCard(card, true, '2026-05-02');
    expect(card.box).toBe(3);
    expect(card.due).toBe('2026-05-05'); // +3 days

    card = reviewCard(card, true, '2026-05-05');
    expect(card.box).toBe(4);
    expect(card.due).toBe('2026-05-12'); // +7 days

    card = reviewCard(card, true, '2026-05-12');
    expect(card.box).toBe(4);
    expect(card.due).toBe('2026-05-26'); // +14 days
  });

  it('resets a missed card back to box 1 due today', () => {
    const card = { box: 3, due: '2026-05-10', addedAt: '2026-05-01T08:00:00.000Z' };
    const updated = reviewCard(card, false, '2026-05-10');
    expect(updated.box).toBe(1);
    expect(updated.due).toBe('2026-05-10');
  });

  it('orders due cards oldest-due first and caps at 10 cards by default', () => {
    const saved = {};
    for (let i = 1; i <= 12; i += 1) {
      const day = String(i).padStart(2, '0');
      saved[`p-${i}`] = {
        box: i % 2 === 0 ? 2 : 1,
        due: `2026-05-${day}`,
        addedAt: `2026-05-01T00:00:${day}.000Z`,
      };
    }
    saved['future'] = {
      box: 1,
      due: '2026-05-20',
      addedAt: '2026-05-01T00:00:00.000Z',
    };

    const due = getDueCards(saved, '2026-05-12');
    expect(due.length).toBe(10);
    expect(due[0].phraseId).toBe('p-1');
    expect(due[9].phraseId).toBe('p-10');
    expect(due.some((item) => item.phraseId === 'future')).toBe(false);
  });
});
