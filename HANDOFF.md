# HANDOFF: Gujarati → English Learning App (free, offline-first PWA)

Hand this file to Antigravity as the project brief. Read all of it before writing code.
Starter content is in `content/lessons.sample.json`.

---

## 1. Goal

Build a **free** English-learning web app for a **Gujarati-speaking adult** (the builder's mother) who knows little English. She will use it on her phone, mostly alone, in short sessions.

- Every instruction, button and explanation is in **Gujarati**. English appears only as the thing being learned.
- No cost to run: no paid APIs, no backend, no database, no login, no ads.
- It should feel like a simple, friendly version of apps like Langla / Duolingo, but far simpler and calmer.

### Reference (what inspired this)
Langla (langla.tech) is a paid AI tutor app (video lessons, quizzes, voice tutor, speaking practice, saved words, streaks). Its promo short shows bilingual subtitles: English phrase with the learner's own language underneath. We copy that **idea** (English + Gujarati side by side, tap to hear, speak and get feedback, quizzes, saved words, streaks). We do **not** copy its video lessons or paid AI tutor. Do not copy Langla's branding, text or assets.

---

## 2. Users and constraints

| Item | Decision |
|---|---|
| Learner | Adult, native Gujarati, low English, possibly low tech confidence |
| Device | Phone (Android likely; **iPhone unconfirmed, ask the builder**). Must also work on desktop |
| Reading ability | Unknown: show Gujarati script AND English written in Gujarati letters (transliteration) by default; make transliteration toggleable |
| Connection | May be offline; app must work offline after first load |
| Budget | ₹0 / $0 forever. Free hosting only |
| Privacy | No accounts, no analytics, no data leaves the device (see speech note in §6) |

### Accessibility rules (hard requirements)
- Base font **≥ 20px**; English phrase **≥ 28px**. Allow font-size increase (A / A+ / A++) in settings.
- Use **Noto Sans Gujarati** (Google Fonts, self-host it so it works offline) for Gujarati text.
- Tap targets **≥ 56px**. One main action per screen. High contrast (WCAG AA minimum).
- No timers, no lives, no "wrong!" red-screen punishment. Wrong answers show the correct answer gently and the item returns later.
- Bottom navigation, thumb-reachable. No hamburger menus, no tiny icons without a Gujarati label.
- Use icon + Gujarati label together everywhere.
- Warm, encouraging Gujarati copy ("સરસ!", "ફરી પ્રયત્ન કરીએ", "શાબાશ!").

---

## 3. Recommended stack

- **Vite + vanilla JavaScript** (or React if you strongly prefer; keep it small). No heavy frameworks, no UI kits.
- **PWA**: `vite-plugin-pwa` (Workbox) for installable + offline caching of all lessons, fonts, icons.
- **Storage**: `localStorage` (or IndexedDB via `idb-keyval`) for progress, saved words, settings.
- **Content**: static JSON files in `/content` (schema in §5). No CMS.
- **Audio**: Web Speech API `speechSynthesis` (free, built in). No audio files needed for MVP.
- **Speech recognition**: Web Speech API `SpeechRecognition` / `webkitSpeechRecognition`, progressively enhanced.
- **Hosting**: GitHub Pages, Netlify or Cloudflare Pages (all free). HTTPS is required for mic + PWA install.
- **Language of code/comments**: English. **Language of UI**: Gujarati.

---

## 4. Features

### MVP (build these first)
1. **Home screen**: greeting in Gujarati, today's streak, big "આજનો પાઠ શરૂ કરો" (Start today's lesson) button, list of lessons with progress (stars).
2. **Lesson player**, per lesson 6–8 phrases. Each phrase card shows:
   - English phrase (large)
   - Gujarati meaning
   - English in Gujarati letters (toggleable)
   - 🔊 button: speaks the English phrase (slow/normal speed toggle)
   - 🔊 button: speaks the Gujarati meaning if a `gu-IN` voice exists; hide button if not
   - ⭐ "Save word/phrase" button
3. **Listen and repeat**: user taps mic, says the phrase, app compares recognized text to target (forgiving match; see §6). If recognition is unsupported, show a self-check ("મેં બોલ્યું ✔ / ફરી સાંભળો").
4. **Quiz after each lesson**, 3 question types:
   - Hear English → pick the Gujarati meaning
   - See Gujarati → pick the English phrase
   - Hear English → pick the matching written English (builds reading)
   - 4 choices max, large buttons, immediate gentle feedback, replay audio.
5. **My Words (મારા શબ્દો)**: saved phrases + any she got wrong; flashcard review using simple **Leitner boxes** (1 day / 3 days / 7 days / 14 days). Review session capped at ~10 cards.
6. **Progress**: streak counter (forgiving: 1 missed day does not reset to zero in MVP, just pauses), stars per lesson (1–3 by quiz score), simple completed-lesson count. No leaderboards.
7. **Settings**: font size, show/hide transliteration, speech speed, "reset progress" (with confirm), install-app hint in Gujarati.
8. **Offline + installable** (PWA manifest, icons, service worker). First-run screen explains how to "Add to Home screen" with Gujarati instructions for Android Chrome (and iOS Safari if applicable).

### v2 (only after MVP works and mom has tried it)
- More lessons and topic packs; "daily review" notification (local, only if supported).
- Pronunciation tips per phrase; short Gujarati "grammar in one minute" cards.
- Pre-recorded human audio (family member records) for phrases, to replace TTS where it sounds poor.
- Backup/export progress to a file.
- Optional AI tutor chat using a bring-your-own free-tier key. **Not** in MVP, because it can cost money or break.

### Explicitly out of scope
Accounts/login, backend, payments, ads, analytics/tracking, video lessons, leaderboards, social features, anything that costs money.

---

## 5. Content model (static JSON)

All lessons live in `content/lessons.json` (starter: `content/lessons.sample.json`). Keep IDs stable because progress is keyed on them.

```jsonc
{
  "version": 1,
  "lessons": [
    {
      "id": "greetings-1",
      "order": 1,
      "title": { "gu": "નમસ્તે અને ઓળખાણ", "en": "Greetings" },
      "icon": "👋",
      "phrases": [
        {
          "id": "greetings-1-p1",
          "en": "How are you?",
          "gu": "તમે કેમ છો?",
          "guTranslit": "હાઉ આર યુ?",
          "note": "optional short Gujarati tip",
          "reviewed": false
        }
      ]
    }
  ]
}
```

- `en`: English phrase (this is what TTS speaks and what speech recognition targets).
- `gu`: natural Gujarati meaning (not word-for-word).
- `guTranslit`: English sounds written in Gujarati letters.
- `reviewed`: `false` until a fluent Gujarati speaker has checked the entry. Show nothing different to the user in MVP, but keep the flag so the builder can track review.
- Quiz distractors are generated at runtime from other phrases in the same lesson (and occasionally earlier lessons). Never use a distractor that is a near-duplicate of the answer.

### Progress model (localStorage key `gela.progress.v1`)
```jsonc
{
  "streak": { "count": 0, "lastDay": "YYYY-MM-DD" },
  "lessons": { "greetings-1": { "stars": 0, "completedAt": null } },
  "saved": { "<phraseId>": { "box": 1, "due": "YYYY-MM-DD", "addedAt": "..." } },
  "settings": { "fontScale": 1, "translit": true, "ttsRate": 0.9 }
}
```
Version the key so future migrations are possible.

---

## 6. Speech details (important, read carefully)

### Text-to-speech (`speechSynthesis`)
- Pick voices after `voiceschanged` fires (they load async). Prefer `en-IN`, then `en-US`/`en-GB` for English. For Gujarati use `gu-IN` if present.
- Provide a **slow** speed (~0.7) and normal (~0.9).
- If no English voice is found, show a Gujarati message that audio is unavailable on this device and keep the app usable.
- iOS/Safari requires audio to start from a user tap. Always trigger speech from a click handler.
- Voice quality varies by device. v2 may swap in recorded audio.

### Speech recognition
- Use `window.SpeechRecognition || window.webkitSpeechRecognition`, `lang = "en-IN"`, `interimResults = false`, `maxAlternatives = 3`.
- Works best in **Chrome on Android**. Weak or missing in Firefox and some iOS versions: **feature-detect and fall back** to the self-check flow in §4.3.
- Requires HTTPS and mic permission. Explain the permission prompt in Gujarati *before* it appears.
- **Privacy note:** in Chrome, recognition audio is processed by Google's servers. Disclose this in Gujarati on the first mic use and let the user skip speaking practice entirely.
- **Forgiving matching:** lowercase, strip punctuation, compare tokens; pass if ≥ 70% of target words are present in any alternative (or small Levenshtein distance). Accented speech must not be punished. Never show a numeric "accuracy" score; show friendly feedback only.

---

## 7. Screens (mobile-first)

1. **Welcome / first run**: big Gujarati text, "શરૂ કરો" button, install hint.
2. **Home**: streak, continue button, lesson list.
3. **Lesson**: phrase carousel (prev/next large buttons), listen, repeat, save.
4. **Quiz**: one question per screen, progress dots, result screen with stars.
5. **My Words**: list + "review now" button + flashcard mode.
6. **Settings**.

Bottom nav tabs (icon + Gujarati label): **ઘર** (Home) · **પાઠ** (Lessons) · **મારા શબ્દો** (My Words) · **સેટિંગ્સ** (Settings).

Design direction: calm, warm, generous spacing, rounded cards, one accent colour, large type. Avoid dense dashboards and gamified clutter.

---

## 8. Suggested build order for the agent

1. Scaffold Vite project, folder structure, Gujarati font self-hosted, base CSS with accessibility variables (font scale, spacing, tap size).
2. Content loader + progress store (with tests for Leitner logic and streak logic).
3. Home + Lesson screens using sample content; TTS wiring with voice selection and graceful fallback.
4. Quiz engine and result/stars.
5. Speech recognition with feature detection + self-check fallback + forgiving matcher (unit-test the matcher).
6. My Words + spaced-repetition review.
7. Settings, first-run, install hint.
8. PWA/offline caching; test with airplane mode.
9. Deploy to free host; test on a real Android phone over HTTPS.
10. Accessibility pass (contrast, font scale at 200%, tap sizes, screen reader labels in Gujarati).

---

## 9. Acceptance criteria

- [ ] Whole UI is in Gujarati; no English-only controls.
- [ ] Works offline after first load; installable to home screen on Android Chrome.
- [ ] Audio plays for English phrases on Android Chrome; app stays usable with no voices.
- [ ] Speaking practice works where supported and falls back cleanly where not.
- [ ] A lesson + quiz can be completed in under 10 minutes; progress persists after closing the app.
- [ ] Font scale 200% does not break any layout; all tap targets ≥ 56px.
- [ ] Zero network requests after first load other than speech recognition (verify in DevTools).
- [ ] No console errors; Lighthouse PWA + Accessibility ≥ 90.
- [ ] Runs on free hosting with no environment variables or secrets.

---

## 10. Content notes and risks

- The sample Gujarati was drafted by an AI and is **unreviewed**. The builder or a fluent speaker must check `gu` and `guTranslit` for every phrase before real use. Track with the `reviewed` flag.
- Start with 10 everyday-topic lessons (greetings, family, food, shopping, doctor, travel/transport, phone calls, time/days, numbers, home). Prefer phrases she would actually say, not textbook sentences.
- Browser TTS/STT quality for Indian-accented English varies. Test on the mother's actual phone early.
- Don't add features beyond MVP until she has used it for a week; her feedback decides v2.

---

## 11. Open questions for the builder (ask before/during build)

1. Android or iPhone? (Affects install steps and speech recognition support.)
2. Does she read Gujarati script comfortably? Should transliteration be on by default? (Currently yes.)
3. Which topics matter most to her day to day?
4. App name? (Placeholder: **"અંગ્રેજી શીખીએ"**, "Let's learn English".)
5. Would a family member record audio for key phrases later?

---

## 12. First prompt to paste into Antigravity

> Read `HANDOFF.md` and `content/lessons.sample.json` in this folder. Build the MVP described in §4 using the stack in §3 and the build order in §8. Keep the app fully Gujarati-facing, accessible per §2, and free to host. Start by proposing a short plan and folder structure, then implement step by step, running and testing in the browser after each step. Ask me the §11 questions before step 3.
