let worker;

// What the on-device speech model is doing, so screens can show real progress.
const model = { state: 'idle', percent: 0 }; // idle | loading | ready | failed
const listeners = new Set();

export function getModelStatus() {
  return { ...model };
}

export function subscribeModelStatus(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function setModel(patch) {
  Object.assign(model, patch);
  listeners.forEach((callback) => callback({ ...model }));
}

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./transcribe.worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      if (data.percent !== undefined && model.state !== 'ready') setModel({ state: 'loading', percent: data.percent });
      else if (data.loading === true && model.state !== 'ready') setModel({ state: 'loading' });
      else if (data.loading === false || data.warmed) setModel({ state: 'ready', percent: 100 });
      else if (data.failed) {
        worker?.terminate();
        worker = undefined;
        setModel({ state: 'failed' });
      }
    });
    worker.addEventListener('error', () => {
      worker?.terminate();
      worker = undefined;
      setModel({ state: 'failed' });
    });
  }
  return worker;
}

export function supportsHomeScreenMic() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder &&
    window.AudioContext && window.OfflineAudioContext && window.Worker);
}

/**
 * Quietly download and load the speech model in the background so the first
 * phrase she speaks is not slow. Safe to call many times.
 */
export function warmUpHomeScreenMic() {
  if (!supportsHomeScreenMic() || navigator.onLine === false) return;
  if (model.state === 'ready' || model.state === 'loading') return;
  try {
    setModel({ state: 'loading', percent: 0 });
    getWorker().postMessage({ type: 'warm' });
  } catch {
    setModel({ state: 'failed' });
    // Warm-up is optional.
  }
}

export function startHomeScreenMic({ onAudioStart, onProcessing, onResult, onError, onEnd }) {
  let stream;
  let context;
  let recorder;
  let timer;
  let finished = false;
  let closed = false;
  let heardVoice = false;
  let processingWorker;
  const chunks = [];

  function releaseMic() {
    stream?.getTracks().forEach(track => track.stop());
    if (context && context.state !== 'closed') context.close().catch(() => {});
    context = null;
  }

  function abort() {
    closed = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (recorder?.state === 'recording') recorder.stop();
    releaseMic();
    processingWorker = undefined;
  }

  function fail(code) {
    if (closed) return;
    abort();
    onError(code);
  }

  async function transcribe() {
    clearTimeout(timer);
    finished = true;
    releaseMic();
    if (closed) return;
    if (!heardVoice || !chunks.length) {
      abort();
      onEnd({ gotResult: false });
      return;
    }
    onProcessing();
    timer = setTimeout(() => fail('model-unavailable'), 180000);
    try {
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const buffer = await decoder.decodeAudioData(await new Blob(chunks).arrayBuffer());
      if (closed) return;
      const samples = buffer.getChannelData(0).slice();
      worker = getWorker();
      processingWorker = worker;
      worker.onerror = () => fail('model-unavailable');
      worker.onmessage = ({ data }) => {
        if (closed) return;
        if (data.percent !== undefined || data.warmed) return;
        if (data.failed) return fail('model-unavailable');
        if ('loading' in data) return onProcessing(data.loading);
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        closed = true;
        worker.onmessage = null;
        worker.onerror = null;
        processingWorker = undefined;
        if (data.text) onResult([data.text]);
        else onEnd({ gotResult: false });
      };
      worker.postMessage(samples, [samples.buffer]);
    } catch {
      fail('model-unavailable');
    }
  }

  function finish() {
    if (closed || finished) return;
    finished = true;
    clearTimeout(timer);
    if (recorder?.state === 'recording') recorder.stop();
    else {
      abort();
      onEnd({ gotResult: false });
    }
  }

  async function start() {
    try {
      context = new AudioContext();
      const permission = navigator.mediaDevices.getUserMedia({ audio: true });
      const resumed = context.resume();
      timer = setTimeout(() => fail('audio-capture'), 30000);
      await Promise.all([resumed, permission.then(value => {
        stream = value;
        if (closed) releaseMic();
      })]);
      if (closed) return;
      clearTimeout(timer);
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onstop = transcribe;
      recorder.onerror = () => fail('audio-capture');
      recorder.start();
      onAudioStart();

      const samples = new Float32Array(analyser.fftSize);
      const started = performance.now();
      let lastVoice = started;
      function checkSilence() {
        analyser.getFloatTimeDomainData(samples);
        let energy = 0;
        for (const sample of samples) energy += sample * sample;
        const now = performance.now();
        if (Math.sqrt(energy / samples.length) > 0.008) {
          heardVoice = true;
          lastVoice = now;
        }
        if ((heardVoice && now - lastVoice >= 2000) || now - started >= 15000) finish();
        else timer = setTimeout(checkSilence, 100);
      }
      checkSilence();
    } catch (error) {
      fail(error.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
    }
  }

  function onVisibilityChange() {
    if (document.hidden && !closed) {
      abort();
      onEnd({ gotResult: false });
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  start();
  return { abort, finish };
}
