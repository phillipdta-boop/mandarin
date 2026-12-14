'use strict';
/* Mandarin 1000 — daily vocabulary trainer. All progress is stored on this device (localStorage). */

// ---------- Data ----------
// Short meaning for cards and lists (the full dictionary entry stays in the word sheet).
const SHORT = {
  '的': "of; 's (possessive particle)", '个': '(general measure word)', '吗': '(yes/no question particle)',
  '呢': "(particle: 'and…?', 'what about…?')", '些': 'some; a few', '北京': 'Beijing', '着': '(ongoing action particle: -ing)',
  '吧': "(suggestion particle: 'let's…', '…right?')", '得': '(links a verb to how / how well)', '啊': '(particle for emphasis or agreement)',
  '老': 'old; (prefix of familiarity, e.g. 老王)', '发烧': 'to have a fever', '之': '(literary 的: of)', '呀': '(particle of surprise, like 啊)',
  '份': '(measure word: portions, copies, jobs)', '趟': '(measure word: trips)', '棵': '(measure word: trees, plants)', '以为': 'to (wrongly) think',
};
function shortMean(h, m) {
  if (SHORT[h]) return SHORT[h];
  const segs = m.split(/;\s*/).map(x => {
    const outside = x.replace(/\([^)]*\)/g, '').trim();
    return outside ? x.replace(/\s*\(([^)]{16,})\)/g, '').trim() : x.trim();
  }).filter(Boolean);
  const out = [segs[0]];
  for (const x of segs.slice(1)) { if ((out.join('; ') + '; ' + x).length > 34) break; out.push(x); }
  const r = out.join('; ');
  return r.length > 60 ? r.slice(0, 57).replace(/[\s,;:]+\S*$/, '') + '…' : r;
}
const W = WORDS.map((w, i) => ({ h: w[0], p: w[1], m: w[2], s: shortMean(w[0], w[2]), l: w[3], i }));
const BYH = Object.fromEntries(W.map(w => [w.h, w]));
const CORE = W.filter(w => w.l <= 4);
const ADV = W.filter(w => w.l === 5);
const KEY = 'mandarin.v1';
const DAY = 86400000;

const DEFAULT_SETTINGS = { perDay: 10, dir: 'zh', autoplay: true, tones: true };
let S = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.cards) return { cards: s.cards, log: s.log || {}, best: s.best || 0, sent: s.sent || {}, settings: { ...DEFAULT_SETTINGS, ...s.settings } };
  } catch (e) { /* fall through */ }
  return { cards: {}, log: {}, best: 0, sent: {}, settings: { ...DEFAULT_SETTINGS } };
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function today() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY); }
function dayDate(n) { return new Date(n * DAY); } // read with UTC getters

// ---------- Helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n.toLocaleString('en');
const TONES = { 1: 'āēīōūǖĀĒĪŌŪǕ', 2: 'áéíóúǘÁÉÍÓÚǗ', 3: 'ǎěǐǒǔǚǍĚǏǑǓǙ', 4: 'àèìòùǜÀÈÌÒÙǛ' };
function toneOf(syl) { for (const t of [1, 2, 3, 4]) if ([...syl].some(c => TONES[t].includes(c))) return t; return 5; }
function sylls(p) { return p.split(/\s+/).filter(Boolean); }
function pyHTML(p) { return sylls(p).map(s => `<span class="t${toneOf(s)}">${esc(s)}</span>`).join(''); }
function hzHTML(w) {
  const chars = [...w.h], sy = sylls(w.p);
  if (chars.length !== sy.length) return esc(w.h);
  return chars.map((c, i) => `<span class="t${toneOf(sy[i])}">${esc(c)}</span>`).join('');
}
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '').toLowerCase();
const PLAIN = W.map(w => plain(w.p));

function status(h) { const c = S.cards[h]; return !c ? 'new' : c.learned ? 'learned' : 'learning'; }
function countLearned(list) { return list.reduce((n, w) => n + (S.cards[w.h] && S.cards[w.h].learned ? 1 : 0), 0); }
function countLearning(list) { return list.reduce((n, w) => n + (S.cards[w.h] && !S.cards[w.h].learned ? 1 : 0), 0); }
function coreAllStarted() { return CORE.every(w => S.cards[w.h]); }
function stage() { return coreAllStarted() ? 'Advanced' : 'Core'; }
function logDay(t) { return S.log[t] || (S.log[t] = { n: 0, r: 0 }); }

function streak() {
  const t = today();
  let d = (S.log[t] && S.log[t].r) ? t : t - 1, n = 0;
  while (S.log[d] && S.log[d].r) { n++; d--; }
  if (n > S.best) { S.best = n; save(); }
  return n;
}
function dueList() {
  const t = today();
  return Object.keys(S.cards).filter(h => BYH[h] && S.cards[h].due <= t)
    .sort((a, b) => S.cards[a].due - S.cards[b].due || BYH[a].i - BYH[b].i);
}
function newLeftToday() { return Math.max(0, S.settings.perDay - (S.log[today()] ? S.log[today()].n : 0)); }
function nextNew(n) {
  const out = [];
  for (const w of CORE.concat(ADV)) { if (out.length >= n) break; if (!S.cards[w.h]) out.push(w.h); }
  return out;
}

// ---------- Speech ----------
let zhVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  zhVoice = vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang) && !/HK|TW/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// Recorded clips (audio/<codepoints>.mp3, s/<hash>.mp3) play through a normal audio element, which works in
// iPhone home-screen apps where Web Speech is unreliable. Device speech is only a fallback for text with no clip.
const audioEl = new Audio(); audioEl.preload = 'auto';
const audioName = h => 'audio/' + [...h].map(c => c.codePointAt(0).toString(16)).join('-') + '.mp3';
function fnv(str) { let h = 0x811c9dc5; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
const sentAudio = text => 's/' + fnv(text) + '.mp3';
function playClip(url, text) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
  audioEl.pause(); audioEl.src = url;
  const p = audioEl.play();
  if (p && p.catch) p.catch(err => {
    if (err.name === 'NotAllowedError') toast('Tap the speaker to play');
    else if (err.name !== 'AbortError') speakTTS(text);
  });
}
function speak(text) { playClip(audioName(text), text); }
function prefetchAudio(urls) { if (navigator.onLine === false) return; urls.forEach(u => fetch(u).catch(() => {})); }
let lastUtt = null; // keep a reference: Safari can drop utterances that get garbage-collected mid-speech
function speakTTS(text) {
  if (!('speechSynthesis' in window)) { toast('Audio is not supported on this browser'); return; }
  // Ask iOS (Safari 17+) to treat page audio as media playback so it is not silenced by the ringer switch.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
  if (!zhVoice) pickVoice();
  const say = () => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; u.rate = 0.8; u.volume = 1; if (zhVoice) u.voice = zhVoice;
    u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') toast(`Sound didn't play (${e.error}). Check Silent mode is off.`); };
    lastUtt = u;
    speechSynthesis.speak(u);
    if (speechSynthesis.paused) speechSynthesis.resume();
  };
  // Safari can silently drop a speak() issued straight after cancel(), so only cancel when something is playing.
  if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(say, 80); }
  else say();
}
const SPK = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

// ---------- Scheduling (simple spaced repetition) ----------
// Each card: { iv: interval days, ease, due: day number, reps, lapses, learned, la: learned day, s: first-seen day }
function newCard() { return { iv: 0, ease: 2.5, due: today(), reps: 0, lapses: 0, learned: false, la: 0, s: today() }; }
function nextIv(c, g) {
  const b = c.iv;
  if (g === 'again') return 0;
  if (g === 'hard') return b ? Math.max(b + 1, Math.round(b * 1.2)) : 1;
  if (g === 'good') return b ? Math.max(b + 1, Math.round(b * c.ease)) : 1;
  return b ? Math.max(b + 2, Math.round(b * c.ease * 1.3)) : 3; // easy
}
const ivLabel = d => d === 0 ? 'again' : d < 30 ? d + 'd' : d < 365 ? Math.round(d / 30) + 'mo' : '1y';
const LEARN_AT = 7; // a word is suggested as "learned" once you recall it with a 7+ day gap

function markLearned(h, on) {
  const c = S.cards[h] || (S.cards[h] = newCard());
  c.learned = on;
  if (on) { c.la = today(); c.iv = Math.max(c.iv, 21); c.due = today() + c.iv; }
  else { c.la = 0; c.iv = Math.min(c.iv, 1); c.due = today(); }
  save();
}

// ---------- Session ----------
let ses = null;
function startSession(extraNew) {
  const t = today();
  const due = dueList();
  const fresh = nextNew(extraNew != null ? extraNew : newLeftToday());
  const q = [];
  // Mix: introduce a new word after every 2 reviews; each new word is quizzed again a few cards later.
  let di = 0, ni = 0;
  while (di < due.length || ni < fresh.length) {
    for (let k = 0; k < 2 && di < due.length; k++) q.push({ h: due[di++], kind: 'review' });
    if (ni < fresh.length) q.push({ h: fresh[ni++], kind: 'intro' });
  }
  if (!q.length) return render();
  prefetchAudio(q.map(it => audioName(it.h)));
  ses = { q, pos: 0, total: q.length, revealed: false, done: { r: 0, n: 0, again: 0 }, suggest: [], day: t };
  showSession();
  drawCard();
}
// Motion helpers: restart a CSS entrance class, and play an exit before hiding.
function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function showSession() { const el = $('#session'); el.classList.remove('closing'); el.hidden = false; replay(el, 'opening'); }
function endSession() {
  ses = null; audioEl.pause(); speechSynthesis && speechSynthesis.cancel(); render();
  const el = $('#session'); el.classList.remove('opening'); el.classList.add('closing');
  setTimeout(() => { if (!ses) { el.hidden = true; el.classList.remove('closing'); el.innerHTML = ''; } }, 200);
}
function cur() { return ses.q[ses.pos]; }
function insertLater(item, gap) { ses.q.splice(Math.min(ses.q.length, ses.pos + 1 + gap), 0, item); ses.total++; }

// ---------- Usage notes and example sentences (examples.js) ----------
const EX = typeof EXAMPLES === 'undefined' ? {} : EXAMPLES;
function markWord(zh, h) {
  const i = zh.indexOf(h);
  return i < 0 ? esc(zh) : esc(zh.slice(0, i)) + '<b>' + esc(h) + '</b>' + esc(zh.slice(i + h.length));
}
function usageHTML(h) {
  const e = EX[h]; if (!e) return '';
  return `<div class="use"><p class="unote">${esc(e[0])}</p>${e[1].map((x, i) =>
    `<button class="ex" data-ex="${i}" aria-label="Play example sentence"><span class="exz">${markWord(x[0], h)}</span>` +
    `<span class="exp">${esc(x[1])}</span><span class="exe">${esc(x[2])}</span><span class="exs">${SPK}</span></button>`).join('')}</div>`;
}
function playExample(h, i) { const x = EX[h] && EX[h][1][i]; if (x) playClip(sentAudio(x[0]), x[0]); }

function drawCard() {
  if (ses.pos >= ses.q.length) return drawDone();
  const it = cur(), w = BYH[it.h];
  const pct = Math.round(ses.pos / ses.total * 100);
  const toneCls = S.settings.tones ? '' : ' notone';
  const long = [...w.h].length > 2 ? ' long' : '';
  const enter = ses.drawn !== ses.pos ? ' enter' : ''; ses.drawn = ses.pos;
  let body, foot;
  if (it.kind === 'intro') {
    body = `<div class="flash${toneCls}${enter}"><span class="tag new">New word</span><span class="lvlbadge">HSK ${w.l}</span>
      <div class="hz${long}">${hzHTML(w)}</div><div class="py">${pyHTML(w.p)}</div><div class="mean">${esc(w.s)}</div>
      <button class="speak" data-act="speak" aria-label="Play audio">${SPK}</button>${usageHTML(w.h)}</div>`;
    foot = `<button class="btn" data-act="learnit">Got it — start learning</button>
      <button class="linkbtn" data-act="knowit">I already know this word</button>`;
    if (S.settings.autoplay) speak(w.h);
  } else {
    const dir = it.dir || (it.dir = S.settings.dir === 'mix' ? (Math.random() < .5 ? 'zh' : 'en') : S.settings.dir);
    const c = S.cards[it.h];
    const label = it.kind === 'quiz' ? 'Check' : c.learned ? 'Learned · review' : 'Review';
    const front = dir === 'zh'
      ? `<div class="hz${long}">${ses.revealed ? hzHTML(w) : esc(w.h)}</div>`
      : `<div class="mean q">${esc(w.s)}</div>`;
    const back = ses.revealed
      ? (dir === 'zh'
          ? `<div class="rv"><div class="py">${pyHTML(w.p)}</div><div class="mean">${esc(w.s)}</div>`
          : `<div class="rv"><div class="hz${long}">${hzHTML(w)}</div><div class="py">${pyHTML(w.p)}</div>`)
        + `<button class="speak" data-act="speak" aria-label="Play audio">${SPK}</button>${usageHTML(w.h)}</div>`
      : (dir === 'zh' ? `<button class="speak" data-act="speak" aria-label="Play audio">${SPK}</button>` : `<p class="muted small">Say it in Mandarin, then tap to check</p>`);
    body = `<div class="flash${toneCls}${enter}" data-act="reveal"><span class="tag">${label}</span><span class="lvlbadge">HSK ${w.l}</span>${front}${back}</div>`;
    if (!ses.revealed) foot = `<button class="btn" data-act="reveal">Show answer</button>`;
    else {
      const g = ['again', 'hard', 'good', 'easy'];
      const names = { again: 'Forgot', hard: 'Hard', good: 'Good', easy: 'Easy' };
      foot = `<div class="grades rv">${g.map((k, i) => `<button class="g-${k}" data-grade="${k}">${names[k]}<small>${ivLabel(nextIv(c, k))}</small></button>`).join('')}</div>`
        + (c.learned ? '' : `<button class="linkbtn" data-act="marklearned">I know this well — mark as learned</button>`);
    }
  }
  $('#session').innerHTML = `<div class="s-top"><button class="x" data-act="close" aria-label="Close">×</button>
    <div class="bar"><i style="width:${pct}%"></i></div><span class="left">${ses.q.length - ses.pos}</span></div>
    <div class="s-body">${body}</div><div class="s-foot">${foot}</div>`;
}

function introduce(known) {
  const it = cur(), t = today();
  const c = S.cards[it.h] = newCard();
  logDay(t).n++; ses.done.n++;
  if (known) { markLearned(it.h, true); toast(`${it.h} marked as learned`); }
  else insertLater({ h: it.h, kind: 'quiz' }, 3);
  save(); ses.pos++; ses.revealed = false; drawCard();
}
function grade(g) {
  const it = cur(), c = S.cards[it.h], t = today();
  const iv = nextIv(c, g);
  if (g === 'again') {
    c.ease = Math.max(1.3, c.ease - 0.2);
    if (c.iv > 0) c.lapses++;
    if (c.learned) { c.learned = false; c.la = 0; toast(`${it.h} moved back to learning`); }
    c.iv = 0; c.due = t; ses.done.again++;
    insertLater({ h: it.h, kind: 'quiz' }, 4);
  } else {
    if (g === 'hard') c.ease = Math.max(1.3, c.ease - 0.15);
    if (g === 'easy') c.ease = Math.min(3.5, c.ease + 0.15);
    const gap = c.iv;
    c.iv = Math.min(iv, 365); c.due = t + c.iv; c.reps++;
    if (!c.learned && gap >= LEARN_AT && !ses.suggest.includes(it.h)) ses.suggest.push(it.h);
  }
  logDay(t).r++; ses.done.r++;
  save(); ses.pos++; ses.revealed = false; drawCard();
}

function drawDone() {
  const sug = ses.suggest.filter(h => S.cards[h] && !S.cards[h].learned);
  const st = streak();
  const more = nextNew(1).length > 0;
  $('#session').innerHTML = `<div class="s-top"><button class="x" data-act="close" aria-label="Close">×</button>
    <div class="bar"><i style="width:100%"></i></div><span class="left">0</span></div>
    <div class="s-body"><div class="done"><div class="big">🎉</div><h2>Session complete</h2>
    <p class="muted">${ses.done.n} new word${ses.done.n === 1 ? '' : 's'} · ${ses.done.r} review${ses.done.r === 1 ? '' : 's'}${st ? ` · 🔥 ${st}-day streak` : ''}</p></div>
    ${sug.length ? `<div class="card"><h2>Ready to mark as learned?</h2><p class="muted small">You recalled these after a gap of a week or more. Untick any you're not sure of. Learned words still come back now and then so you keep them.</p>
      ${sug.map(h => `<label class="cand"><input type="checkbox" checked value="${esc(h)}"><span class="zh">${esc(h)}</span><span><b>${esc(BYH[h].p)}</b><br><span class="small muted">${esc(BYH[h].s)}</span></span></label>`).join('')}
      <button class="btn" data-act="confirmlearned" style="margin-top:16px">Confirm learned</button></div>` : ''}
    </div><div class="s-foot">${more ? `<button class="btn ghost" data-act="more">Learn 5 more words</button>` : ''}
    <button class="btn" data-act="close">Done</button></div>`;
}

$('#session').addEventListener('click', e => {
  if (ses && ses.type === 'sent') return sentClick(e);
  const exb = e.target.closest('[data-ex]');
  if (exb) { e.stopPropagation(); return playExample(cur().h, +exb.dataset.ex); }
  const a = e.target.closest('[data-act],[data-grade]'); if (!a) return;
  const act = a.dataset.act;
  if (a.dataset.grade) return grade(a.dataset.grade);
  if (act === 'close') return endSession();
  if (act === 'speak') { e.stopPropagation(); return speak(BYH[cur().h].h); }
  if (act === 'reveal' && !ses.revealed && cur().kind !== 'intro') {
    ses.revealed = true; drawCard(); if (S.settings.autoplay) speak(BYH[cur().h].h); return;
  }
  if (act === 'learnit') return introduce(false);
  if (act === 'knowit') return introduce(true);
  if (act === 'marklearned') { const h = cur().h; markLearned(h, true); toast(`${h} marked as learned`); logDay(today()).r++; ses.done.r++; save(); ses.pos++; ses.revealed = false; return drawCard(); }
  if (act === 'confirmlearned') {
    const boxes = [...document.querySelectorAll('#session .cand input:checked')];
    boxes.forEach(b => markLearned(b.value, true));
    ses.suggest = []; toast(`${boxes.length} word${boxes.length === 1 ? '' : 's'} marked as learned`); return drawDone();
  }
  if (act === 'more') { ses = null; return startSession(5); }
});
document.addEventListener('keydown', e => {
  if (!ses || ses.type === 'sent' || e.target.tagName === 'INPUT') return;
  const it = cur(); if (!it) return;
  if (it.kind === 'intro') { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); introduce(false); } return; }
  if (!ses.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); ses.revealed = true; drawCard(); if (S.settings.autoplay) speak(it.h); }
  else if (ses.revealed && '1234'.includes(e.key)) grade(['again', 'hard', 'good', 'easy'][+e.key - 1]);
});

// ---------- Sentence lessons ----------
// A sentence unlocks once every word in it is learned. The whole feature opens at SENT_UNLOCK learned Core words.
const SENT_UNLOCK = 25;
const PUNCT = /^[，。？！、：；]$/;
const SENTS = [];
SENTENCE_THEMES.forEach((th, ti) => th.s.forEach(([zh, en]) => {
  const toks = zh.split(' ').map(t => {
    const [w, p] = t.split('|'), punct = PUNCT.test(w);
    return { w, punct, p: punct ? '' : (p || (BYH[w] ? BYH[w].p : '')) };
  });
  const text = toks.map(t => t.w).join('');
  SENTS.push({ id: text, text, toks, en, theme: ti, words: [...new Set(toks.filter(t => !t.punct).map(t => t.w))] });
}));
const SBYID = Object.fromEntries(SENTS.map(x => [x.id, x]));
if (!S.sent) S.sent = {};

const isLearned = w => !!(S.cards[w] && S.cards[w].learned);
const sentMissing = x => x.words.filter(w => !isLearned(w));
const sentReady = x => sentMissing(x).length === 0;
const sentsOpen = () => countLearned(CORE) >= SENT_UNLOCK;
function sentDue() {
  const t = today();
  return SENTS.filter(x => sentReady(x) && S.sent[x.id] && S.sent[x.id].due <= t);
}
function sentNew() { return SENTS.filter(x => sentReady(x) && !S.sent[x.id]); }

function sentHTML(x, opts = {}) {
  const tone = S.settings.tones ? '' : ' notone';
  return `<div class="sent${tone}">${x.toks.map(t => t.punct
    ? `<span class="sw p"><span class="sp">&nbsp;</span><span class="sh">${esc(t.w)}</span></span>`
    : `<span class="sw${opts.missing && !isLearned(t.w) ? ' miss' : ''}"><span class="sp">${opts.noPy ? '&nbsp;' : pyHTML(t.p)}</span><span class="sh">${esc(t.w)}</span></span>`).join('')}</div>`;
}

function sentTodayCard() {
  const L = countLearned(CORE);
  if (!sentsOpen()) return `<div class="card"><h2>Sentence lessons</h2><p class="muted small" style="margin:0 0 8px">Unlock at ${SENT_UNLOCK} learned Core words — then real sentences open up as you learn the words in them.</p>
    <div class="bar"><i class="l" style="width:${L / SENT_UNLOCK * 100}%"></i></div><p class="small muted" style="margin:8px 0 0">${L} / ${SENT_UNLOCK}</p></div>`;
  const due = sentDue().length, nw = sentNew().length, open = SENTS.filter(sentReady).length;
  return `<div class="card"><h2>Sentence lessons</h2><p class="muted small" style="margin:0 0 12px">${open} of ${SENTS.length} sentences unlocked from your learned words${due || nw ? ` · ${due} to review, ${nw} new` : ''}.</p>
    ${due || nw ? `<button class="btn" id="sgo">Practise sentences</button>` : `<button class="btn ghost" id="sview">See what's next</button>`}</div>`;
}
function sentProgressCard() {
  const open = SENTS.filter(sentReady).length, done = Object.keys(S.sent).filter(k => SBYID[k]).length;
  return `<div class="card"><h2>Sentence lessons</h2>
    <div class="row" style="justify-content:space-between;align-items:baseline"><span style="font-size:28px;font-weight:700">${open}<span class="muted" style="font-size:16px;font-weight:400"> / ${SENTS.length} unlocked</span></span><span class="muted small">${done} practised</span></div>
    <div class="bar"><i class="l" style="width:${done / SENTS.length * 100}%"></i><i class="g" style="width:${(open - done) / SENTS.length * 100}%"></i></div>
    <p class="muted small">${sentsOpen() ? 'Each sentence unlocks when you have learned every word in it.' : `Opens at ${SENT_UNLOCK} learned Core words.`}</p></div>`;
}

function renderSentences() {
  const L = countLearned(CORE);
  let head;
  if (!sentsOpen()) head = `<div class="card"><h2>Locked for now</h2><p class="muted small">Sentence lessons open at <b>${SENT_UNLOCK} learned Core words</b> (you have ${L}). After that, each sentence below unlocks as soon as you've learned all of its words. Words you still need are <span class="missdemo">underlined</span>.</p>
    <div class="bar"><i class="l" style="width:${L / SENT_UNLOCK * 100}%"></i></div></div>`;
  else {
    const due = sentDue().length, nw = sentNew().length;
    head = `<div class="card"><div class="counts" style="margin-top:0"><div><b>${SENTS.filter(sentReady).length}</b><span>unlocked</span></div><div><b>${due}</b><span>to review</span></div><div><b>${nw}</b><span>new</span></div></div>
      ${due || nw ? `<button class="btn" id="sgo2">Practise sentences</button>` : `<p class="muted small" style="margin:0">Nothing to practise right now — keep learning words to unlock more.</p>`}</div>`;
  }
  $('#view').innerHTML = head + SENTENCE_THEMES.map((th, ti) => {
    const xs = SENTS.filter(x => x.theme === ti), open = xs.filter(sentReady).length;
    return `<div class="card"><div class="row" style="justify-content:space-between"><h2>${esc(th.t)}</h2><span class="muted small">${open} / ${xs.length}</span></div>
      ${xs.map(x => {
        const ready = sentsOpen() && sentReady(x), miss = sentMissing(x);
        return `<button class="srow${ready ? '' : ' locked'}" data-sid="${esc(x.id)}">${sentHTML(x, { missing: true, noPy: !ready })}
          <div class="small muted">${ready ? esc(x.en) : miss.length ? `Learn first: ${miss.map(esc).join(' · ')}` : `Unlocks at ${SENT_UNLOCK} learned words`}</div></button>`;
      }).join('')}</div>`;
  }).join('');
  const b = $('#sgo2'); if (b) b.onclick = () => startSentSession();
  $('#view').querySelectorAll('.srow').forEach(r => r.onclick = () => {
    const x = SBYID[r.dataset.sid];
    if (sentsOpen() && sentReady(x)) playClip(sentAudio(x.text), x.text);
    else openWord(sentMissing(x)[0] || x.words[0]);
  });
}

// Practice: new sentences are shown (read + listen) then rebuilt from word tiles; due ones are rebuilt directly.
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startSentSession() {
  const due = sentDue().sort((a, b) => S.sent[a.id].due - S.sent[b.id].due).slice(0, 8);
  const fresh = sentNew().slice(0, due.length >= 6 ? 2 : 4);
  const q = [];
  fresh.forEach(x => q.push({ id: x.id, mode: 'read' }));
  due.forEach(x => q.push({ id: x.id, mode: 'build' }));
  fresh.forEach(x => q.push({ id: x.id, mode: 'build', first: true }));
  if (!q.length) return render();
  prefetchAudio([...new Set(q.map(it => sentAudio(SBYID[it.id].text)))]);
  ses = { type: 'sent', q, pos: 0, total: q.length, done: { ok: 0, miss: 0, n: fresh.length }, retried: {} };
  showSession(); drawSent();
}
function sentFoot(inner) { return `<div class="s-foot">${inner}</div>`; }
function drawSent() {
  if (ses.pos >= ses.q.length) return drawSentDone();
  const it = ses.q[ses.pos], x = SBYID[it.id];
  const top = `<div class="s-top"><button class="x" data-act="close" aria-label="Close">×</button><div class="bar"><i style="width:${Math.round(ses.pos / ses.total * 100)}%"></i></div><span class="left">${ses.q.length - ses.pos}</span></div>`;
  const enter = ses.drawn !== ses.pos ? ' enter' : ''; ses.drawn = ses.pos;
  let body, foot;
  const words = x.toks.filter(t => !t.punct);
  if (it.mode === 'read' || words.length < 2) {
    body = `<div class="flash${enter}"><span class="tag new">${it.mode === 'read' ? 'New sentence' : 'Sentence'}</span>${sentHTML(x)}<div class="mean" style="margin-top:12px">${esc(x.en)}</div>
      <button class="speak" data-act="sspeak" aria-label="Play audio">${SPK}</button></div>`;
    foot = it.mode === 'read' ? `<button class="btn" data-act="snext">Next</button>` : `<button class="btn" data-act="sgood">Got it</button>`;
  } else {
    if (!it.bank) { it.bank = shuffle(words.map((t, i) => ({ ...t, k: i }))); it.ans = []; it.result = null; }
    const tile = (t, where) => `<button class="tile${it.moved === t.k ? ' pop' : ''}" data-tile="${where}:${t.k}"><span class="tp">${S.settings.tones ? pyHTML(t.p) : esc(t.p)}</span><span class="th">${esc(t.w)}</span></button>`;
    const resultHTML = it.result == null ? '' : it.result
      ? `<div class="rv"><div class="res ok">✓ Correct</div>${sentHTML(x)}</div>`
      : `<div class="rv"><div class="res bad">Not quite — the answer is:</div>${sentHTML(x)}</div>`;
    body = `<div class="flash build${enter}"><span class="tag">Build the sentence</span>
      <div class="mean q" style="margin-top:24px">${esc(x.en)}</div>
      <div class="ans">${it.ans.map(t => tile(t, 'a')).join('') || '<span class="muted small">Tap the words in order</span>'}</div>
      ${it.result == null ? `<div class="bank">${it.bank.map(t => tile(t, 'b')).join('')}</div>` : resultHTML + `<button class="speak" data-act="sspeak" aria-label="Play audio">${SPK}</button>`}</div>`;
    foot = it.result == null
      ? `<button class="btn" data-act="scheck" ${it.bank.length ? 'disabled style="opacity:.45"' : ''}>Check</button><button class="linkbtn" data-act="sshow">Show me the answer</button>`
      : `<button class="btn" data-act="${it.result ? 'sgood' : 'sagain'}">Continue</button>`;
  }
  $('#session').innerHTML = top + `<div class="s-body">${body}</div>` + sentFoot(foot);
  if ((it.mode === 'read' || words.length < 2) && S.settings.autoplay && !it.played) { it.played = true; playClip(sentAudio(x.text), x.text); }
}
function sentGrade(ok) {
  const it = ses.q[ses.pos], t = today();
  const c = S.sent[it.id] || (S.sent[it.id] = { iv: 0, due: t, reps: 0, lapses: 0, s: t });
  if (ok) { c.iv = c.iv ? Math.min(365, Math.max(c.iv + 1, Math.round(c.iv * 2.5))) : 1; c.due = t + c.iv; c.reps++; ses.done.ok++; }
  else {
    if (c.iv) c.lapses++; c.iv = 0; c.due = t; ses.done.miss++;
    if (!ses.retried[it.id]) { ses.retried[it.id] = 1; ses.q.push({ id: it.id, mode: 'build' }); ses.total++; }
  }
  logDay(t).r++; save(); ses.pos++; drawSent();
}
function sentClick(e) {
  const a = e.target.closest('[data-act],[data-tile]'); if (!a) return;
  const it = ses.q[ses.pos], x = it && SBYID[it.id];
  if (a.dataset.tile) {
    if (it.result != null) return;
    const [where, k] = a.dataset.tile.split(':'), from = where === 'b' ? it.bank : it.ans, to = where === 'b' ? it.ans : it.bank;
    const i = from.findIndex(t => t.k === +k); if (i < 0) return;
    to.push(from.splice(i, 1)[0]); it.moved = +k; drawSent(); it.moved = null; return;
  }
  const act = a.dataset.act;
  if (act === 'close') return endSession();
  if (act === 'sspeak') { e.stopPropagation(); return playClip(sentAudio(x.text), x.text); }
  if (act === 'snext') {
    const t = today();
    if (!S.sent[it.id]) { S.sent[it.id] = { iv: 0, due: t, reps: 0, lapses: 0, s: t }; save(); }
    ses.pos++; return drawSent();
  }
  if (act === 'scheck' && !it.bank.length) {
    const target = x.toks.filter(t => !t.punct).map(t => t.w).join('');
    it.result = it.ans.map(t => t.w).join('') === target;
    drawSent(); return playClip(sentAudio(x.text), x.text);
  }
  if (act === 'sshow') { it.result = false; it.ans = []; it.bank = []; drawSent(); return playClip(sentAudio(x.text), x.text); }
  if (act === 'sgood') return sentGrade(true);
  if (act === 'sagain') return sentGrade(false);
}
function drawSentDone() {
  $('#session').innerHTML = `<div class="s-top"><button class="x" data-act="close" aria-label="Close">×</button><div class="bar"><i style="width:100%"></i></div><span class="left">0</span></div>
    <div class="s-body"><div class="done"><div class="big">💬</div><h2>Sentences done</h2>
    <p class="muted">${ses.done.n} new · ${ses.done.ok} correct${ses.done.miss ? ` · ${ses.done.miss} to try again later` : ''}</p></div></div>
    ${sentFoot(`<button class="btn" data-act="close">Done</button>`)}`;
}

// ---------- Tabs ----------
let tab = 'today';
const titles = { today: 'Today', words: 'Words', sentences: 'Sentences', progress: 'Progress', settings: 'Settings' };
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.tab; render(); $('#view').scrollTop = 0; replay($('#view'), 'view-in');
});
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#title').textContent = titles[tab];
  const st = streak();
  $('#streak').hidden = !st; $('#streak').textContent = `🔥 ${st}`;
  ({ today: renderToday, words: renderWords, sentences: renderSentences, progress: renderProgress, settings: renderSettings })[tab]();
}

function ring(val, max, label) {
  const r = 48, C = 2 * Math.PI * r, f = max ? val / max : 0;
  return `<div class="ring"><svg width="112" height="112"><circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--line)" stroke-width="10"/>
    <circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--red)" stroke-width="10" stroke-linecap="round"
    stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - f)}" class="arc" style="--c:${C}"/></svg><div class="num"><b>${fmt(val)}</b><span>of ${fmt(max)}</span></div></div>`;
}

function renderToday() {
  const due = dueList().length, nl = Math.min(newLeftToday(), nextNew(newLeftToday()).length);
  const coreL = countLearned(CORE), advL = countLearned(ADV);
  const adv = stage() === 'Advanced';
  const t = today(), lg = S.log[t] || { n: 0, r: 0 };
  const hero = adv
    ? `${ring(advL, ADV.length)}<div><p><b>Advanced stage</b></p><p class="muted small">Core complete to start: ${fmt(coreL)} / ${fmt(CORE.length)} learned. Now adding HSK 5 words.</p></div>`
    : `${ring(coreL, CORE.length)}<div><p><b>Core words learned</b></p><p class="muted small">The ~1,200 most useful words (HSK 1–4) — your base for everyday conversation.</p></div>`;
  let action;
  if (due + nl > 0) action = `<button class="btn" id="go">Start today's session</button>`;
  else if (nextNew(1).length) action = `<p style="text-align:center;margin:4px 0 12px">✅ All done for today</p><button class="btn ghost" id="extra">Learn 5 extra words</button>`;
  else action = `<p style="text-align:center">Nothing due — you've started every word in the list!</p>`;
  const nextWords = nextNew(Math.max(nl, 0)).slice(0, 5);
  $('#view').innerHTML = `
    <div class="card"><div class="hero">${hero}</div>
      <div class="counts"><div><b>${due}</b><span>to review</span></div><div><b>${nl}</b><span>new today</span></div><div><b>${lg.r}</b><span>done today</span></div></div>
      ${action}</div>
    ${nextWords.length ? `<div class="card"><h2>Coming up today</h2>${nextWords.map(h => `<div class="row" style="padding:4px 0"><span class="zh" style="font-size:22px;min-width:2.6em">${esc(h)}</span><span class="muted small">${esc(BYH[h].s)}</span></div>`).join('')}</div>` : ''}
    ${sentTodayCard()}
    <div class="card small muted">Each day: review words that are due, then learn ${S.settings.perDay} new ones. Grade yourself honestly — words you find easy come back less often. After you recall a word with a week's gap, you'll be asked to confirm it as <b>learned</b>.</div>`;
  const go = $('#go'); if (go) go.onclick = () => startSession();
  const sg = $('#sgo'); if (sg) sg.onclick = () => startSentSession();
  const sv = $('#sview'); if (sv) sv.onclick = () => { tab = 'sentences'; render(); };
  const ex = $('#extra'); if (ex) ex.onclick = () => startSession(5);
}

// Words list
let wf = { q: '', st: 'all', lv: 0, lim: 150 };
function renderWords() {
  $('#view').innerHTML = `<input class="search" id="q" type="search" placeholder="Search 汉字, pinyin or English" value="${esc(wf.q)}" autocomplete="off">
    <div class="chips" id="stc">${['all', 'learned', 'learning', 'new'].map(s => `<button data-st="${s}" class="${wf.st === s ? 'on' : ''}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div>
    <div class="chips" id="lvc">${[0, 1, 2, 3, 4, 5].map(l => `<button data-lv="${l}" class="${wf.lv === l ? 'on' : ''}">${l ? 'HSK ' + l + (l === 5 ? ' · Adv' : '') : 'All levels'}</button>`).join('')}</div>
    <div id="wlist"></div>`;
  const q = $('#q');
  q.oninput = () => { wf.q = q.value; wf.lim = 150; drawList(); };
  $('#stc').onclick = e => { const b = e.target.closest('button'); if (!b) return; wf.st = b.dataset.st; wf.lim = 150; renderWords(); };
  $('#lvc').onclick = e => { const b = e.target.closest('button'); if (!b) return; wf.lv = +b.dataset.lv; wf.lim = 150; renderWords(); };
  drawList();
}
function drawList() {
  const raw = wf.q.trim().toLowerCase(), pq = plain(raw);
  const res = W.filter(w => (!wf.lv || w.l === wf.lv) && (wf.st === 'all' || status(w.h) === wf.st) &&
    (!raw || w.h.includes(raw) || (pq && PLAIN[w.i].includes(pq)) || w.m.toLowerCase().includes(raw)));
  const shown = res.slice(0, wf.lim);
  $('#wlist').innerHTML = `<p class="muted small">${fmt(res.length)} word${res.length === 1 ? '' : 's'}</p>` +
    (shown.length ? `<div class="wl">${shown.map(w => `<button class="wr ${status(w.h)}" data-h="${esc(w.h)}"><span class="zh">${esc(w.h)}</span>
      <span class="info"><div class="p">${esc(w.p)}</div><div class="muted">${esc(w.s)}</div></span>${status(w.h) === 'new' ? '' : `<span class="st">${status(w.h) === 'learned' ? 'Learned' : 'Learning'}</span>`}</button>`).join('')}</div>` : '') +
    (res.length > wf.lim ? `<button class="btn plain" id="morew">Show more</button>` : '');
  $('#wlist').onclick = e => {
    if (e.target.id === 'morew') { wf.lim += 300; return drawList(); }
    const r = e.target.closest('.wr'); if (r) openWord(r.dataset.h);
  };
}
function openWord(h) {
  const w = BYH[h], c = S.cards[h], st = status(h);
  const info = !c ? 'Not started yet' : c.learned ? `Learned · next check ${dueIn(c.due)}` : `Learning · next review ${dueIn(c.due)}`;
  const sh = $('#sheet');
  sh.innerHTML = `<div class="panel${S.settings.tones ? '' : ' notone'}"><div class="grab"></div>
    <div class="hz${[...w.h].length > 2 ? ' long' : ''}">${hzHTML(w)}</div><div class="py">${pyHTML(w.p)}</div><div class="mean">${esc(w.m)}</div>
    <button class="speak" data-act="speak">${SPK}</button>${usageHTML(h)}
    <p class="muted small">HSK ${w.l} ${w.l === 5 ? '(Advanced)' : '(Core)'} · ${info}</p>
    ${st !== 'learned' ? `<button class="btn" data-act="learn">Mark as learned</button>` : `<button class="btn ghost" data-act="unlearn">Not sure any more — back to learning</button>`}
    ${st === 'new' ? `<button class="btn ghost" data-act="study">Add to today's reviews</button>` : ''}
    <button class="btn plain" data-act="close">Close</button></div>`;
  sh.classList.remove('closing'); sh.hidden = false; replay(sh, 'opening');
  sh.onclick = e => {
    if (e.target === sh) return closeSheet();
    const exb = e.target.closest('[data-ex]'); if (exb) return playExample(h, +exb.dataset.ex);
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'speak') return speak(h);
    if (act === 'learn') { markLearned(h, true); toast(`${h} marked as learned`); }
    if (act === 'unlearn') { markLearned(h, false); toast(`${h} is back in your reviews`); }
    if (act === 'study') { S.cards[h] = newCard(); logDay(today()).n++; save(); toast(`${h} added to today's reviews`); }
    closeSheet();
  };
}
function closeSheet() {
  const sh = $('#sheet'); sh.classList.remove('opening'); sh.classList.add('closing'); render();
  setTimeout(() => { sh.hidden = true; sh.classList.remove('closing'); }, 200);
}
function dueIn(d) { const n = d - today(); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }

// Progress
function renderProgress() {
  const t = today(), st = streak();
  const lvls = [1, 2, 3, 4, 5].map(l => { const ws = W.filter(w => w.l === l); return { l, n: ws.length, a: countLearned(ws), b: countLearning(ws) }; });
  const coreL = countLearned(CORE), coreG = countLearning(CORE), advL = countLearned(ADV), advG = countLearning(ADV);
  const days = []; for (let d = t - 13; d <= t; d++) days.push((S.log[d] && S.log[d].r) || 0);
  const mx = Math.max(1, ...days);
  const total = Object.values(S.log).reduce((n, x) => n + (x.r || 0), 0);
  const bar = (a, b, n) => `<div class="bar"><i class="l" style="width:${a / n * 100}%"></i><i class="g" style="width:${b / n * 100}%"></i></div>`;
  const pct = n => Math.round(n * 100);
  const dl = n => { const d = dayDate(n); return d.getUTCDate() + '/' + (d.getUTCMonth() + 1); };
  $('#view').innerHTML = `
    <div class="card"><h2>Core — conversational base</h2>
      <div class="row" style="justify-content:space-between;align-items:baseline"><span style="font-size:34px;font-weight:700">${fmt(coreL)}<span class="muted" style="font-size:16px;font-weight:400"> / ${fmt(CORE.length)}</span></span><b>${pct(coreL / CORE.length)}%</b></div>
      ${bar(coreL, coreG, CORE.length)}
      <p class="muted small">${fmt(coreG)} more in progress · ${fmt(CORE.length - coreL - coreG)} not started${coreL >= 1000 ? ' · 🎯 Past 1,000 words!' : ` · ${fmt(Math.max(0, 1000 - coreL))} to go to 1,000`}</p></div>
    <div class="card"><h2>Advanced (HSK 5)</h2>
      <div class="row" style="justify-content:space-between;align-items:baseline"><span style="font-size:28px;font-weight:700">${fmt(advL)}<span class="muted" style="font-size:16px;font-weight:400"> / ${fmt(ADV.length)}</span></span><b>${pct(advL / ADV.length)}%</b></div>
      ${bar(advL, advG, ADV.length)}
      <p class="muted small">${coreAllStarted() ? 'Unlocked — new words now come from this list.' : 'Starts automatically once every Core word has been introduced. You can still mark any word as learned from the Words tab.'}</p></div>
    ${sentProgressCard()}
    <div class="card"><h2>By HSK level</h2>${lvls.map(x => `<div class="lvl"><div class="row"><span>HSK ${x.l}${x.l === 5 ? ' · Advanced' : ''}</span><span class="muted">${x.a} / ${x.n}</span></div>${bar(x.a, x.b, x.n)}</div>`).join('')}
      <div class="legend"><span><i style="background:var(--good)"></i>Learned</span><span><i style="background:var(--hard);opacity:.55"></i>Learning</span><span><i style="background:var(--line)"></i>Not started</span></div></div>
    <div class="card"><h2>Last 14 days</h2>
      <div class="counts" style="margin-top:0"><div><b>🔥 ${st}</b><span>day streak</span></div><div><b>${S.best}</b><span>best streak</span></div><div><b>${fmt(total)}</b><span>total reviews</span></div></div>
      <div class="days">${days.map((v, i) => `<div class="${v ? '' : 'zero'}" style="height:${v / mx * 100}%;--i:${i}" title="${v}"></div>`).join('')}</div>
      <div class="daylab"><span>${dl(t - 13)}</span><span>Today</span></div></div>`;
}

// Settings
function renderSettings() {
  const s = S.settings;
  $('#view').innerHTML = `
    <div class="card"><h2>Daily study</h2>
      <div class="set"><span>New words per day</span><select id="perDay">${[5, 10, 15, 20, 30].map(n => `<option ${n === s.perDay ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="set"><span>Review cards show</span><select id="dir">
        <option value="zh" ${s.dir === 'zh' ? 'selected' : ''}>Chinese first</option><option value="en" ${s.dir === 'en' ? 'selected' : ''}>English first</option><option value="mix" ${s.dir === 'mix' ? 'selected' : ''}>Mixed</option></select></div>
      <div class="set"><span>Play audio automatically</span><input type="checkbox" id="autoplay" ${s.autoplay ? 'checked' : ''}></div>
      <div class="set"><span>Colour pinyin by tone<br><span class="small"><span class="t1">1st</span> · <span class="t2">2nd</span> · <span class="t3">3rd</span> · <span class="t4">4th</span> · <span class="t5">neutral</span></span></span><input type="checkbox" id="tones" ${s.tones ? 'checked' : ''}></div>
      <div class="set"><span>Voice<br><span class="small muted">Recorded Mandarin voice (Xiaoxiao). No sound? Check the volume and that Silent mode is off.</span></span><button class="btn ghost" style="width:auto;padding:8px 16px;font-size:15px;white-space:nowrap;flex:none" id="test">Test&nbsp;谢谢</button></div></div>
    <div class="card"><h2>Backup</h2><p class="muted small">Your progress is stored only on this phone. Save a backup now and then, or to move to a new phone.</p>
      <button class="btn ghost" id="exp">Save backup file</button><button class="btn ghost" id="imp">Restore from backup</button>
      <input type="file" id="impf" accept="application/json,.json" hidden></div>
    <div class="card"><h2>Reset</h2><button class="btn plain" id="reset" style="color:var(--again)">Erase all progress</button></div>
    <p class="muted small" style="text-align:center">${fmt(W.length)} words: HSK 2.0 levels 1–5. Word list from the open-source complete-hsk-vocabulary project (MIT licence), based on CC-CEDICT.</p>`;
  $('#perDay').onchange = e => { s.perDay = +e.target.value; save(); };
  $('#dir').onchange = e => { s.dir = e.target.value; save(); };
  $('#autoplay').onchange = e => { s.autoplay = e.target.checked; save(); };
  $('#tones').onchange = e => { s.tones = e.target.checked; save(); };
  $('#test').onclick = () => speak('谢谢');
  $('#exp').onclick = exportData;
  $('#imp').onclick = () => $('#impf').click();
  $('#impf').onchange = importData;
  $('#reset').onclick = () => {
    if (confirm('Erase ALL your progress? This cannot be undone. (Save a backup first if unsure.)')) {
      S = { cards: {}, log: {}, best: 0, sent: {}, settings: S.settings }; save(); toast('Progress erased'); render();
    }
  };
}
async function exportData() {
  const name = `mandarin-backup-${dayDate(today()).toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mandarin backup' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importData(e) {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || typeof d.cards !== 'object') throw new Error('bad');
    const n = Object.keys(d.cards).length;
    if (!confirm(`Restore this backup (${n} words started)? It replaces your current progress.`)) return;
    S = { cards: d.cards, log: d.log || {}, best: d.best || 0, sent: d.sent || {}, settings: { ...DEFAULT_SETTINGS, ...d.settings } };
    save(); toast('Backup restored'); render();
  }).catch(() => toast('That file is not a valid backup')).finally(() => { e.target.value = ''; });
}

let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; replay(t, 'opening');
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200);
}

// ---------- App frame / PWA ----------
function setH() {
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const h = standalone ? Math.max(innerHeight, screen.height) : innerHeight;
  document.documentElement.style.setProperty('--app-h', h + 'px');
}
addEventListener('resize', setH); setH();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !ses) render(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // When a new version is installed, reload once so the update shows straight away (not mid-session).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    if (!ses) location.reload(); else toast('Update ready — it will apply next time you open the app');
  });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
// Block pinch-zoom (iOS ignores user-scalable=no)
document.addEventListener('gesturestart', e => e.preventDefault());
render();
