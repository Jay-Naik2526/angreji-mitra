// On-device speech-to-text (Whisper tiny, English). The model files are served
// from this app's own /models folder, so no third-party server is involved.
import { env, pipeline } from '@huggingface/transformers';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = `${self.location.origin}/models/`;
env.backends.onnx.wasm.wasmPaths = `${self.location.origin}/ort/`;
env.backends.onnx.wasm.numThreads = 1;

// Sizes of the model files, so progress can be reported as one overall percentage.
const EXPECTED_BYTES = 43_000_000;
const loaded = {};
let lastPercent = -1;

function reportProgress(info) {
  if (!info || info.status !== 'progress' || !info.file) return;
  loaded[info.file] = info.loaded || 0;
  const total = Object.values(loaded).reduce((sum, n) => sum + n, 0);
  const percent = Math.min(99, Math.round((total / EXPECTED_BYTES) * 100));
  if (percent !== lastPercent) {
    lastPercent = percent;
    self.postMessage({ percent });
  }
}

let loadPromise;

// One shared load, so a warm-up and a real request never download the model twice.
function load() {
  if (!loadPromise) {
    self.postMessage({ loading: true });
    loadPromise = pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: reportProgress,
    }).catch((error) => {
      loadPromise = undefined;
      throw error;
    });
  }
  return loadPromise.then((model) => {
    self.postMessage({ loading: false });
    return model;
  });
}

self.onmessage = async ({ data }) => {
  try {
    if (data && data.type === 'warm') {
      await load();
      self.postMessage({ warmed: true });
      return;
    }
    const model = await load();
    const result = await model(data);
    self.postMessage({ text: result.text.trim() });
  } catch (error) {
    self.postMessage({ failed: true, reason: String((error && error.message) || error) });
  }
};
