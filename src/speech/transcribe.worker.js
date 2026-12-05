// On-device speech-to-text (Whisper tiny, English). The model files are served
// from this app's own /models folder, so no third-party server is involved.
import { env, pipeline } from '@huggingface/transformers';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = `${self.location.origin}/models/`;
env.backends.onnx.wasm.wasmPaths = `${self.location.origin}/ort/`;
env.backends.onnx.wasm.numThreads = 1;

let loadPromise;

// One shared load, so a warm-up and a real request never download the model twice.
function load() {
  if (!loadPromise) {
    self.postMessage({ loading: true });
    loadPromise = pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
      device: 'wasm',
      dtype: 'q8',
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
