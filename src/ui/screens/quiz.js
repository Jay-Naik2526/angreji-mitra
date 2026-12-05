import { calculateStars, generateQuizQuestions } from '../../quiz/engine.js';
import { escapeHtml, renderStarsHtml } from '../escape.js';
import { icon } from '../icons.js';
import { renderStepper } from '../stepper.js';

const WARMUP_COUNT = 5;

function pickSome(items, count) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/**
 * Quiz for a lesson. In `warmup` mode it asks a few questions about an earlier
 * lesson, records nothing but missed words, and then continues into the lesson.
 */
export function renderQuizScreen(
  container,
  { lesson, lessons, store, tts, mode = 'final', hasWarmup = true, onExit, onContinue, onOpenNextLesson, onDoneHome }
) {
  const isWarmup = mode === 'warmup';
  const audioAvailable = tts.hasEnglishVoice();

  function buildQueue() {
    const source = isWarmup ? { ...lesson, phrases: pickSome(lesson.phrases, WARMUP_COUNT) } : lesson;
    return generateQuizQuestions(source, lessons, { audioAvailable });
  }

  let queue = buildQueue();
  const initialTotal = queue.length;
  let currentIndex = 0;
  let firstTryCorrect = 0;
  let selectedChoiceIndex = null;
  let isFinished = false;
  let earnedStars = 1;

  function promptTitle(type) {
    if (type === 'listen-en-pick-gu') return 'અંગ્રેજી સાંભળો અને ગુજરાતી અર્થ પસંદ કરો';
    if (type === 'see-gu-pick-en') return 'ગુજરાતી વાંચો અને સાચું અંગ્રેજી પસંદ કરો';
    if (type === 'listen-en-pick-en') return 'અંગ્રેજી સાંભળો અને લખેલું વાક્ય પસંદ કરો';
    return 'અંગ્રેજી વાંચો અને ગુજરાતી અર્થ પસંદ કરો';
  }

  function renderChoiceContent(choice, type, translitOn) {
    if (type === 'listen-en-pick-gu' || type === 'see-en-pick-gu') {
      return `<span>${escapeHtml(choice.gu)}</span>`;
    }
    return `
      <span lang="en">${escapeHtml(choice.en)}</span>
      ${translitOn ? `<span class="choice-sub">${escapeHtml(choice.guTranslit)}</span>` : ''}
    `;
  }

  function renderResult() {
    if (isWarmup) {
      container.innerHTML = `
        <section class="screen">
          ${renderStepper({ active: 'warmup', warmup: true })}
          <div class="card result">
            <div class="stack-sm">
              <h2>સરસ, હવે નવું શીખીએ</h2>
              <p class="muted">ગઈકાલના ${initialTotal} માંથી ${firstTryCorrect} પહેલી વારમાં સાચા પડ્યા. ભૂલ થઈ હોય તે શબ્દો "મારા શબ્દો" માં સચવાયા છે.</p>
            </div>
            <button type="button" class="btn btn-primary btn-block" data-action="continue">
              <span>આજનો પાઠ શરૂ કરો</span>${icon('arrow-right', { size: 22 })}
            </button>
          </div>
        </section>`;
      container.querySelector('[data-action="continue"]')?.addEventListener('click', onContinue);
      return;
    }

    const lessonIndex = lessons.findIndex((item) => item.id === lesson.id);
    const nextLesson = lessonIndex >= 0 && lessonIndex + 1 < lessons.length ? lessons[lessonIndex + 1] : null;

    container.innerHTML = `
      <section class="screen">
        <div class="card result">
          <div class="stack-sm">
            <h2>આજનો પાઠ પૂરો થયો, શાબાશ</h2>
            <div class="result-stars">${renderStarsHtml(earnedStars)}</div>
            <p class="muted">${escapeHtml(lesson.title.gu)}: પહેલી વારમાં ${initialTotal} માંથી ${firstTryCorrect} સાચા પડ્યા. કાલે ફરી મળીએ.</p>
          </div>
          <div class="stack-sm">
            ${
              nextLesson
                ? `<button type="button" class="btn btn-primary btn-block" data-action="next-lesson" data-lesson-id="${escapeHtml(nextLesson.id)}">
                    <span>આગળનો પાઠ: ${escapeHtml(nextLesson.title.gu)}</span>${icon('arrow-right', { size: 22 })}
                  </button>`
                : ''
            }
            <button type="button" class="btn btn-secondary btn-block" data-action="retry-quiz">${icon('repeat', { size: 22 })}<span>ફરી ચકાસણી કરો</span></button>
            <button type="button" class="btn btn-ghost btn-block" data-action="go-home">${icon('home', { size: 22 })}<span>ઘરે જાઓ</span></button>
          </div>
        </div>
      </section>`;

    container.querySelector('[data-action="next-lesson"]')?.addEventListener('click', (e) => {
      const id = e.currentTarget.getAttribute('data-lesson-id');
      if (id) onOpenNextLesson(id);
    });
    container.querySelector('[data-action="retry-quiz"]')?.addEventListener('click', () => {
      queue = buildQueue();
      currentIndex = 0;
      firstTryCorrect = 0;
      selectedChoiceIndex = null;
      isFinished = false;
      render();
    });
    container.querySelector('[data-action="go-home"]')?.addEventListener('click', onDoneHome);
  }

  function render() {
    if (isFinished) {
      renderResult();
      return;
    }

    const q = queue[currentIndex];
    const state = store.getState();
    const answered = selectedChoiceIndex !== null;
    const chosen = answered ? q.choices[selectedChoiceIndex] : null;
    const isCorrectAnswer = Boolean(chosen && chosen.isCorrect);
    const correctChoice = q.choices.find((c) => c.isCorrect);
    const pct = Math.round((currentIndex / queue.length) * 100);

    container.innerHTML = `
      <section class="screen">
        <div class="topbar">
          <button type="button" class="btn btn-ghost" data-action="exit-quiz">${icon('arrow-left', { size: 22 })}<span>પાછા</span></button>
          <span class="counter" aria-label="પ્રશ્ન ${currentIndex + 1} / ${queue.length}">${currentIndex + 1} / ${queue.length}</span>
        </div>

        ${renderStepper({ active: isWarmup ? 'warmup' : 'quiz', warmup: isWarmup || hasWarmup })}
        <div class="track" aria-hidden="true"><div class="track-fill" style="width:${pct}%"></div></div>

        <article class="card question">
          <p class="question-prompt">${isWarmup ? 'ગઈકાલનું યાદ કરીએ. ' : ''}${promptTitle(q.type)}</p>

          ${
            q.type === 'listen-en-pick-gu' || q.type === 'listen-en-pick-en'
              ? `<div class="listen-row">
                  <button type="button" class="btn btn-primary" data-action="play-audio">${icon('volume', { size: 24 })}<span>સાંભળો</span></button>
                  <button type="button" class="btn btn-secondary" data-action="play-slow"><span>ધીમે</span></button>
                </div>`
              : q.type === 'see-gu-pick-en'
              ? `<div class="phrase-gu" style="margin:0">${escapeHtml(q.phrase.gu)}</div>`
              : `<div class="phrase-en" lang="en">${escapeHtml(q.phrase.en)}</div>`
          }

          <div class="choice-list">
            ${q.choices
              .map((choice, idx) => {
                let cls = 'choice-btn';
                if (answered) {
                  if (choice.isCorrect) cls += ' is-correct';
                  else if (idx === selectedChoiceIndex) cls += ' is-chosen-gentle';
                }
                return `<button type="button" class="${cls}" data-choice-index="${idx}" ${answered ? 'disabled' : ''}>${renderChoiceContent(choice, q.type, state.settings.translit)}</button>`;
              })
              .join('')}
          </div>

          ${
            answered
              ? `<div class="feedback ${isCorrectAnswer ? 'feedback-ok' : 'feedback-gentle'}" role="status">
                  ${
                    isCorrectAnswer
                      ? `<div class="strong">સાચું, શાબાશ</div>`
                      : `<div class="strong">કંઈ વાંધો નહીં. સાચો જવાબ:</div>
                         <div lang="en" class="strong">${escapeHtml(correctChoice.en)}</div>
                         <div>${escapeHtml(correctChoice.gu)}</div>`
                  }
                </div>
                <button type="button" class="btn btn-primary btn-block" data-action="next-question">
                  <span>${currentIndex + 1 < queue.length ? 'આગળનો પ્રશ્ન' : 'પરિણામ જુઓ'}</span>${icon('arrow-right', { size: 22 })}
                </button>`
              : ''
          }
        </article>
      </section>`;

    bindEvents(q);
  }

  function bindEvents(q) {
    container.querySelector('[data-action="exit-quiz"]')?.addEventListener('click', () => {
      tts.stop();
      onExit();
    });

    container.querySelector('[data-action="play-audio"]')?.addEventListener('click', () => {
      tts.speakEnglish(q.phrase.en, store.getState().settings.ttsRate);
    });

    container.querySelector('[data-action="play-slow"]')?.addEventListener('click', () => {
      tts.speakEnglish(q.phrase.en, 0.7);
    });

    container.querySelectorAll('[data-choice-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (selectedChoiceIndex !== null) return;
        const idx = Number(btn.getAttribute('data-choice-index'));
        selectedChoiceIndex = idx;
        const choice = q.choices[idx];
        if (choice && choice.isCorrect) {
          if (!q.isRetry) firstTryCorrect += 1;
        } else {
          store.recordWrongPhrase(q.phrase.id);
          if (!q.isRetry && !isWarmup) queue.push({ ...q, isRetry: true });
        }
        render();
      });
    });

    container.querySelector('[data-action="next-question"]')?.addEventListener('click', () => {
      tts.stop();
      if (currentIndex + 1 < queue.length) {
        currentIndex += 1;
        selectedChoiceIndex = null;
      } else {
        if (!isWarmup) {
          earnedStars = calculateStars(firstTryCorrect, initialTotal);
          store.recordLessonResult(lesson.id, earnedStars);
        }
        isFinished = true;
      }
      render();
    });
  }

  render();

  return () => {
    tts.stop();
  };
}
