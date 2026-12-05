import { escapeHtml, renderStarsHtml } from '../escape.js';
import { icon } from '../icons.js';
import { getNextLesson, isLessonDone } from './home.js';

export function renderLessonsScreen(container, { lessons, state, onOpenLesson }) {
  const next = getNextLesson(lessons, state);
  const weeks = [];
  for (const lesson of lessons) {
    let week = weeks.find((w) => w.number === lesson.week);
    if (!week) {
      week = { number: lesson.week, title: lesson.weekTitle, lessons: [] };
      weeks.push(week);
    }
    week.lessons.push(lesson);
  }
  const doneTotal = lessons.filter((l) => isLessonDone(state, l)).length;

  container.innerHTML = `
    <section class="screen">
      <div class="stack-sm">
        <h1 class="page-title">બધા પાઠ</h1>
        <p class="muted">${doneTotal} / ${lessons.length} દિવસ પૂરા. રોજ એક પાઠ, અઠવાડિયામાં છ દિવસ.</p>
      </div>
      <div class="stack-sm">
        ${weeks
          .map((week) => {
            const done = week.lessons.filter((l) => isLessonDone(state, l)).length;
            const isOpen = next ? next.week === week.number : false;
            return `
              <details class="week" ${isOpen ? 'open' : ''}>
                <summary>
                  <span>
                    <span class="week-name">અઠવાડિયું ${week.number}: ${escapeHtml(week.title.gu)}</span><br />
                    <span class="week-count">${done} / ${week.lessons.length} દિવસ પૂરા</span>
                  </span>
                  <span class="week-chev">${icon('chevron', { size: 24 })}</span>
                </summary>
                <div class="days">
                  ${week.lessons
                    .map((lesson) => {
                      const done = isLessonDone(state, lesson);
                      const stars = state.lessons[lesson.id]?.stars || 0;
                      const isNext = next && next.id === lesson.id;
                      return `
                        <button type="button" class="day-row ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}" data-lesson-id="${escapeHtml(lesson.id)}">
                          <span class="day-num">${done ? icon('check', { size: 22 }) : lesson.order}</span>
                          <span class="day-text">
                            <span class="day-title">${escapeHtml(lesson.title.gu)}</span>
                            <span class="day-sub" lang="en">${escapeHtml(lesson.title.en)}${lesson.kind === 'review' ? '' : ''}</span>
                          </span>
                          ${
                            done
                              ? renderStarsHtml(stars)
                              : isNext
                              ? '<span class="tag-next">આજનો</span>'
                              : ''
                          }
                        </button>`;
                    })
                    .join('')}
                </div>
              </details>`;
          })
          .join('')}
      </div>
    </section>
  `;

  container.querySelectorAll('.day-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-lesson-id');
      if (id) onOpenLesson(id);
    });
  });
}
