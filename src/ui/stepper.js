// The three parts of one daily session: remember, learn, check.
export function renderStepper({ active, warmup = true }) {
  const steps = [
    ...(warmup ? [{ id: 'warmup', label: 'યાદ કરો' }] : []),
    { id: 'learn', label: 'નવું શીખો' },
    { id: 'quiz', label: 'ચકાસણી' },
  ];
  const activeIndex = steps.findIndex((s) => s.id === active);
  return `
    <ol class="stepper" style="list-style:none;margin:0;padding:0;grid-template-columns:repeat(${steps.length},1fr)" aria-label="આજના પાઠના ભાગ">
      ${steps
        .map((s, i) => {
          const state = i < activeIndex ? 'done' : i === activeIndex ? 'now' : 'todo';
          return `<li class="step" data-state="${state}" ${state === 'now' ? 'aria-current="step"' : ''}>${s.label}</li>`;
        })
        .join('')}
    </ol>
  `;
}
