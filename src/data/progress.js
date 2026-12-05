import { createSavedEntry, reviewCard } from './leitner.js';
import { recordPracticeDay, toLocalDateString } from './streak.js';

export const STORAGE_KEY = 'gela.progress.v1';
export const VALID_FONT_SCALES = [1, 1.25, 1.5];
export const VALID_TTS_RATES = [0.7, 0.9];

/**
 * Return a fresh default progress state object.
 */
export function createDefaultProgress() {
  return {
    streak: { count: 0, lastDay: null },
    lessons: {},
    saved: {},
    settings: { fontScale: 1, translit: true, ttsRate: 0.9 },
    meta: { onboardingDone: false, micDisclosureAccepted: false },
  };
}

function normalizeSettings(rawSettings, fallback) {
  const s = rawSettings && typeof rawSettings === 'object' ? rawSettings : {};
  const fontScale = VALID_FONT_SCALES.includes(s.fontScale) ? s.fontScale : fallback.fontScale;
  const ttsRate = VALID_TTS_RATES.includes(s.ttsRate) ? s.ttsRate : fallback.ttsRate;
  const translit = typeof s.translit === 'boolean' ? s.translit : fallback.translit;
  return { fontScale, translit, ttsRate };
}

function normalizeProgress(raw) {
  const defaults = createDefaultProgress();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const streak =
    raw.streak && typeof raw.streak === 'object'
      ? {
          count: Number.isFinite(raw.streak.count) && raw.streak.count >= 0 ? Math.floor(raw.streak.count) : 0,
          lastDay: typeof raw.streak.lastDay === 'string' ? raw.streak.lastDay : null,
        }
      : defaults.streak;

  const lessons = raw.lessons && typeof raw.lessons === 'object' && !Array.isArray(raw.lessons) ? { ...raw.lessons } : {};
  const saved = raw.saved && typeof raw.saved === 'object' && !Array.isArray(raw.saved) ? { ...raw.saved } : {};
  const settings = normalizeSettings(raw.settings, defaults.settings);
  const meta =
    raw.meta && typeof raw.meta === 'object'
      ? {
          onboardingDone: Boolean(raw.meta.onboardingDone),
          micDisclosureAccepted: Boolean(raw.meta.micDisclosureAccepted),
        }
      : defaults.meta;

  return { streak, lessons, saved, settings, meta };
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/**
 * Create a localStorage-backed progress store under `gela.progress.v1`.
 * Recovers gracefully when storage is unavailable or contains corrupt JSON.
 * @param {Storage | null} [storage=globalThis.localStorage]
 */
export function createProgressStore(storage = globalThis.localStorage ?? null) {
  function load() {
    if (!storage || typeof storage.getItem !== 'function') {
      return createDefaultProgress();
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultProgress();
      return normalizeProgress(JSON.parse(raw));
    } catch {
      return createDefaultProgress();
    }
  }

  let state = load();

  function save(nextState = state) {
    state = normalizeProgress(nextState);
    if (!storage || typeof storage.setItem !== 'function') {
      return state;
    }
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota/private-mode storage errors so the app stays usable.
    }
    return cloneState(state);
  }

  function getState() {
    return cloneState(state);
  }

  function recordLessonResult(
    lessonId,
    stars,
    today = toLocalDateString(),
    nowIso = new Date().toISOString()
  ) {
    if (!lessonId) return getState();
    const clampedStars = Math.min(3, Math.max(0, Math.round(Number(stars) || 0)));
    const existing = state.lessons[lessonId] || { stars: 0, completedAt: null };
    const nextStars = Math.max(Number(existing.stars) || 0, clampedStars);
    const completedAt =
      existing.completedAt || (clampedStars >= 1 ? nowIso : null);

    return save({
      ...state,
      streak: recordPracticeDay(state.streak, today),
      lessons: {
        ...state.lessons,
        [lessonId]: { stars: nextStars, completedAt },
      },
    });
  }

  function recordPracticeActivity(today = toLocalDateString()) {
    return save({
      ...state,
      streak: recordPracticeDay(state.streak, today),
    });
  }

  function savePhrase(phraseId, today = toLocalDateString(), nowIso = new Date().toISOString()) {
    if (!phraseId) return getState();
    if (state.saved[phraseId]) {
      return getState();
    }
    return save({
      ...state,
      saved: {
        ...state.saved,
        [phraseId]: createSavedEntry(today, nowIso),
      },
    });
  }

  function recordWrongPhrase(phraseId, today = toLocalDateString(), nowIso = new Date().toISOString()) {
    if (!phraseId) return getState();
    const existing = state.saved[phraseId];
    const nextEntry = existing
      ? { ...existing, box: 1, due: today }
      : createSavedEntry(today, nowIso);

    return save({
      ...state,
      saved: {
        ...state.saved,
        [phraseId]: nextEntry,
      },
    });
  }

  function removeSavedPhrase(phraseId) {
    if (!phraseId || !state.saved[phraseId]) {
      return getState();
    }
    const nextSaved = { ...state.saved };
    delete nextSaved[phraseId];
    return save({
      ...state,
      saved: nextSaved,
    });
  }

  function reviewSavedPhrase(phraseId, remembered, today = toLocalDateString()) {
    if (!phraseId || !state.saved[phraseId]) {
      return getState();
    }
    return save({
      ...state,
      streak: recordPracticeDay(state.streak, today),
      saved: {
        ...state.saved,
        [phraseId]: reviewCard(state.saved[phraseId], remembered, today),
      },
    });
  }

  function updateSettings(patch) {
    const nextSettings = normalizeSettings({ ...state.settings, ...(patch || {}) }, state.settings);
    return save({
      ...state,
      settings: nextSettings,
    });
  }

  function updateMeta(patch) {
    return save({
      ...state,
      meta: {
        ...state.meta,
        ...(patch || {}),
      },
    });
  }

  function resetProgress() {
    if (storage && typeof storage.removeItem === 'function') {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage removal errors.
      }
    }
    state = createDefaultProgress();
    return getState();
  }

  return {
    load,
    save,
    getState,
    recordLessonResult,
    recordPracticeActivity,
    savePhrase,
    recordWrongPhrase,
    removeSavedPhrase,
    reviewSavedPhrase,
    updateSettings,
    updateMeta,
    resetProgress,
  };
}
