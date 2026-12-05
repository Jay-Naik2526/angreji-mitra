import { icon } from './icons.js';

/**
 * Gujarati instructions for adding the app to the phone's home screen.
 */
export function renderInstallGuideHtml() {
  return `
    <details class="card install">
      <summary class="install-summary">
        <span class="row-icon">${icon('download', { size: 22 })}</span>
        <span>ફોનમાં એપ તરીકે કેવી રીતે ઉમેરવું</span>
      </summary>
      <div class="stack-sm install-body">
        <p class="muted">એકવાર ઉમેર્યા પછી ઇન્ટરનેટ વગર પણ આ એપ ચાલશે.</p>
        <div>
          <p class="strong">iPhone (Safari)</p>
          <ol class="steps">
            <li>નીચે દેખાતું <strong>Share</strong> બટન દબાવો.</li>
            <li>નીચે સરકાવીને <strong>Add to Home Screen</strong> પસંદ કરો.</li>
            <li>ઉપર જમણે <strong>Add</strong> દબાવો.</li>
          </ol>
        </div>
        <div>
          <p class="strong">Android (Chrome)</p>
          <ol class="steps">
            <li>ઉપર જમણે ત્રણ ટપકાંનું મેનુ દબાવો.</li>
            <li><strong>Add to Home screen</strong> પસંદ કરો.</li>
          </ol>
        </div>
      </div>
    </details>
  `;
}
