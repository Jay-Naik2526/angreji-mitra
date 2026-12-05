import '@fontsource/noto-sans-gujarati/400.css';
import '@fontsource/noto-sans-gujarati/500.css';
import '@fontsource/noto-sans-gujarati/600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/screens.css';

import { getLessonById, getLessons } from './data/content.js';
import { createProgressStore } from './data/progress.js';
import { createTtsController } from './speech/tts.js';
import { icon } from './ui/icons.js';
import { isLessonDone, renderHomeScreen } from './ui/screens/home.js';
import { renderLessonPlayer } from './ui/screens/lesson.js';
import { renderLessonsScreen } from './ui/screens/lessons.js';
import { renderQuizScreen } from './ui/screens/quiz.js';
import { renderSettingsScreen } from './ui/screens/settings.js';
import { renderWelcomeScreen } from './ui/screens/welcome.js';
import { renderWordsScreen } from './ui/screens/words.js';

const lessons = getLessons();
const store = createProgressStore();
const tts = createTtsController();

function applyFontScale(scale) {
  document.documentElement.setAttribute('data-font-scale', String(scale));
  document.documentElement.style.setProperty('--font-scale', String(scale));
}

applyFontScale(store.getState().settings.fontScale);

const app = document.getElementById('app');

let currentRoute = store.getState().meta.onboardingDone
  ? { name: 'home' }
  : { name: 'welcome' };
let cleanupScreen = null;

function setRoute(nextRoute) {
  if (typeof cleanupScreen === 'function') {
    cleanupScreen();
    cleanupScreen = null;
  }
  tts.stop();
  currentRoute = nextRoute;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderBottomNav(activeTab) {
  const tabs = [
    { id: 'home', icon: 'home', label: 'ઘર' },
    { id: 'lessons', icon: 'book', label: 'પાઠ' },
    { id: 'words', icon: 'star', label: 'મારા શબ્દો' },
    { id: 'settings', icon: 'sliders', label: 'સેટિંગ્સ' },
  ];

  return `
    <nav class="nav" aria-label="મુખ્ય નેવિગેશન">
      <div class="nav-inner">
        ${tabs
          .map(
            (tab) => `
              <button type="button" class="nav-item" data-nav="${tab.id}" ${activeTab === tab.id ? 'aria-current="page"' : ''}>
                ${icon(tab.icon, { size: 26 })}
                <span>${tab.label}</span>
              </button>
            `
          )
          .join('')}
      </div>
    </nav>
  `;
}

/**
 * A new lesson starts with a short warm-up on the previous day's words.
 * Lessons that are already done, and the very first day, go straight in.
 */
function startLesson(lessonId) {
  const lesson = getLessonById(lessonId) || lessons[0];
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const previous = index > 0 ? lessons[index - 1] : null;
  const done = isLessonDone(store.getState(), lesson);
  if (previous && !done) {
    setRoute({ name: 'warmup', lessonId: lesson.id, previousId: previous.id });
  } else {
    setRoute({ name: 'lesson', lessonId: lesson.id, hasWarmup: false });
  }
}

function renderApp() {
  if (!app) return;
  const state = store.getState();
  const showNav = !['welcome', 'lesson', 'quiz', 'warmup'].includes(currentRoute.name);
  const activeTab = currentRoute.name;

  app.innerHTML = `
    <div class="app-shell">
      <main id="main-content" class="enter"></main>
      ${showNav ? renderBottomNav(activeTab) : ''}
    </div>
  `;

  const main = document.getElementById('main-content');
  if (!main) return;

  if (currentRoute.name === 'welcome') {
    renderWelcomeScreen(main, {
      store,
      onDone: () => setRoute({ name: 'home' }),
    });
  } else if (currentRoute.name === 'home') {
    renderHomeScreen(main, {
      lessons,
      state,
      onStartLesson: startLesson,
      onOpenLessonsTab: () => setRoute({ name: 'lessons' }),
      onOpenReview: () => setRoute({ name: 'words', startInReview: true }),
    });
  } else if (currentRoute.name === 'lessons') {
    renderLessonsScreen(main, {
      lessons,
      state,
      onOpenLesson: startLesson,
    });
  } else if (currentRoute.name === 'warmup') {
    const lesson = getLessonById(currentRoute.lessonId) || lessons[0];
    const previous = getLessonById(currentRoute.previousId) || lesson;
    const toLesson = () => setRoute({ name: 'lesson', lessonId: lesson.id, hasWarmup: true });
    cleanupScreen = renderQuizScreen(main, {
      lesson: previous,
      lessons,
      store,
      tts,
      mode: 'warmup',
      onExit: () => setRoute({ name: 'home' }),
      onContinue: toLesson,
    });
  } else if (currentRoute.name === 'lesson') {
    const lesson = getLessonById(currentRoute.lessonId) || lessons[0];
    cleanupScreen = renderLessonPlayer(main, {
      lesson,
      hasWarmup: currentRoute.hasWarmup !== false,
      store,
      tts,
      onBack: () => setRoute({ name: 'lessons' }),
      onStartQuiz: () =>
        setRoute({ name: 'quiz', lessonId: lesson.id, hasWarmup: currentRoute.hasWarmup !== false }),
    });
  } else if (currentRoute.name === 'quiz') {
    const lesson = getLessonById(currentRoute.lessonId) || lessons[0];
    cleanupScreen = renderQuizScreen(main, {
      lesson,
      lessons,
      store,
      tts,
      hasWarmup: currentRoute.hasWarmup !== false,
      onExit: () => setRoute({ name: 'lesson', lessonId: lesson.id, hasWarmup: currentRoute.hasWarmup !== false }),
      onOpenNextLesson: startLesson,
      onDoneHome: () => setRoute({ name: 'home' }),
    });
  } else if (currentRoute.name === 'words') {
    cleanupScreen = renderWordsScreen(main, {
      store,
      tts,
      startInReview: Boolean(currentRoute.startInReview),
    });
  } else if (currentRoute.name === 'settings') {
    renderSettingsScreen(main, {
      store,
      applyFontScale,
      onResetDone: () => setRoute({ name: 'welcome' }),
    });
  }

  if (showNav) {
    app.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-nav');
        if (target) setRoute({ name: target });
      });
    });
  }
}

renderApp();
