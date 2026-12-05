import { getDueCards } from '../../data/leitner.js';
import { getEffectiveStreak } from '../../data/streak.js';
import { escapeHtml } from '../escape.js';
import { icon } from '../icons.js';

export const SESSION_MINUTES = 20;

export function isLessonDone(state, lesson) {
  return Boolean(state.lessons[lesson.id] && (state.lessons[lesson.id].stars || 0) > 0);
}

export function getNextLesson(lessons, state) {
  return lessons.find((lesson) => !isLessonDone(state, lesson)) || null;
}

function streakNote(info) {
  if (info.status === 'done_today') return 'આજનો અભ્યાસ પૂરો થયો. સરસ!';
  if (info.status === 'active') return 'આજે થોડો મહાવરો કરીએ.';
  if (info.status === 'paused') return 'તમારા સળંગ દિવસો સચવાયેલા છે.';
  return 'આજથી શરૂ કરીએ, રોજ થોડું થોડું.';
}

export function renderHomeScreen(container, { lessons, state, onStartLesson, onOpenLessonsTab, onOpenReview }) {
  const streak = getEffectiveStreak(state.streak);
  const doneCount = lessons.filter((l) => isLessonDone(state, l)).length;
  const next = getNextLesson(lessons, state);
  const due = getDueCards(state.saved);
  const weekLessons = next ? lessons.filter((l) => l.week === next.week) : [];
  const pct = Math.round((doneCount / lessons.length) * 100);

  const todayCard = next
    ? `
      <section class="today" aria-labelledby="today-title">
        <div>
          <p class="today-meta">દિવસ ${next.order} · અઠવાડિયું ${next.week}${next.kind === 'review' ? ' · પુનરાવર્તન' : ''}</p>
          <h1 class="today-title" id="today-title">${escapeHtml(next.title.gu)}</h1>
          <p class="today-sub" lang="en">${escapeHtml(next.title.en)}</p>
        </div>
        <div class="today-facts">
          <span>${icon('clock', { size: 20 })} લગભગ ${SESSION_MINUTES} મિનિટ</span>
          <span>${icon('book', { size: 20 })} ${next.phrases.length} વાક્યો</span>
        </div>
        <button type="button" class="btn btn-light btn-block" data-action="start-today" data-lesson-id="${escapeHtml(next.id)}">
          <span>આજનો પાઠ શરૂ કરો</span>
          ${icon('arrow-right', { size: 22 })}
        </button>
      </section>`
    : `
      <section class="today">
        <h1 class="today-title">બધા પાઠ પૂરા થયા</h1>
        <p class="today-sub">તમે ${lessons.length} દિવસનો કોર્સ પૂરો કર્યો. કોઈ પણ પાઠ ફરી કરી શકો છો.</p>
        <button type="button" class="btn btn-light btn-block" data-action="view-all">
          <span>બધા પાઠ જુઓ</span>
          ${icon('arrow-right', { size: 22 })}
        </button>
      </section>`;

  container.innerHTML = `
    <section class="screen">
      <div class="home-head">
        <span class="brand">અંગ્રેજી મિત્ર</span>
        <span class="streak">${icon('flame', { size: 20 })} ${streak.count} દિવસ સળંગ</span>
      </div>

      ${todayCard}

      <p class="muted">${streakNote(streak)}</p>

      ${
        due.length > 0
          ? `<button type="button" class="btn btn-secondary btn-block" data-action="open-review">
              ${icon('repeat', { size: 22 })}
              <span>સાચવેલા શબ્દોનું પુનરાવર્તન (${due.length})</span>
            </button>`
          : ''
      }

      ${
        next
          ? `<div class="week-block">
              <div class="week-line">
                <h2>અઠવાડિયું ${next.week}</h2>
                <span class="muted small">${escapeHtml(next.weekTitle.gu)}</span>
              </div>
              <div class="dots" role="img" aria-label="આ અઠવાડિયાના ${weekLessons.length} દિવસ">
                ${weekLessons
                  .map((l) => {
                    const cls = isLessonDone(state, l) ? 'is-done' : l.id === next.id ? 'is-now' : '';
                    return `<span class="dot ${cls}"></span>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div class="overall">
        <div class="row-between">
          <span class="muted">કુલ પ્રગતિ</span>
          <span class="strong" style="font-variant-numeric:tabular-nums">${doneCount} / ${lessons.length} દિવસ</span>
        </div>
        <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="${lessons.length}" aria-valuenow="${doneCount}">
          <div class="track-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <button type="button" class="btn btn-ghost btn-block" data-action="view-all">
        ${icon('book', { size: 22 })}
        <span>બધા પાઠ જુઓ</span>
      </button>
    </section>
  `;

  container.querySelector('[data-action="start-today"]')?.addEventListener('click', (e) => {
    const id = e.currentTarget.getAttribute('data-lesson-id');
    if (id) onStartLesson(id);
  });
  container.querySelector('[data-action="open-review"]')?.addEventListener('click', onOpenReview);
  container.querySelectorAll('[data-action="view-all"]').forEach((b) => b.addEventListener('click', onOpenLessonsTab));
}
