import { isCompleteMatch, matchSpeech } from '../../speech/matcher.js';
import { isIosHomeScreenApp, isSpeechRecognitionSupported, startRecognition } from '../../speech/stt.js';
import { escapeHtml } from '../escape.js';
import { icon } from '../icons.js';
import { renderStepper } from '../stepper.js';

export function renderLessonPlayer(
  container,
  { lesson, initialIndex = 0, hasWarmup = true, store, tts, onBack, onStartQuiz }
) {
  let currentIndex = Math.max(0, Math.min(lesson.phrases.length - 1, initialIndex));
  let speakingFeedback = null; // { kind: 'success' | 'gentle', text: string, heard?: string }
  let isListening = false;
  let micStage = 'idle'; // 'idle' | 'starting' | 'listening' | 'processing'
  let interimText = '';
  let showDisclosure = false;
  const iosHomeApp = isIosHomeScreenApp();
  const micSupported = iosHomeApp || isSpeechRecognitionSupported();
  let dictationDraft = '';
  let forceSelfCheck = !micSupported;
  let activeRecognition = null;
  let micSessionId = 0;

  function abortActiveRecognition() {
    micSessionId += 1;
    if (activeRecognition) {
      activeRecognition.abort();
      activeRecognition = null;
    }
    isListening = false;
    micStage = 'idle';
    interimText = '';
  }

  function updateLiveInterimDom(text) {
    const statusEl = container.querySelector('[data-mic-live]');
    if (!statusEl) return;
    if (text) {
      statusEl.textContent = `સંભળાયું: "${text}"`;
      statusEl.hidden = false;
    } else {
      statusEl.textContent = '';
      statusEl.hidden = true;
    }
  }

  function micButtonLabel() {
    if (micStage === 'processing') return 'તપાસી રહ્યા છીએ...';
    if (micStage === 'listening') return 'સાંભળું છું... બોલો';
    if (micStage === 'starting') return 'માઇક તૈયાર થાય છે, એક ક્ષણ...';
    return 'માઇકથી બોલો';
  }

  function micStatusText() {
    if (micStage === 'starting') return 'માઇક તૈયાર થાય છે. "હવે બોલો" દેખાય પછી બોલવાનું શરૂ કરો.';
    if (micStage === 'listening') return 'હવે બોલો. વાક્ય પૂરું થતાં જ આપમેળે અટકી જશે.';
    if (micStage === 'processing') return 'તમારો અવાજ તપાસી રહ્યા છીએ...';
    return '';
  }

  function render() {
    const state = store.getState();
    const phrase = lesson.phrases[currentIndex];
    const total = lesson.phrases.length;
    const pct = Math.round(((currentIndex + 1) / total) * 100);
    const isSaved = Boolean(state.saved[phrase.id]);
    const hasEnVoice = tts.hasEnglishVoice();
    const hasGuVoice = tts.hasGujaratiVoice();
    const slowRate = state.settings.ttsRate === 0.7;
    const statusMsg = micStatusText();

    const practice = showDisclosure
      ? `<div class="stack-sm">
          <p class="small">બોલવાની પ્રેક્ટિસ માટે તમારો માઇક્રોફોન વપરાશે. બ્રાઉઝર તમારો અવાજ ચકાસવા માટે સ્પીચ સર્વિસ પર મોકલી શકે છે. ન ફાવે તો માઇક વગર પણ પ્રેક્ટિસ કરી શકો છો.</p>
          <button type="button" class="btn btn-primary btn-block" data-action="accept-mic">${icon('mic', { size: 22 })}<span>માઇક ચાલુ કરો</span></button>
          <button type="button" class="btn btn-ghost btn-block" data-action="skip-mic"><span>માઇક વગર ચાલો</span></button>
        </div>`
      : forceSelfCheck
      ? `<div class="stack-sm">
          <p class="muted">પહેલા સાંભળો, પછી મોટેથી આ વાક્ય ત્રણ વાર બોલો.</p>
          <button type="button" class="btn btn-secondary btn-block" data-action="self-spoke">${icon('check', { size: 22 })}<span>મેં બોલ્યું</span></button>
          ${
            micSupported
              ? `<button type="button" class="btn btn-ghost btn-block" data-action="retry-mic-mode">${icon('mic', { size: 22 })}<span>ફરી માઇક અજમાવો</span></button>`
              : ''
          }
        </div>`
      : iosHomeApp
      ? `<form class="stack-sm" data-dictation>
          <label for="spoken-answer">નીચેની ખાલી જગ્યામાં ટૅપ કરો. અંગ્રેજી કીબોર્ડ પસંદ કરો અને કીબોર્ડ પરનું માઇક દબાવીને વાક્ય બોલો.</label>
          <input id="spoken-answer" class="dictation-answer" lang="en" type="text" value="${escapeHtml(dictationDraft)}" autocomplete="off" required>
          <button type="submit" class="btn btn-primary btn-block">જવાબ તપાસો</button>
          <button type="button" class="btn btn-ghost btn-block" data-action="skip-mic">જાતે તપાસીશ, માઇક નહીં</button>
        </form>`
      : `<div class="stack-sm">
          <button type="button" class="btn ${isListening ? 'btn-secondary' : 'btn-primary'} btn-block" data-action="mic-practice" ${micStage === 'processing' ? 'disabled' : ''}>
            ${icon(isListening ? 'stop' : 'mic', { size: 22, fill: isListening })}
            <span>${micButtonLabel()}</span>
          </button>
          ${statusMsg ? `<p class="muted" role="status">${escapeHtml(statusMsg)}</p>` : ''}
          <p class="small" data-mic-live lang="en" ${interimText ? '' : 'hidden'}>${
            interimText ? `સંભળાયું: "${escapeHtml(interimText)}"` : ''
          }</p>
          <button type="button" class="btn btn-ghost btn-block" data-action="skip-mic"><span>જાતે તપાસીશ, માઇક નહીં</span></button>
        </div>`;

    container.innerHTML = `
      <section class="screen">
        <div class="topbar">
          <button type="button" class="btn btn-ghost" data-action="back">${icon('arrow-left', { size: 22 })}<span>પાછા</span></button>
          <span class="counter" aria-label="વાક્ય ${currentIndex + 1} / ${total}">${currentIndex + 1} / ${total}</span>
        </div>

        ${renderStepper({ active: 'learn', warmup: hasWarmup })}

        <div class="track" aria-hidden="true"><div class="track-fill" style="width: ${pct}%"></div></div>

        <article class="card phrase-card">
          <p class="phrase-topic">${escapeHtml(lesson.title.gu)}</p>

          <div>
            <div class="phrase-en" lang="en">${escapeHtml(phrase.en)}</div>
            <div class="phrase-gu">${escapeHtml(phrase.gu)}</div>
          </div>

          ${
            state.settings.translit
              ? `<div class="translit">
                  <div class="translit-label">ગુજરાતી અક્ષરમાં ઉચ્ચાર</div>
                  <div class="translit-text">${escapeHtml(phrase.guTranslit)}</div>
                </div>`
              : ''
          }

          ${
            phrase.note
              ? `<div class="tip">${icon('bulb', { size: 20 })}<span>${escapeHtml(phrase.note)}</span></div>`
              : ''
          }

          ${
            hasEnVoice
              ? `<div class="stack-sm">
                  <div class="listen-row">
                    <button type="button" class="btn btn-primary" data-action="speak-en">${icon('volume', { size: 24 })}<span>સાંભળો</span></button>
                    <button type="button" class="btn btn-secondary" data-action="toggle-speed" aria-pressed="${slowRate ? 'true' : 'false'}">
                      <span>${slowRate ? 'ધીમે' : 'સામાન્ય'}</span>
                    </button>
                  </div>
                  ${
                    hasGuVoice
                      ? `<button type="button" class="btn btn-ghost btn-block" data-action="speak-gu">${icon('volume', { size: 22 })}<span>ગુજરાતી અર્થ સાંભળો</span></button>`
                      : ''
                  }
                </div>`
              : `<div class="tip">${icon('volume-off', { size: 20 })}<span>આ ફોન પર અંગ્રેજી અવાજ મળ્યો નથી, પણ વાંચીને શીખવાનું ચાલુ રાખી શકો છો.</span></div>`
          }

          <button type="button" class="btn ${isSaved ? 'btn-secondary' : 'btn-ghost'} btn-block" data-action="toggle-save" aria-pressed="${isSaved ? 'true' : 'false'}">
            ${icon('star', { size: 22, fill: isSaved })}
            <span>${isSaved ? 'શબ્દ સાચવેલ છે' : 'શબ્દ સાચવો'}</span>
          </button>

          <div class="practice">
            <h3>બોલવાનો મહાવરો</h3>
            ${practice}
            ${
              speakingFeedback
                ? `<div class="feedback ${speakingFeedback.kind === 'success' ? 'feedback-ok' : 'feedback-gentle'}" role="status">
                    <div class="strong">${escapeHtml(speakingFeedback.text)}</div>
                    ${
                      speakingFeedback.heard
                        ? `<div class="small" lang="en">તમે બોલ્યા: "${escapeHtml(speakingFeedback.heard)}"</div>`
                        : ''
                    }
                  </div>`
                : ''
            }
          </div>
        </article>

        <div class="pager">
          <button type="button" class="btn btn-ghost" data-action="prev" ${currentIndex === 0 ? 'disabled' : ''}>
            ${icon('arrow-left', { size: 22 })}<span>પાછળ</span>
          </button>
          ${
            currentIndex < total - 1
              ? `<button type="button" class="btn btn-primary" data-action="next"><span>આગળ</span>${icon('arrow-right', { size: 22 })}</button>`
              : `<button type="button" class="btn btn-primary" data-action="start-quiz"><span>ચકાસણી શરૂ કરો</span>${icon('arrow-right', { size: 22 })}</button>`
          }
        </div>
      </section>
    `;

    bindEvents(phrase);
  }

  function mapMicErrorMessage(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      return {
        toSelfCheck: true,
        text: 'માઇક્રોફોનની પરવાનગી મળી નથી. બ્રાઉઝર સેટિંગ્સમાં માઇકની પરવાનગી આપો અથવા નીચે "મેં બોલ્યું" વાપરો.',
      };
    }
    if (code === 'insecure-context') {
      return {
        toSelfCheck: true,
        text: 'માઇક્રોફોન ફક્ત સુરક્ષિત HTTPS લિંક પર જ ચાલે છે. અત્યારે "મેં બોલ્યું" બટનથી પ્રેક્ટિસ કરો.',
      };
    }
    if (code === 'network') {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (isOffline) {
        return {
          toSelfCheck: true,
          text: 'ઇન્ટરનેટ બંધ છે — ઓફલાઇન હોવ ત્યારે "મેં બોલ્યું" દબાવીને પ્રેક્ટિસ કરો.',
        };
      }
      return {
        toSelfCheck: true,
        text: 'આ બ્રાઉઝરમાં માઇક ઓળખ સેવા ઉપલબ્ધ નથી (Brave માં તે બંધ હોય છે). માઇક માટે Safari અથવા Google Chrome વાપરો, અથવા અત્યારે "મેં બોલ્યું" થી પ્રેક્ટિસ કરો.',
      };
    }
    if (code === 'audio-capture') {
      return {
        toSelfCheck: true,
        text: 'માઇક્રોફોન ઉપકરણ મળ્યું નહીં — તમે "મેં બોલ્યું" બટનથી પ્રેક્ટિસ કરી શકો છો.',
      };
    }
    if (code === 'unsupported') {
      return {
        toSelfCheck: true,
        text: 'આ બ્રાઉઝરમાં માઇક ઓળખ ઉપલબ્ધ નથી — તમે મોટેથી બોલીને "મેં બોલ્યું" દબાવી શકો છો.',
      };
    }
    if (code === 'no-speech') {
      return {
        toSelfCheck: false,
        text: 'અવાજ સંભળાયો નહીં — માઇકની નજીક સ્પષ્ટ બોલીને ફરી પ્રયત્ન કરો.',
      };
    }
    return {
      toSelfCheck: code === 'aborted' || code === 'start-failed',
      text: `માઇકમાં થોડી અડચણ આવી (કોડ: ${code}). ફરી પ્રયત્ન કરો, અથવા "મેં બોલ્યું" થી મહાવરો કરો.`,
    };
  }

  function checkAnswer(phrase, transcripts) {
    const result = matchSpeech(phrase.en, transcripts);
    if (result.matched) {
      speakingFeedback = {
        kind: 'success',
        text: 'શાબાશ, સરસ બોલ્યા',
        heard: result.bestTranscript,
      };
      store.recordPracticeActivity();
    } else {
      speakingFeedback = {
        kind: 'gentle',
        text: 'ફરી પ્રયત્ન કરીએ. પહેલા સાંભળો અને ધીમેથી બોલો.',
        heard: result.bestTranscript,
      };
    }
    render();
  }

  function startMicCapture(phrase) {
    tts.stop();
    micSessionId += 1;
    const sessionId = micSessionId;
    isListening = true;
    micStage = 'starting';
    interimText = '';
    speakingFeedback = null;
    render();

    activeRecognition = startRecognition({
      lang: 'en-IN',
      maxAlternatives: 3,
      timeoutMs: 15000,
      keepAlive: true,
      shouldAutoFinish: (text) => isCompleteMatch(phrase.en, text),
      onAudioStart() {
        if (sessionId !== micSessionId || !isListening) return;
        micStage = 'listening';
        render();
      },
      onInterim(text) {
        if (sessionId !== micSessionId || !isListening) return;
        interimText = text;
        updateLiveInterimDom(text);
      },
      onResult(transcripts) {
        if (sessionId !== micSessionId) return;
        isListening = false;
        micStage = 'idle';
        interimText = '';
        activeRecognition = null;
        checkAnswer(phrase, transcripts);
      },
      onError(code) {
        if (sessionId !== micSessionId) return;
        isListening = false;
        micStage = 'idle';
        interimText = '';
        activeRecognition = null;
        const mapped = mapMicErrorMessage(code);
        if (mapped.toSelfCheck) {
          forceSelfCheck = true;
        }
        speakingFeedback = {
          kind: 'gentle',
          text: mapped.text,
        };
        render();
      },
      onEnd({ gotResult } = {}) {
        if (sessionId !== micSessionId) return;
        isListening = false;
        micStage = 'idle';
        interimText = '';
        activeRecognition = null;
        if (!gotResult) {
          speakingFeedback = {
            kind: 'gentle',
            text: 'અવાજ સંભળાયો નહીં — માઇકની નજીક સ્પષ્ટ બોલીને ફરી પ્રયત્ન કરો.',
          };
        }
        render();
      },
    });
  }

  function bindEvents(phrase) {
    const answer = container.querySelector('#spoken-answer');
    answer?.addEventListener('focus', () => tts.stop());
    answer?.addEventListener('input', () => { dictationDraft = answer.value; });
    container.querySelector('[data-dictation]')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const transcript = answer.value.trim();
      if (transcript) checkAnswer(phrase, [transcript]);
    });

    container.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      abortActiveRecognition();
      tts.stop();
      onBack();
    });

    container.querySelectorAll('[data-action="speak-en"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isListening) abortActiveRecognition();
        const currentSettings = store.getState().settings;
        tts.speakEnglish(phrase.en, currentSettings.ttsRate);
      });
    });

    container.querySelector('[data-action="speak-gu"]')?.addEventListener('click', () => {
      if (isListening) abortActiveRecognition();
      tts.speakGujarati(phrase.gu);
    });

    container.querySelector('[data-action="toggle-speed"]')?.addEventListener('click', () => {
      const curr = store.getState().settings.ttsRate;
      store.updateSettings({ ttsRate: curr === 0.7 ? 0.9 : 0.7 });
      render();
    });

    container.querySelector('[data-action="toggle-save"]')?.addEventListener('click', () => {
      const saved = Boolean(store.getState().saved[phrase.id]);
      if (saved) {
        store.removeSavedPhrase(phrase.id);
      } else {
        store.savePhrase(phrase.id);
      }
      render();
    });

    container.querySelector('[data-action="mic-practice"]')?.addEventListener('click', () => {
      if (isListening) {
        if (activeRecognition && micStage !== 'processing') {
          micStage = 'processing';
          render();
          activeRecognition.finish();
        }
        return;
      }
      if (!store.getState().meta.micDisclosureAccepted) {
        showDisclosure = true;
        render();
        return;
      }
      startMicCapture(phrase);
    });

    container.querySelector('[data-action="accept-mic"]')?.addEventListener('click', () => {
      store.updateMeta({ micDisclosureAccepted: true });
      showDisclosure = false;
      startMicCapture(phrase);
    });

    container.querySelector('[data-action="skip-mic"]')?.addEventListener('click', () => {
      abortActiveRecognition();
      showDisclosure = false;
      forceSelfCheck = true;
      speakingFeedback = null;
      render();
    });

    container.querySelector('[data-action="retry-mic-mode"]')?.addEventListener('click', () => {
      forceSelfCheck = false;
      speakingFeedback = null;
      render();
    });

    container.querySelector('[data-action="self-spoke"]')?.addEventListener('click', () => {
      store.recordPracticeActivity();
      speakingFeedback = {
        kind: 'success',
        text: 'શાબાશ, આમ જ મહાવરો કરતા રહો',
      };
      render();
    });

    container.querySelector('[data-action="prev"]')?.addEventListener('click', () => {
      if (currentIndex > 0) {
        abortActiveRecognition();
        tts.stop();
        currentIndex -= 1;
        dictationDraft = '';
        speakingFeedback = null;
        showDisclosure = false;
        render();
      }
    });

    container.querySelector('[data-action="next"]')?.addEventListener('click', () => {
      if (currentIndex < lesson.phrases.length - 1) {
        abortActiveRecognition();
        tts.stop();
        currentIndex += 1;
        dictationDraft = '';
        speakingFeedback = null;
        showDisclosure = false;
        render();
      }
    });

    container.querySelector('[data-action="start-quiz"]')?.addEventListener('click', () => {
      abortActiveRecognition();
      tts.stop();
      onStartQuiz();
    });
  }

  const unsubscribeVoices = tts.subscribeVoices(() => {
    if (!isListening && !container.querySelector('#spoken-answer:focus')) {
      render();
    }
  });

  render();

  return () => {
    unsubscribeVoices();
    abortActiveRecognition();
    tts.stop();
  };
}
