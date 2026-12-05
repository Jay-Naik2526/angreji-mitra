import { getPhraseById } from '../../data/content.js';
import { DEFAULT_REVIEW_LIMIT, getDueCards } from '../../data/leitner.js';
import { escapeHtml } from '../escape.js';
import { icon } from '../icons.js';

export function renderWordsScreen(container, { store, tts, startInReview = false }) {
  let mode = startInReview ? 'review' : 'list';
  let reviewQueue = [];
  let reviewIndex = 0;
  let revealed = false;
  let reviewDone = false;

  function buildQueue(includeAllIfNoneDue = false) {
    const saved = store.getState().saved;
    const due = getDueCards(saved, undefined, DEFAULT_REVIEW_LIMIT);
    if (due.length > 0) return due;
    if (!includeAllIfNoneDue) return [];
    return Object.entries(saved)
      .slice(0, DEFAULT_REVIEW_LIMIT)
      .map(([phraseId, entry]) => ({ phraseId, ...entry }));
  }

  if (mode === 'review') {
    reviewQueue = buildQueue(true);
    if (reviewQueue.length === 0) {
      mode = 'list';
    }
  }

  function renderReview() {
    if (reviewDone || reviewIndex >= reviewQueue.length) {
      container.innerHTML = `
        <section class="screen"><div class="card stack">
                    <h2>બધા શબ્દોનું પુનરાવર્તન પૂર્ણ થયું</h2>
          <p>ખૂબ સરસ મહેનત! થોડા દિવસમાં આ શબ્દો ફરી યાદ અપાવવામાં આવશે.</p>
          <button type="button" class="btn btn-primary btn-block" data-action="back-to-words">
            ${icon('star', { size: 22 })}
            <span>મારા શબ્દો પર પાછા જાઓ</span>
          </button>
        </div></section>
      `;
      container.querySelector('[data-action="back-to-words"]')?.addEventListener('click', () => {
        mode = 'list';
        reviewDone = false;
        render();
      });
      return;
    }

    const item = reviewQueue[reviewIndex];
    const phrase = getPhraseById(item.phraseId);
    const state = store.getState();

    if (!phrase) {
      reviewIndex += 1;
      renderReview();
      return;
    }

    container.innerHTML = `
      <section class="screen">
        <div class="topbar">
          <button type="button" class="btn btn-ghost" data-action="exit-review">
            ${icon('arrow-left', { size: 22 })}
            <span>પાછા</span>
          </button>
          <span class="counter">કાર્ડ ${reviewIndex + 1} / ${reviewQueue.length}</span>
        </div>

        <article class="card stack">
          <div class="small muted">ગુજરાતી અર્થ વાંચીને અંગ્રેજી યાદ કરો:</div>
          <div class="phrase-gu">${escapeHtml(phrase.gu)}</div>

          ${
            !revealed
              ? `<button type="button" class="btn btn-primary btn-block" data-action="reveal-card">
                  ${icon('eye', { size: 22 })}
                  <span>જવાબ જુઓ</span>
                </button>`
              : `<div class="stack-sm">
                  <div class="phrase-en" lang="en">${escapeHtml(phrase.en)}</div>
                  ${
                    state.settings.translit
                      ? `<div class="translit"><strong>${escapeHtml(phrase.guTranslit)}</strong></div>`
                      : ''
                  }
                  ${
                    tts.hasEnglishVoice()
                      ? `<div>
                          <button type="button" class="btn btn-secondary" data-action="speak-card">
                            ${icon('volume', { size: 22 })}
                            <span>સાંભળો</span>
                          </button>
                        </div>`
                      : ''
                  }
                  <div class="pager">
                    <button type="button" class="btn btn-ghost" data-action="mark-again">
                      ${icon('repeat', { size: 22 })}
                      <span>ફરી શીખવું છે</span>
                    </button>
                    <button type="button" class="btn btn-primary" data-action="mark-known">
                      ${icon('check', { size: 22 })}
                      <span>મને યાદ રહ્યું</span>
                    </button>
                  </div>
                </div>`
          }
        </article>
      </section>
    `;

    container.querySelector('[data-action="exit-review"]')?.addEventListener('click', () => {
      tts.stop();
      mode = 'list';
      render();
    });

    container.querySelector('[data-action="reveal-card"]')?.addEventListener('click', () => {
      revealed = true;
      renderReview();
    });

    container.querySelector('[data-action="speak-card"]')?.addEventListener('click', () => {
      tts.speakEnglish(phrase.en, store.getState().settings.ttsRate);
    });

    container.querySelector('[data-action="mark-known"]')?.addEventListener('click', () => {
      tts.stop();
      store.reviewSavedPhrase(phrase.id, true);
      reviewIndex += 1;
      revealed = false;
      if (reviewIndex >= reviewQueue.length) reviewDone = true;
      renderReview();
    });

    container.querySelector('[data-action="mark-again"]')?.addEventListener('click', () => {
      tts.stop();
      store.reviewSavedPhrase(phrase.id, false);
      if (!item.requeued) {
        reviewQueue.push({ ...item, requeued: true });
      }
      reviewIndex += 1;
      revealed = false;
      if (reviewIndex >= reviewQueue.length) reviewDone = true;
      renderReview();
    });
  }

  function renderList() {
    const state = store.getState();
    const savedEntries = Object.entries(state.saved)
      .map(([phraseId, entry]) => ({ phraseId, entry, phrase: getPhraseById(phraseId) }))
      .filter((item) => Boolean(item.phrase));
    const dueCards = getDueCards(state.saved, undefined, DEFAULT_REVIEW_LIMIT);

    container.innerHTML = `
      <section class="screen">
        <div class="row-between">
          <h1 class="page-title">મારા શબ્દો</h1>
          <span class="counter">કુલ ${savedEntries.length}</span>
        </div>

        ${
          savedEntries.length === 0
            ? `<div class="card stack-sm">
                <p>હજી કોઈ શબ્દ સાચવેલો નથી.</p>
                <p class="small muted">પાઠમાં "શબ્દ સાચવો" દબાવશો અથવા ક્વિઝમાં કોઈ વાક્ય ખોટું પડશે તો તે અહીં આપમેળે ઉમેરાઈ જશે.</p>
              </div>`
            : `<div class="card stack-sm">
                ${
                  dueCards.length > 0
                    ? `<button type="button" class="btn btn-primary btn-block" data-action="start-due-review">
                        ${icon('repeat', { size: 22 })}
                        <span>અત્યારે પુનરાવર્તન કરો (${dueCards.length})</span>
                      </button>`
                    : `<p class="small"><strong>આજના બધા શબ્દો પૂર્ણ થયા! શાબાશ</strong></p>
                       <button type="button" class="btn btn-secondary btn-block" data-action="practice-all">
                         ${icon('repeat', { size: 22 })}
                         <span>બધા શબ્દોનો ફરી મહાવરો કરો</span>
                       </button>`
                }
              </div>
              <div class="stack-sm">
                ${savedEntries
                  .map(
                    ({ phraseId, entry, phrase }) => `
                      <article class="card word-item">
                        <div class="row-between">
                          <div class="phrase-en" lang="en">${escapeHtml(phrase.en)}</div>
                          
                        </div>
                        <div class="phrase-gu">${escapeHtml(phrase.gu)}</div>
                        ${
                          state.settings.translit
                            ? `<div class="small muted">${escapeHtml(phrase.guTranslit)}</div>`
                            : ''
                        }
                        <div class="row-wrap">
                          ${
                            tts.hasEnglishVoice()
                              ? `<button type="button" class="btn btn-secondary" data-speak-phrase="${escapeHtml(phrase.en)}">
                                  ${icon('volume', { size: 22 })}
                                  <span>સાંભળો</span>
                                </button>`
                              : ''
                          }
                          <button type="button" class="btn btn-ghost" data-remove-id="${escapeHtml(phraseId)}">
                            ${icon('trash', { size: 22 })}
                            <span>કાઢો</span>
                          </button>
                        </div>
                      </article>
                    `
                  )
                  .join('')}
              </div>`
        }
      </section>
    `;

    container.querySelector('[data-action="start-due-review"]')?.addEventListener('click', () => {
      reviewQueue = buildQueue(false);
      reviewIndex = 0;
      revealed = false;
      reviewDone = false;
      mode = 'review';
      render();
    });

    container.querySelector('[data-action="practice-all"]')?.addEventListener('click', () => {
      reviewQueue = buildQueue(true);
      reviewIndex = 0;
      revealed = false;
      reviewDone = false;
      mode = 'review';
      render();
    });

    container.querySelectorAll('[data-speak-phrase]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-speak-phrase');
        if (text) tts.speakEnglish(text, store.getState().settings.ttsRate);
      });
    });

    container.querySelectorAll('[data-remove-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-remove-id');
        if (id) {
          store.removeSavedPhrase(id);
          render();
        }
      });
    });
  }

  function render() {
    if (mode === 'review') {
      renderReview();
    } else {
      renderList();
    }
  }

  const unsubscribeVoices = tts.subscribeVoices(() => {
    render();
  });

  render();

  return () => {
    unsubscribeVoices();
    tts.stop();
  };
}
