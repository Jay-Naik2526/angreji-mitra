const ENGLISH_PRIORITY = ['en-in', 'en-gb', 'en-us'];

/**
 * Pick the best available speech synthesis voice for a given language prefix.
 * @param {SpeechSynthesisVoice[]} voices
 * @param {'en' | 'gu'} langKind
 * @returns {SpeechSynthesisVoice | null}
 */
export function selectBestVoice(voices, langKind) {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const normalized = voices.map((voice) => ({
    voice,
    lang: String(voice.lang || '').toLowerCase(),
  }));

  if (langKind === 'en') {
    for (const targetLang of ENGLISH_PRIORITY) {
      const exact = normalized.find((item) => item.lang === targetLang || item.lang.startsWith(`${targetLang}-`));
      if (exact) return exact.voice;
    }
    const anyEn = normalized.find((item) => item.lang.startsWith('en'));
    return anyEn ? anyEn.voice : null;
  }

  if (langKind === 'gu') {
    const exactGu = normalized.find((item) => item.lang === 'gu-in');
    if (exactGu) return exactGu.voice;
    const anyGu = normalized.find((item) => item.lang.startsWith('gu'));
    return anyGu ? anyGu.voice : null;
  }

  return null;
}

/**
 * Create a safe Web Speech API text-to-speech controller.
 * Calling speak* synchronously from a click handler keeps iOS Safari happy.
 */
export function createTtsController() {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  const listeners = new Set();

  function getVoicesSafe() {
    if (!synth || typeof synth.getVoices !== 'function') return [];
    try {
      return synth.getVoices() || [];
    } catch {
      return [];
    }
  }

  let cachedVoices = getVoicesSafe();

  function refreshVoices() {
    cachedVoices = getVoicesSafe();
    for (const cb of listeners) {
      try {
        cb(cachedVoices);
      } catch {
        // Ignore listener errors.
      }
    }
  }

  if (synth && typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', refreshVoices);
  } else if (synth && 'onvoiceschanged' in synth) {
    synth.onvoiceschanged = refreshVoices;
  }

  function isSupported() {
    return Boolean(
      typeof window !== 'undefined' &&
        synth &&
        typeof window.SpeechSynthesisUtterance !== 'undefined'
    );
  }

  function hasEnglishVoice() {
    if (!isSupported()) return false;
    const voices = cachedVoices.length ? cachedVoices : getVoicesSafe();
    // iOS Safari often returns [] until first utterance; allow speaking with lang='en-IN'.
    if (voices.length === 0) return true;
    return Boolean(selectBestVoice(voices, 'en'));
  }

  function hasGujaratiVoice() {
    if (!isSupported()) return false;
    const voices = cachedVoices.length ? cachedVoices : getVoicesSafe();
    return Boolean(selectBestVoice(voices, 'gu'));
  }

  function stop() {
    if (!synth || typeof synth.cancel !== 'function') return;
    if (!synth.speaking && !synth.pending) return;
    try {
      synth.cancel();
    } catch {
      // Ignore speech synthesis cancel errors.
    }
  }

  function speak(text, { langKind, fallbackLang, rate = 0.9, onStart, onEnd, onError }) {
    if (!isSupported() || !text) {
      if (typeof onError === 'function') onError();
      return false;
    }

    try {
      const voices = cachedVoices.length ? cachedVoices : getVoicesSafe();
      const voice = selectBestVoice(voices, langKind);
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = (voice && voice.lang) || fallbackLang;
      if (voice) utterance.voice = voice;
      utterance.rate = rate;

      if (typeof onStart === 'function') utterance.onstart = onStart;
      if (typeof onEnd === 'function') utterance.onend = onEnd;
      if (typeof onError === 'function') utterance.onerror = onError;

      synth.cancel();
      synth.speak(utterance);
      return true;
    } catch {
      if (typeof onError === 'function') onError();
      return false;
    }
  }

  function speakEnglish(text, rate = 0.9, callbacks = {}) {
    return speak(text, {
      langKind: 'en',
      fallbackLang: 'en-IN',
      rate,
      ...callbacks,
    });
  }

  function speakGujarati(text, callbacks = {}) {
    return speak(text, {
      langKind: 'gu',
      fallbackLang: 'gu-IN',
      rate: 0.9,
      ...callbacks,
    });
  }

  function subscribeVoices(cb) {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  return {
    isSupported,
    hasEnglishVoice,
    hasGujaratiVoice,
    speakEnglish,
    speakGujarati,
    stop,
    subscribeVoices,
  };
}
