import lessonsData from '../../content/lessons.json';

/**
 * Validate the static lessons JSON structure and ensure stable unique IDs.
 * @param {unknown} data
 * @returns {object}
 */
export function validateLessonsData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Lessons data must be an object.');
  }

  if (typeof data.version !== 'number') {
    throw new Error('Lessons data must include a numeric version.');
  }

  if (!Array.isArray(data.lessons) || data.lessons.length === 0) {
    throw new Error('Lessons data must include a non-empty lessons array.');
  }

  const seenLessonIds = new Set();
  const seenPhraseIds = new Set();

  for (const lesson of data.lessons) {
    if (!lesson || typeof lesson !== 'object') {
      throw new Error('Each lesson must be an object.');
    }
    if (typeof lesson.id !== 'string' || !lesson.id.trim()) {
      throw new Error('Each lesson must have a non-empty string id.');
    }
    if (seenLessonIds.has(lesson.id)) {
      throw new Error(`Duplicate lesson id: ${lesson.id}`);
    }
    seenLessonIds.add(lesson.id);

    if (typeof lesson.order !== 'number') {
      throw new Error(`Lesson ${lesson.id} must have a numeric order.`);
    }
    if (!lesson.title || typeof lesson.title.gu !== 'string' || !lesson.title.gu.trim()) {
      throw new Error(`Lesson ${lesson.id} must include title.gu.`);
    }
    if (lesson.kind === 'review') {
      if (!Array.isArray(lesson.reviewOf) || lesson.reviewOf.length === 0) {
        throw new Error(`Review lesson ${lesson.id} must list reviewOf lesson ids.`);
      }
      continue;
    }
    if (!Array.isArray(lesson.phrases) || lesson.phrases.length === 0) {
      throw new Error(`Lesson ${lesson.id} must include at least one phrase.`);
    }

    for (const phrase of lesson.phrases) {
      if (!phrase || typeof phrase !== 'object') {
        throw new Error(`Invalid phrase in lesson ${lesson.id}.`);
      }
      if (typeof phrase.id !== 'string' || !phrase.id.trim()) {
        throw new Error(`Phrase in lesson ${lesson.id} is missing an id.`);
      }
      if (seenPhraseIds.has(phrase.id)) {
        throw new Error(`Duplicate phrase id: ${phrase.id}`);
      }
      seenPhraseIds.add(phrase.id);

      if (typeof phrase.en !== 'string' || !phrase.en.trim()) {
        throw new Error(`Phrase ${phrase.id} is missing English text.`);
      }
      if (typeof phrase.gu !== 'string' || !phrase.gu.trim()) {
        throw new Error(`Phrase ${phrase.id} is missing Gujarati meaning.`);
      }
      if (typeof phrase.guTranslit !== 'string' || !phrase.guTranslit.trim()) {
        throw new Error(`Phrase ${phrase.id} is missing Gujarati transliteration.`);
      }
    }
  }

  return data;
}

/**
 * Return lessons sorted by their numeric `order`.
 * @param {object} [data=lessonsData]
 * @returns {Array<object>}
 */
export function getLessons(data = lessonsData) {
  const validated = validateLessonsData(data);
  const sorted = [...validated.lessons].sort((a, b) => a.order - b.order);
  const byId = new Map(sorted.map((lesson) => [lesson.id, lesson]));
  // Review days reuse three phrases from each day of their week.
  return sorted.map((lesson) => {
    if (lesson.kind !== 'review') return lesson;
    const phrases = lesson.reviewOf.flatMap((id) => {
      const day = byId.get(id);
      if (!day) return [];
      return REVIEW_PICKS.map((i) => day.phrases[i]).filter(Boolean);
    });
    return { ...lesson, phrases };
  });
}

const REVIEW_PICKS = [1, 4, 8];

/**
 * Look up a single lesson by its stable ID.
 * @param {string} lessonId
 * @param {object} [data=lessonsData]
 * @returns {object|null}
 */
export function getLessonById(lessonId, data = lessonsData) {
  if (!lessonId) return null;
  const lessons = getLessons(data);
  return lessons.find((lesson) => lesson.id === lessonId) || null;
}

/**
 * Return a flat list of all phrases annotated with `lessonId`.
 * @param {object} [data=lessonsData]
 * @returns {Array<object>}
 */
export function getAllPhrases(data = lessonsData) {
  const lessons = getLessons(data);
  const phrases = [];
  for (const lesson of lessons) {
    if (lesson.kind === 'review') continue;
    for (const phrase of lesson.phrases) {
      phrases.push({ ...phrase, lessonId: lesson.id });
    }
  }
  return phrases;
}

/**
 * Look up a single phrase by ID across all lessons.
 * @param {string} phraseId
 * @param {object} [data=lessonsData]
 * @returns {object|null}
 */
export function getPhraseById(phraseId, data = lessonsData) {
  if (!phraseId) return null;
  return getAllPhrases(data).find((phrase) => phrase.id === phraseId) || null;
}
