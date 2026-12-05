const CONTRACTIONS = [
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwhere's\b/g, 'where is'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\blet's\b/g, 'let us'],
  [/\bo'clock\b/g, 'oclock'],
];

const NUMBER_WORDS = {
  0: 'zero',
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
};

const HOMOPHONE_GROUPS = [
  new Set(['to', 'too', 'two']),
  new Set(['for', 'four']),
  new Set(['are', 'our']),
  new Set(['ok', 'okay']),
  new Set(['see', 'sea']),
  new Set(['meet', 'meat']),
  new Set(['right', 'write']),
  new Set(['no', 'know']),
  new Set(['one', 'won']),
  new Set(['there', 'their']),
];

/**
 * Normalize an English phrase for forgiving comparison.
 * @param {string} text
 * @returns {string}
 */
export function normalizePhrase(text) {
  if (typeof text !== 'string') return '';
  let out = text.toLowerCase().replace(/[’‘`]/g, "'");
  out = out.replace(/\b(\d{1,2}):00\b/g, '$1 oclock');
  for (const [pattern, replacement] of CONTRACTIONS) {
    out = out.replace(pattern, replacement);
  }
  out = out.replace(/\b([0-9]|1[0-2])\b/g, (num) => NUMBER_WORDS[num] || num);
  return out
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compute Levenshtein edit distance between two strings.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function levenshtein(a, b) {
  const s = String(a || '');
  const t = String(b || '');
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  const curr = new Array(t.length + 1);

  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[t.length];
}

function areTokensClose(targetToken, spokenToken) {
  if (targetToken === spokenToken) return true;
  for (const group of HOMOPHONE_GROUPS) {
    if (group.has(targetToken) && group.has(spokenToken)) {
      return true;
    }
  }
  const maxLen = Math.max(targetToken.length, spokenToken.length);
  const dist = levenshtein(targetToken, spokenToken);
  if (maxLen >= 7) return dist <= 2;
  if (maxLen >= 4) return dist <= 1;
  return false;
}

/**
 * Forgiving comparison between a target English phrase and Web Speech alternatives.
 * Passes if >= 70% of target tokens appear in any alternative or full-phrase similarity >= 0.72.
 * Never returns numeric accuracy scores to keep UI encouraging.
 * @param {string} targetPhrase
 * @param {string | string[]} alternatives
 * @returns {{ matched: boolean, bestTranscript: string }}
 */
export function matchSpeech(targetPhrase, alternatives) {
  const list = (Array.isArray(alternatives) ? alternatives : [alternatives])
    .filter((item) => typeof item === 'string' && item.trim().length > 0);

  if (list.length === 0) {
    return { matched: false, bestTranscript: '' };
  }

  const targetNorm = normalizePhrase(targetPhrase);
  const targetTokens = targetNorm ? targetNorm.split(' ') : [];
  if (targetTokens.length === 0) {
    return { matched: false, bestTranscript: list[0] };
  }

  let bestTranscript = list[0];
  let bestScore = -1;

  for (const alt of list) {
    const altNorm = normalizePhrase(alt);
    if (!altNorm) continue;

    const altTokens = altNorm.split(' ');
    const used = new Set();
    let matchedCount = 0;

    for (const token of targetTokens) {
      const matchIdx = altTokens.findIndex((spoken, idx) => !used.has(idx) && areTokensClose(token, spoken));
      if (matchIdx !== -1) {
        used.add(matchIdx);
        matchedCount += 1;
      }
    }

    const tokenRatio = matchedCount / targetTokens.length;
    const maxChars = Math.max(targetNorm.length, altNorm.length);
    const fullSimilarity = maxChars > 0 ? 1 - levenshtein(targetNorm, altNorm) / maxChars : 0;
    const score = Math.max(tokenRatio, fullSimilarity);

    if (score > bestScore) {
      bestScore = score;
      bestTranscript = alt;
    }

    if (tokenRatio >= 0.7 || fullSimilarity >= 0.72) {
      return { matched: true, bestTranscript: alt };
    }
  }

  return { matched: false, bestTranscript };
}

/**
 * True once every word of the target phrase has been heard (used to stop the mic
 * the moment the learner finishes the sentence, without waiting for silence).
 * @param {string} targetPhrase
 * @param {string} spoken
 * @returns {boolean}
 */
export function isCompleteMatch(targetPhrase, spoken) {
  const targetTokens = normalizePhrase(targetPhrase).split(' ').filter(Boolean);
  const spokenTokens = normalizePhrase(spoken).split(' ').filter(Boolean);
  if (targetTokens.length === 0 || spokenTokens.length < targetTokens.length) return false;
  const used = new Set();
  for (const token of targetTokens) {
    const idx = spokenTokens.findIndex((w, i) => !used.has(i) && areTokensClose(token, w));
    if (idx === -1) return false;
    used.add(idx);
  }
  return true;
}
