import { icon } from '../icons.js';
import { renderInstallGuideHtml } from '../installGuide.js';

export function renderWelcomeScreen(container, { store, onDone }) {
  container.innerHTML = `
    <section class="screen">
      <div class="welcome-hero">
        <h1>અંગ્રેજી મિત્રમાં સ્વાગત છે</h1>
        <p>રોજ લગભગ 20 મિનિટ. 12 અઠવાડિયામાં રોજિંદું અંગ્રેજી બોલતાં શીખીએ, ધીમે ધીમે અને શાંતિથી.</p>
        <ul class="welcome-points">
          <li>${icon('volume', { size: 22 })}<span>દરેક વાક્ય સાંભળો અને મોટેથી બોલો</span></li>
          <li>${icon('check', { size: 22 })}<span>ભૂલ થાય તો કંઈ વાંધો નહીં, કોઈ ઉતાવળ નથી</span></li>
          <li>${icon('download', { size: 22 })}<span>એકવાર ખુલ્યા પછી ઇન્ટરનેટ વગર પણ ચાલે છે</span></li>
        </ul>
        <button type="button" class="btn btn-light btn-block" data-action="start-app">
          <span>શરૂ કરો</span>
          ${icon('arrow-right', { size: 22 })}
        </button>
      </div>
      ${renderInstallGuideHtml()}
    </section>
  `;

  container.querySelector('[data-action="start-app"]')?.addEventListener('click', () => {
    store.updateMeta({ onboardingDone: true });
    onDone();
  });
}
