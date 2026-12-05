import { icon } from '../icons.js';
import { renderInstallGuideHtml } from '../installGuide.js';

export function renderSettingsScreen(container, { store, applyFontScale, onResetDone }) {
  let confirmingReset = false;

  function render() {
    const { settings } = store.getState();

    container.innerHTML = `
      <section class="screen">
        <h1 class="page-title">સેટિંગ્સ</h1>

        <div class="card stack-sm">
          <h3>અક્ષરનું કદ</h3>
          <div class="seg" role="group" aria-label="અક્ષરનું કદ">
            <button type="button" class="seg-btn" data-scale="1" aria-pressed="${settings.fontScale === 1 ? 'true' : 'false'}">અ (સામાન્ય)</button>
            <button type="button" class="seg-btn" data-scale="1.25" aria-pressed="${settings.fontScale === 1.25 ? 'true' : 'false'}">અ+ (મોટા)</button>
            <button type="button" class="seg-btn" data-scale="1.5" aria-pressed="${settings.fontScale === 1.5 ? 'true' : 'false'}">અ++ (ખૂબ મોટા)</button>
          </div>
        </div>

        <div class="card stack-sm">
          <h3>ગુજરાતીમાં અંગ્રેજી ઉચ્ચાર</h3>
          <p class="small muted">ચાલુ રાખશો તો દરેક અંગ્રેજી વાક્યની નીચે તેનો ઉચ્ચાર ગુજરાતી અક્ષરમાં દેખાશે.</p>
          <div class="seg" role="group" aria-label="ગુજરાતીમાં અંગ્રેજી ઉચ્ચાર">
            <button type="button" class="seg-btn" data-translit="true" aria-pressed="${settings.translit ? 'true' : 'false'}">ચાલુ</button>
            <button type="button" class="seg-btn" data-translit="false" aria-pressed="${!settings.translit ? 'true' : 'false'}">બંધ</button>
          </div>
        </div>

        <div class="card stack-sm">
          <h3>બોલવાની ગતિ</h3>
          <div class="seg" role="group" aria-label="બોલવાની ગતિ">
            <button type="button" class="seg-btn" data-rate="0.7" aria-pressed="${settings.ttsRate === 0.7 ? 'true' : 'false'}">ધીમી</button>
            <button type="button" class="seg-btn" data-rate="0.9" aria-pressed="${settings.ttsRate === 0.9 ? 'true' : 'false'}">સામાન્ય</button>
          </div>
        </div>

        ${renderInstallGuideHtml()}

        <div class="card stack-sm">
          <h3>પ્રગતિ ભૂંસો</h3>
          ${
            !confirmingReset
              ? `<button type="button" class="btn btn-ghost" data-action="ask-reset">
                  ${icon('trash', { size: 22 })}
                  <span>બધી પ્રગતિ ફરીથી શરૂ કરો</span>
                </button>`
              : `<div class="feedback feedback-gentle">
                  <p><strong>શું તમે ખરેખર બધા પાઠ, તારા અને સાચવેલા શબ્દો ભૂંસી નાખવા માંગો છો?</strong></p>
                  <div class="stack-sm">
                    <button type="button" class="btn btn-primary" data-action="confirm-reset">
                      ${icon('check', { size: 22 })}
                      <span>હા, બધું ભૂંસી નાખો</span>
                    </button>
                    <button type="button" class="btn btn-ghost" data-action="cancel-reset">
                      <span>રદ કરો</span>
                    </button>
                  </div>
                </div>`
          }
        </div>
      </section>
    `;

    container.querySelectorAll('[data-scale]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scale = Number(btn.getAttribute('data-scale'));
        const updated = store.updateSettings({ fontScale: scale });
        applyFontScale(updated.settings.fontScale);
        render();
      });
    });

    container.querySelectorAll('[data-translit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const value = btn.getAttribute('data-translit') === 'true';
        store.updateSettings({ translit: value });
        render();
      });
    });

    container.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rate = Number(btn.getAttribute('data-rate'));
        store.updateSettings({ ttsRate: rate });
        render();
      });
    });

    container.querySelector('[data-action="ask-reset"]')?.addEventListener('click', () => {
      confirmingReset = true;
      render();
    });

    container.querySelector('[data-action="cancel-reset"]')?.addEventListener('click', () => {
      confirmingReset = false;
      render();
    });

    container.querySelector('[data-action="confirm-reset"]')?.addEventListener('click', () => {
      const fresh = store.resetProgress();
      applyFontScale(fresh.settings.fontScale);
      confirmingReset = false;
      onResetDone();
    });
  }

  render();
}
