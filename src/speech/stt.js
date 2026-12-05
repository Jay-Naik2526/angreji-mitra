function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Feature-detect browser SpeechRecognition support.
 * @returns {boolean}
 */
export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

/**
 * iPhone/iPad apps added to the Home Screen run in a mode where Safari's speech
 * recognition is blocked. It still works in a normal Safari tab.
 * @returns {boolean}
 */
export function isIosHomeScreenApp() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    navigator.standalone === true ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
  return isIos && standalone;
}

/**
 * Check whether the page is running in a secure context required for mic access.
 * @returns {boolean}
 */
export function isSecureMicContext() {
  if (typeof window === 'undefined') return true;
  return window.isSecureContext !== false;
}

function extractInterimTranscript(results) {
  if (!results) return '';
  const parts = [];
  for (let i = 0; i < results.length; i += 1) {
    const item = results[i];
    const text = item && item[0] && item[0].transcript;
    if (typeof text === 'string' && text.trim()) {
      parts.push(text.trim());
    }
  }
  return parts.join(' ').trim();
}

function extractFinalAlternatives(results, maxAlternatives) {
  if (!results || results.length === 0) return [];
  const prefixParts = [];
  let lastFinalIndex = -1;

  for (let i = 0; i < results.length; i += 1) {
    const res = results[i];
    if (res && res.isFinal) {
      lastFinalIndex = i;
    }
  }

  if (lastFinalIndex === -1) return [];

  for (let i = 0; i < lastFinalIndex; i += 1) {
    const text = results[i] && results[i][0] && results[i][0].transcript;
    if (typeof text === 'string' && text.trim()) {
      prefixParts.push(text.trim());
    }
  }

  const prefix = prefixParts.join(' ').trim();
  const finalResult = results[lastFinalIndex];
  const alternatives = [];
  const limit = Math.min(finalResult.length, Math.max(1, maxAlternatives));

  for (let i = 0; i < limit; i += 1) {
    const text = finalResult[i] && finalResult[i].transcript;
    if (typeof text === 'string' && text.trim()) {
      const combined = prefix ? `${prefix} ${text.trim()}` : text.trim();
      alternatives.push(combined);
    }
  }

  return alternatives;
}

/**
 * Start a single-utterance Web Speech recognition session configured for en-IN,
 * with interim previews, automatic en-US language fallback, clean stop/finish vs abort,
 * and timeout safeguards so the mic never gets stuck.
 */
export function startRecognition({
  lang = 'en-IN',
  maxAlternatives = 3,
  timeoutMs = 15000,
  silenceMs = 2600,
  keepAlive = false,
  startDelayMs = 200,
  shouldAutoFinish,
  onAudioStart,
  onInterim,
  onResult,
  onError,
  onEnd,
} = {}) {
  const RecognitionCtor = getSpeechRecognitionCtor();
  if (!RecognitionCtor) {
    if (typeof onError === 'function') onError('unsupported');
    return { finish() {}, abort() {}, stop() {} };
  }

  if (!isSecureMicContext()) {
    if (typeof onError === 'function') onError('insecure-context');
    return { finish() {}, abort() {}, stop() {} };
  }

  let aborted = false;
  let hasFinalResult = false;
  let hasError = false;
  let latestInterim = '';
  let retriedFallbackLang = false;
  let retriedAborted = false;
  let finishing = false;
  let restarts = 0;
  let recognition = null;
  let maxTimer = null;
  let finishTimer = null;
  let idleTimer = null;

  function clearTimers() {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (maxTimer !== null) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (finishTimer !== null) {
      clearTimeout(finishTimer);
      finishTimer = null;
    }
  }

  function finalizeFromInterimOrEnd() {
    clearTimers();
    if (aborted || hasError || hasFinalResult) return;

    const trimmed = latestInterim.trim();
    if (trimmed) {
      hasFinalResult = true;
      if (typeof onResult === 'function') {
        onResult([trimmed]);
      }
      return;
    }

    hasError = true;
    if (typeof onEnd === 'function') {
      onEnd({ gotResult: false });
    }
  }

  function startSession(activeLang) {
    if (aborted) return;
    try {
      recognition = new RecognitionCtor();
      recognition.lang = activeLang;
      recognition.interimResults = true;
      // Keep listening through pauses; we decide when to stop.
      recognition.continuous = keepAlive;
      recognition.maxAlternatives = maxAlternatives;

      recognition.onaudiostart = () => {
        if (aborted) return;
        if (typeof onAudioStart === 'function') {
          onAudioStart();
        }
      };

      recognition.onresult = (event) => {
        if (aborted || hasFinalResult) return;
        const interim = extractInterimTranscript(event.results);
        if (interim) {
          latestInterim = interim;
          if (typeof onInterim === 'function') {
            onInterim(interim);
          }
        }

        // Stop as soon as the whole target sentence has been heard.
        if (
          latestInterim &&
          typeof shouldAutoFinish === 'function' &&
          shouldAutoFinish(latestInterim)
        ) {
          hasFinalResult = true;
          clearTimers();
          try {
            recognition.stop();
          } catch {
            // Ignore: the session may already be closing.
          }
          if (typeof onResult === 'function') onResult([latestInterim]);
          return;
        }

        // Otherwise stop once the learner has been quiet for a while.
        if (idleTimer !== null) clearTimeout(idleTimer);
        if (keepAlive && latestInterim && silenceMs > 0) {
          idleTimer = setTimeout(() => finish(), silenceMs);
        }

        const finalAlts = extractFinalAlternatives(event.results, maxAlternatives);
        // In keep-alive mode a pause is not the end: only a complete sentence is.
        const acceptFinal =
          finalAlts.length > 0 &&
          (!keepAlive || typeof shouldAutoFinish !== 'function' || finalAlts.some((t) => shouldAutoFinish(t)));
        if (acceptFinal) {
          hasFinalResult = true;
          clearTimers();
          if (typeof onResult === 'function') {
            onResult(finalAlts);
          }
        }


      };

      recognition.onnomatch = () => {
        if (aborted || hasFinalResult || hasError) return;
        clearTimers();
        hasError = true;
        if (typeof onEnd === 'function') {
          onEnd({ gotResult: false });
        }
      };

      recognition.onerror = (event) => {
        const code = event && event.error ? String(event.error) : 'unknown';
        if (aborted) return;

        if (code === 'language-not-supported' && activeLang === 'en-IN' && !retriedFallbackLang) {
          retriedFallbackLang = true;
          clearTimers();
          startSession('en-US');
          return;
        }

        // iPhones sometimes cancel a start that follows audio playback: retry once.
        if ((code === 'aborted' || code === 'audio-capture') && !hasFinalResult && !retriedAborted) {
          retriedAborted = true;
          clearTimers();
          setTimeout(() => startSession(activeLang), 400);
          return;
        }

        if (hasFinalResult || hasError) return;
        hasError = true;
        clearTimers();
        if (typeof onError === 'function') {
          onError(code);
        }
      };

      recognition.onend = () => {
        if (aborted || hasError || hasFinalResult) {
          clearTimers();
          return;
        }
        // The browser can close the mic by itself (a pause, a short glitch).
        // Reopen it instead of giving up, unless we asked it to stop.
        if (keepAlive && !finishing && restarts < 4) {
          restarts += 1;
          setTimeout(() => startSession(activeLang), 150);
          return;
        }
        clearTimers();
        finalizeFromInterimOrEnd();
      };

      if (timeoutMs > 0 && maxTimer === null) {
        maxTimer = setTimeout(() => {
          finish();
        }, timeoutMs);
      }

      recognition.start();
    } catch {
      clearTimers();
      hasError = true;
      if (typeof onError === 'function') onError('start-failed');
    }
  }

  function finish() {
    if (aborted || hasFinalResult || hasError || !recognition) return;
    finishing = true;
    if (maxTimer !== null) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
    try {
      recognition.stop();
    } catch {
      finalizeFromInterimOrEnd();
      return;
    }

    if (finishTimer === null) {
      finishTimer = setTimeout(() => {
        finalizeFromInterimOrEnd();
      }, 2500);
    }
  }

  function abort() {
    if (aborted) return;
    aborted = true;
    clearTimers();
    if (!recognition) return;
    try {
      recognition.abort();
    } catch {
      // Ignore abort errors if session already closed.
    }
  }

  // Give the phone a moment to release the speaker before the mic opens.
  if (startDelayMs > 0) setTimeout(() => startSession(lang), startDelayMs);
  else startSession(lang);

  return {
    finish,
    abort,
    stop: abort,
  };
}
