import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSecureMicContext, isSpeechRecognitionSupported, startRecognition } from '../src/speech/stt.js';

function createMockRecognitionEnv({ isSecureContext = true } = {}) {
  const instances = [];

  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.interimResults = false;
      this.continuous = false;
      this.maxAlternatives = 1;
      this.started = false;
      this.stopped = false;
      this.aborted = false;
      instances.push(this);
    }

    start() {
      this.started = true;
    }

    stop() {
      this.stopped = true;
    }

    abort() {
      this.aborted = true;
    }

    emitResult(results) {
      this.onresult?.({ results });
    }

    emitError(error) {
      this.onerror?.({ error });
    }

    emitEnd() {
      this.onend?.();
    }
  }

  vi.stubGlobal('window', {
    SpeechRecognition: MockSpeechRecognition,
    isSecureContext,
  });

  return instances;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('speech recognition wrapper (stt)', () => {
  it('delivers final alternatives when recognition produces a final result', () => {
    const instances = createMockRecognitionEnv();
    expect(isSpeechRecognitionSupported()).toBe(true);
    expect(isSecureMicContext()).toBe(true);

    const onResult = vi.fn();
    const onInterim = vi.fn();
    startRecognition({
      startDelayMs: 0, onInterim, onResult });

    const rec = instances[0];
    expect(rec.lang).toBe('en-IN');
    expect(rec.interimResults).toBe(true);
    expect(rec.maxAlternatives).toBe(3);

    const finalItem = Object.assign(
      [{ transcript: 'how are you' }, { transcript: 'how r u' }],
      { isFinal: true }
    );
    rec.emitResult([finalItem]);

    expect(onInterim).toHaveBeenCalledWith('how are you');
    expect(onResult).toHaveBeenCalledWith(['how are you', 'how r u']);
  });

  it('calls recognition.stop() (not abort) on finish() and uses interim transcript if onend fires without isFinal', () => {
    const instances = createMockRecognitionEnv();
    const onResult = vi.fn();
    const onEnd = vi.fn();

    const session = startRecognition({
      startDelayMs: 0, onResult, onEnd });
    const rec = instances[0];

    const interimItem = Object.assign([{ transcript: 'good morning' }], { isFinal: false });
    rec.emitResult([interimItem]);

    session.finish();
    expect(rec.stopped).toBe(true);
    expect(rec.aborted).toBe(false);

    rec.emitEnd();
    expect(onResult).toHaveBeenCalledWith(['good morning']);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('suppresses callbacks after abort()', () => {
    const instances = createMockRecognitionEnv();
    const onResult = vi.fn();
    const onError = vi.fn();
    const onEnd = vi.fn();

    const session = startRecognition({
      startDelayMs: 0, onResult, onError, onEnd });
    const rec = instances[0];

    session.abort();
    expect(rec.aborted).toBe(true);

    rec.emitError('aborted');
    rec.emitEnd();
    expect(onError).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(onResult).not.toHaveBeenCalled();
  });

  it('falls back to en-US automatically if en-IN gives language-not-supported', () => {
    const instances = createMockRecognitionEnv();
    const onError = vi.fn();
    const onResult = vi.fn();

    startRecognition({
      startDelayMs: 0, lang: 'en-IN', onError, onResult });
    expect(instances.length).toBe(1);
    expect(instances[0].lang).toBe('en-IN');

    instances[0].emitError('language-not-supported');
    expect(onError).not.toHaveBeenCalled();
    expect(instances.length).toBe(2);
    expect(instances[1].lang).toBe('en-US');

    const finalItem = Object.assign([{ transcript: 'hello' }], { isFinal: true });
    instances[1].emitResult([finalItem]);
    expect(onResult).toHaveBeenCalledWith(['hello']);
  });

  it('reports gotResult: false when ending silently with no transcript', () => {
    const instances = createMockRecognitionEnv();
    const onEnd = vi.fn();

    startRecognition({
      startDelayMs: 0, onEnd });
    instances[0].emitEnd();
    expect(onEnd).toHaveBeenCalledWith({ gotResult: false });
  });

  it('reports insecure-context when window.isSecureContext is false', () => {
    createMockRecognitionEnv({ isSecureContext: false });
    const onError = vi.fn();

    startRecognition({
      startDelayMs: 0, onError });
    expect(onError).toHaveBeenCalledWith('insecure-context');
  });
});
