import { describe, expect, it } from 'vitest';
import {
  getAllPhrases,
  getLessonById,
  getLessons,
  getPhraseById,
  validateLessonsData,
} from '../src/data/content.js';

describe('content loader', () => {
  it('loads 72 sessions (60 new days plus 12 weekly reviews) in order', () => {
    const lessons = getLessons();
    expect(lessons.length).toBe(72);
    expect(lessons[0].id).toBe('d01');
    expect(lessons[5].id).toBe('r01');
    expect(lessons[71].id).toBe('r12');
    expect(lessons.map((l) => l.order)).toEqual(Array.from({ length: 72 }, (_, i) => i + 1));
    expect(lessons.filter((l) => l.kind === 'day').every((l) => l.phrases.length === 10)).toBe(true);
  });

  it('builds each review day from its own week', () => {
    const review = getLessonById('r02');
    expect(review.kind).toBe('review');
    expect(review.phrases.length).toBe(15);
    expect(review.phrases.every((p) => /^d(0[6-9]|10)-/.test(p.id))).toBe(true);
  });

  it('finds lessons and phrases by stable ID', () => {
    const lesson = getLessonById('d21');
    expect(lesson).not.toBeNull();
    expect(lesson.title.en).toBe('At the market');

    const phrase = getPhraseById('d01-p7');
    expect(phrase).not.toBeNull();
    expect(phrase.en).toBe('How are you?');
    expect(phrase.lessonId).toBe('d01');

    expect(getLessonById('missing')).toBeNull();
    expect(getPhraseById('missing')).toBeNull();
  });

  it('flattens all phrases with lessonId attached', () => {
    const all = getAllPhrases();
    expect(all.length).toBe(600);
    expect(all.every((p) => typeof p.lessonId === 'string')).toBe(true);
  });

  it('rejects duplicate IDs and missing required fields', () => {
    expect(() => validateLessonsData(null)).toThrow();
    expect(() =>
      validateLessonsData({
        version: 1,
        lessons: [
          {
            id: 'dup',
            order: 1,
            title: { gu: 'એક' },
            phrases: [{ id: 'p1', en: 'Hi', gu: 'નમસ્તે', guTranslit: 'હાય' }],
          },
          {
            id: 'dup',
            order: 2,
            title: { gu: 'બે' },
            phrases: [{ id: 'p2', en: 'Bye', gu: 'આવજો', guTranslit: 'બાય' }],
          },
        ],
      })
    ).toThrow(/Duplicate lesson id/);

    expect(() =>
      validateLessonsData({
        version: 1,
        lessons: [
          {
            id: 'l1',
            order: 1,
            title: { gu: 'એક' },
            phrases: [{ id: 'p1', en: 'Hi', gu: 'નમસ્તે', guTranslit: '' }],
          },
        ],
      })
    ).toThrow(/transliteration/);
  });
});
