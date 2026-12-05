import { describe, expect, it } from 'vitest';
import { getLessons } from '../src/data/content.js';
import {
  calculateStars,
  generateQuizQuestions,
  NO_AUDIO_TYPES,
  QUIZ_TYPES,
} from '../src/quiz/engine.js';

describe('quiz engine', () => {
  it('generates questions rotating across all 3 audio/reading types with max 4 unique choices', () => {
    const lessons = getLessons();
    const lesson = lessons[0];
    const questions = generateQuizQuestions(lesson, lessons, {
      audioAvailable: true,
      rng: () => 0.25,
    });

    expect(questions.length).toBe(lesson.phrases.length);

    const typesUsed = new Set(questions.map((q) => q.type));
    for (const expectedType of QUIZ_TYPES) {
      expect(typesUsed.has(expectedType)).toBe(true);
    }

    for (const q of questions) {
      expect(q.choices.length).toBeLessThanOrEqual(4);
      expect(q.choices.length).toBe(4);
      expect(q.choices.filter((c) => c.isCorrect).length).toBe(1);

      const uniqueIds = new Set(q.choices.map((c) => c.phraseId));
      expect(uniqueIds.size).toBe(4);
    }
  });

  it('falls back to visual-only question types when audio is unavailable', () => {
    const lessons = getLessons();
    const questions = generateQuizQuestions(lessons[1], lessons, {
      audioAvailable: false,
      rng: () => 0.5,
    });

    for (const q of questions) {
      expect(NO_AUDIO_TYPES.includes(q.type)).toBe(true);
    }
  });

  it('avoids near-duplicate distractors', () => {
    const customLesson = {
      id: 'custom-1',
      order: 1,
      title: { gu: 'કસોટી' },
      phrases: [
        { id: 'p1', en: 'Turn left here.', gu: 'અહીંથી ડાબી બાજુ વળો.', guTranslit: 'ટર્ન લેફ્ટ હિયર.' },
        { id: 'p2', en: 'Turn left here!', gu: 'ડાબી બાજુ વળો.', guTranslit: 'ટર્ન લેફ્ટ હિયર.' },
        { id: 'p3', en: 'Go straight ahead.', gu: 'સીધા આગળ જાઓ.', guTranslit: 'ગો સ્ટ્રેટ અહેડ.' },
        { id: 'p4', en: 'Please stop here.', gu: 'અહીં રોકો.', guTranslit: 'પ્લીઝ સ્ટૉપ હિયર.' },
        { id: 'p5', en: 'Where is the station?', gu: 'સ્ટેશન ક્યાં છે?', guTranslit: 'વેર ઇઝ ધ સ્ટેશન?' },
      ],
    };

    const questions = generateQuizQuestions(customLesson, [customLesson], {
      audioAvailable: true,
      rng: () => 0.1,
    });
    const q1 = questions[0];
    expect(q1.choices.some((c) => c.phraseId === 'p2')).toBe(false);
  });

  it('computes 1 to 3 stars gently', () => {
    expect(calculateStars(7, 7)).toBe(3);
    expect(calculateStars(6, 7)).toBe(3);
    expect(calculateStars(4, 7)).toBe(2);
    expect(calculateStars(2, 7)).toBe(1);
    expect(calculateStars(0, 7)).toBe(1);
  });
});
