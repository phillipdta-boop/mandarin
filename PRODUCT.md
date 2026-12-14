# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner, an English speaker learning Mandarin from the beginning, using an iPhone (iPhone 18) with the app added to the home screen. They study in short one-handed bursts on the go (commute, queues, breaks) and in focused 10–20 minute sessions at home. Not intended for other users.

## Product Purpose

A daily Mandarin vocabulary trainer focused on functional, conversational language. It teaches the ~1,200 most useful words (Core: HSK 1–4 plus a few everyday words the HSK list omits) as the base for conversational Mandarin, then moves on to Advanced (HSK 5). Success means the owner can confirm, word by word, what they truly know against the 1,000+ words needed for conversation, and use those words in real sentences.

## Positioning

A personal tool, not a product for the market. It is built around confirmed knowledge: a word counts only once the owner has recalled it after a gap of a week or more and confirmed it as learned. Sentence lessons are drawn only from words the owner has already learned.

## Operating Context

- A home-screen web app on iPhone, used offline. All progress is stored on the device, with a manual backup/restore file.
- A daily loop: review words that are due, learn about 10 new words (introduced, then checked in the same session), and confirm "learned" words at the end of the session.
- Sentence lessons open at 25 learned Core words. Each sentence unlocks once all of its words are learned. Practice is read-and-listen first, then rebuilding the sentence from word tiles.
- Each word and sentence has a recorded audio clip (Microsoft Xiaoxiao neural voice). iPhone web speech was unreliable in the home-screen app, so the app uses recordings.
- Light and dark appearance both matter.

## Capabilities and Constraints

- Static HTML/CSS/JS with no build step, served from GitHub Pages (phillipdta-boop.github.io/mandarin). The service worker caches the app offline, and `VERSION` in sw.js must be bumped on every change.
- Tabs: Today, Words (search and filter), Sentences, Progress, Settings.
- Simplified characters, pinyin with tone marks, and optional tone colours (1st red, 2nd orange, 3rd green, 4th blue, neutral grey). Grading uses Forgot / Hard / Good / Easy.
- The word list comes from complete-hsk-vocabulary (MIT) and CC-CEDICT. Sentences are hand-written.
- The interface must not zoom on tap. It must work one-handed and respect iPhone safe areas.

## Brand Commitments

- The owner is happy with the existing look: a warm off-white ground, Chinese red accent, system type, and Chinese characters as tab icons. On 2026-12-14 they turned down three replacement styles (enamel street plates, a 田字格 grid book, and a generic iOS standard). Future design work should refine this look, not replace it.
- The name "Mandarin 1000" and the red 中 icon may change.

## Evidence on Hand

Real content only: 2,506 words, 142 sentences, and recorded audio. There are no users, testimonials or metrics, and none should be invented.

## Product Principles

1. "Learned" is earned and confirmed, never assumed. Progress numbers must be honest.
2. Every session should be finishable in a few minutes and leave clear progress.
3. Chinese characters, pinyin and sound come first. Interface chrome stays out of their way.
4. Prefer functional, conversational language over exam completeness.
