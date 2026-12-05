// This module is loaded only for Home Screen speech practice.
import { env, pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let transcriber;

self.onmessage = async ({ data: samples }) => {
  try {
    if (!transcriber) {
      self.postMessage({ loading: true });
      transcriber = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
        device: 'wasm',
        dtype: 'q8',
        revision: '79fb389fc764e7c395bd330e9531d9d32ada7049',
      });
    }
    self.postMessage({ loading: false });
    const result = await transcriber(samples);
    self.postMessage({ text: result.text.trim() });
  } catch {
    self.postMessage({ failed: true });
  }
};
