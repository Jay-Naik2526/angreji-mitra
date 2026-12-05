import { describe, expect, it } from 'vitest';
import { createProgressStore, STORAGE_KEY } from '../src/data/progress.js';

function createMemoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
  };
}

describe('progress store', () => {
  it('initializes defaults and persists under gela.progress.v1', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    expect(store.getState()).toEqual({
      streak: { count: 0, lastDay: null },
      lessons: {},
      saved: {},
      settings: { fontScale: 1, translit: true, ttsRate: 0.9 },
      meta: { onboardingDone: false, micDisclosureAccepted: false },
    });

    store.updateSettings({ fontScale: 1.25, translit: true, ttsRate: 0.7 });
    const raw = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(raw.settings).toEqual({ fontScale: 1.25, translit: true, ttsRate: 0.7 });
  });

  it('recovers cleanly from corrupt JSON in storage', () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const store = createProgressStore(storage);
    expect(store.getState().settings.fontScale).toBe(1);
  });

  it('records lesson stars with high-water mark and updates streak', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.recordLessonResult('greetings-1', 3, '2026-05-10', '2026-05-10T10:00:00.000Z');
    // Lower score later does not overwrite 3 stars
    const afterLower = store.recordLessonResult(
      'greetings-1',
      1,
      '2026-05-11',
      '2026-05-11T10:00:00.000Z'
    );

    expect(afterLower.lessons['greetings-1']).toEqual({
      stars: 3,
      completedAt: '2026-05-10T10:00:00.000Z',
    });
    expect(afterLower.streak).toEqual({ count: 2, lastDay: '2026-05-11' });
  });

  it('supports saving, flagging wrong phrases, reviewing, and removing', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.savePhrase('greetings-1-p1', '2026-05-10', '2026-05-10T09:00:00.000Z');
    store.reviewSavedPhrase('greetings-1-p1', true, '2026-05-10');
    expect(store.getState().saved['greetings-1-p1'].box).toBe(2);
    expect(store.getState().saved['greetings-1-p1'].due).toBe('2026-05-11');

    // Wrong answer resets existing saved card to box 1 due today
    store.recordWrongPhrase('greetings-1-p1', '2026-05-11', '2026-05-11T09:00:00.000Z');
    expect(store.getState().saved['greetings-1-p1'].box).toBe(1);
    expect(store.getState().saved['greetings-1-p1'].due).toBe('2026-05-11');

    // Wrong answer also adds unseen phrase
    store.recordWrongPhrase('shopping-1-p1', '2026-05-11', '2026-05-11T09:05:00.000Z');
    expect(store.getState().saved['shopping-1-p1'].box).toBe(1);

    store.removeSavedPhrase('shopping-1-p1');
    expect(store.getState().saved['shopping-1-p1']).toBeUndefined();
  });

  it('clamps invalid settings and resets progress cleanly', () => {
    const storage = createMemoryStorage();
    const store = createProgressStore(storage);

    store.updateSettings({ fontScale: 99, ttsRate: 2.5, translit: 'yes' });
    expect(store.getState().settings).toEqual({ fontScale: 1, translit: true, ttsRate: 0.9 });

    store.savePhrase('greetings-1-p1', '2026-05-10');
    store.resetProgress();
    expect(store.getState().saved).toEqual({});
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
