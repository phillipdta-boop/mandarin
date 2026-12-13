// Checks every sentence token is a Core (HSK 1-4) word. Usage: node tools/check-sentences.js
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const WORDS = eval(R('words.js') + ';WORDS'), SENTENCE_THEMES = eval(R('sentences.js') + ';SENTENCE_THEMES');
const by = Object.fromEntries(WORDS.map(w => [w[0], w]));
const PUNCT = /^[，。？！、：；]$/;
let n = 0, bad = 0;
for (const th of SENTENCE_THEMES) for (const [zh] of th.s) {
  n++;
  for (const tok of zh.split(' ')) {
    const w = tok.split('|')[0];
    if (PUNCT.test(w)) continue;
    if (!by[w]) { bad++; console.log(`MISSING ${w}  in  ${zh}`); }
    else if (by[w][3] > 4) { bad++; console.log(`ADVANCED(HSK${by[w][3]}) ${w}  in  ${zh}`); }
  }
}
console.log(`${n} sentences, ${bad} problems`);
process.exit(bad ? 1 : 0);
