import { levenshtein, normalizePhrase } from '../speech/matcher.js';

export const QUIZ_TYPES = ['listen-en-pick-gu', 'see-gu-pick-en', 'listen-en-pick-en'];
export const NO_AUDIO_TYPES = ['see-en-pick-gu', 'see-gu-pick-en'];

function shuffleArray(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isNearDuplicate(a, b) {
  const enA = normalizePhrase(a.en);
  const enB = normalizePhrase(b.en);
  if (enA === enB) return true;
  const maxEn = Math.max(enA.length, enB.length);
  if (maxEn > 0 && 1 - levenshtein(enA, enB) / maxEn > 0.85) {
    return true;
  }

  const guA = String(a.gu || '').trim();
  const guB = String(b.gu || '').trim();
  if (guA && guA === guB) return true;

  return false;
}

function pickDistractors(targetPhrase, lesson, allLessons, count = 3, rng = Math.random) {
  const selected = [];
  const sameLessonPool = shuffleArray(
    (lesson.phrases || []).filter((p) => p.id !== targetPhrase.id),
    rng
  );
  const otherLessonsPool = shuffleArray(
    (allLessons || [])
      .filter((l) => l.id !== lesson.id)
      .flatMap((l) => l.phrases || []),
    rng
  );

  for (const candidate of [...sameLessonPool, ...otherLessonsPool]) {
    if (selected.length >= count) break;
    if (isNearDuplicate(candidate, targetPhrase)) continue;
    if (selected.some((existing) => isNearDuplicate(existing, candidate))) continue;
    selected.push(candidate);
  }

  return selected;
}

/**
 * Generate quiz questions for a lesson across the 3 MVP question types
 * (or silent visual types when audio is unavailable).
 * @param {object} lesson
 * @param {Array<object>} allLessons
 * @param {{ audioAvailable?: boolean, rng?: () => number }} [options]
 * @returns {Array<object>}
 */
export function generateQuizQuestions(
  lesson,
  allLessons = [],
  { audioAvailable = true, rng = Math.random } = {}
) {
  if (!lesson || !Array.isArray(lesson.phrases) || lesson.phrases.length === 0) {
    return [];
  }

  const types = audioAvailable ? QUIZ_TYPES : NO_AUDIO_TYPES;

  return lesson.phrases.map((phrase, index) => {
    const type = types[index % types.length];
    const distractors = pickDistractors(phrase, lesson, allLessons, 3, rng);
    const rawChoices = [phrase, ...distractors].map((item) => ({
      phraseId: item.id,
      en: item.en,
      gu: item.gu,
      guTranslit: item.guTranslit,
      isCorrect: item.id === phrase.id,
    }));

    return {
      id: `q-${lesson.id}-${phrase.id}`,
      type,
      phrase,
      choices: shuffleArray(rawChoices, rng),
      isRetry: false,
    };
  });
}

/**
 * Award 1–3 encouraging stars based on first-try quiz accuracy.
 * @param {number} firstTryCorrect
 * @param {number} total
 * @returns {1 | 2 | 3}
 */
export function calculateStars(firstTryCorrect, total) {
  if (!total || total <= 0) return 1;
  const ratio = firstTryCorrect / total;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.55) return 2;
  return 1;
}
