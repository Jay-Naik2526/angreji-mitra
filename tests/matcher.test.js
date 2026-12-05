import { describe, expect, it } from 'vitest';
import { levenshtein, matchSpeech, normalizePhrase } from '../src/speech/matcher.js';

describe('speech matcher', () => {
  it('normalizes punctuation, case, numbers, and common contractions', () => {
    expect(normalizePhrase("I'm fine, thank you!")).toBe('i am fine thank you');
    expect(normalizePhrase("I didn't understand.")).toBe('i did not understand');
    expect(normalizePhrase("It's ten o'clock.")).toBe('it is ten oclock');
    expect(normalizePhrase('I cannot hear you.')).toBe('i can not hear you');
    expect(normalizePhrase('It is 10:00')).toBe('it is ten oclock');
    expect(normalizePhrase('I will take 2')).toBe('i will take two');
  });

  it('matches STT digits and cannot against target phrases', () => {
    expect(matchSpeech("It is ten o'clock.", ['It is 10:00']).matched).toBe(true);
    expect(matchSpeech("It is ten o'clock.", ["It is 10 o'clock"]).matched).toBe(true);
    expect(matchSpeech('I will take two.', ['I will take 2']).matched).toBe(true);
    expect(matchSpeech('I cannot hear you clearly.', ["I can't hear you clearly"]).matched).toBe(true);
  });

  it('computes Levenshtein distance accurately', () => {
    expect(levenshtein('hello', 'hello')).toBe(0);
    expect(levenshtein('hello', 'helo')).toBe(1);
    expect(levenshtein('morning', 'mornin')).toBe(1);
  });

  it('passes exact and contraction-equivalent speech', () => {
    expect(matchSpeech('I am fine, thank you.', ["I'm fine thank you"]).matched).toBe(true);
    expect(matchSpeech('How are you?', ['how are you']).matched).toBe(true);
  });

  it('forgivingly accepts minor accented variations and >= 70% token matches', () => {
    // Minor spelling/recognition variation on longer word
    expect(matchSpeech('It is too expensive.', ['it is to expensiv']).matched).toBe(true);
    // 3 out of 4 tokens (75% >= 70%)
    expect(matchSpeech('What is your name?', ['what is the name']).matched).toBe(true);
  });

  it('checks multiple alternatives and passes if any alternative matches', () => {
    const res = matchSpeech('Nice to meet you.', ['ice cream', 'nice two meat you']);
    expect(res.matched).toBe(true);
  });

  it('rejects unrelated or empty transcripts without exposing numeric scores', () => {
    const unrelated = matchSpeech('How much is this?', ['good morning']);
    expect(unrelated.matched).toBe(false);
    expect(Object.keys(unrelated)).toEqual(['matched', 'bestTranscript']);

    expect(matchSpeech('Hello.', []).matched).toBe(false);
    expect(matchSpeech('Hello.', ['   ']).matched).toBe(false);
  });
});

import { isCompleteMatch } from '../src/speech/matcher.js';

describe('isCompleteMatch (auto-stop)', () => {
  it('waits until every word has been heard', () => {
    expect(isCompleteMatch('I am fine, thank you.', 'I am fine thank')).toBe(false);
    expect(isCompleteMatch('I am fine, thank you.', 'I am fine thank you')).toBe(true);
  });

  it('forgives small accent errors', () => {
    expect(isCompleteMatch('Good morning.', 'good mornin')).toBe(true);
    expect(isCompleteMatch('How are you?', 'how are')).toBe(false);
  });
});
