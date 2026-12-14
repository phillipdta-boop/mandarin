"""Records one MP3 per word into audio/ with Microsoft's Xiaoxiao neural voice (edge-tts).
Also records every sentence in sentences.js and every example in examples.js into s/.
Usage: python tools/build-audio.py   (skips clips that already exist; re-run to fill gaps)
Word file = Unicode code points in hex joined by '-', e.g. 我们 -> audio/6211-4eec.mp3 (audioName() in app.js).
Sentence file = s/<FNV-1a hash of the sentence text>.mp3 (sentAudio() in app.js)."""
import asyncio, json, os, re, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio')
VOICE, RATE = 'zh-CN-XiaoxiaoNeural', '-10%'

def words():
    src = open(os.path.join(ROOT, 'words.js'), encoding='utf8').read()
    return [w[0] for w in json.loads(re.search(r'const WORDS=(\[.*\]);', src, re.S).group(1))]

def name(h): return '-'.join(format(ord(c), 'x') for c in h) + '.mp3'

def sentences():
    src = open(os.path.join(ROOT, 'sentences.js'), encoding='utf8').read()
    ss = [''.join(t.split('|')[0] for t in zh.split(' ')) for zh in re.findall(r"\[\s*'([^']+)'\s*,", src)]
    ex = json.loads(re.search(r'const EXAMPLES=(\{.*\});', open(os.path.join(ROOT, 'examples.js'), encoding='utf8').read(), re.S).group(1))
    return list(dict.fromkeys(ss + [x[0] for _, exs in ex.values() for x in exs]))

def fnv(text):
    h = 0x811c9dc5
    for c in text: h = ((h ^ ord(c)) * 0x01000193) & 0xffffffff
    return format(h, '08x')

async def one(h, sem, stats, path=None):
    path = path or os.path.join(OUT, name(h))
    if os.path.exists(path) and os.path.getsize(path) > 500: stats['skip'] += 1; return
    async with sem:
        for attempt in range(4):
            try:
                await edge_tts.Communicate(h, VOICE, rate=RATE).save(path + '.tmp')
                os.replace(path + '.tmp', path); stats['ok'] += 1; return
            except Exception as e:
                await asyncio.sleep(2 * (attempt + 1)); last = e
        stats['fail'].append(h); print('FAIL', h, last, flush=True)

async def main():
    os.makedirs(OUT, exist_ok=True)
    ws = words(); sem = asyncio.Semaphore(6); stats = {'ok': 0, 'skip': 0, 'fail': []}
    for i in range(0, len(ws), 200):
        await asyncio.gather(*(one(h, sem, stats) for h in ws[i:i + 200]))
        print(f'{min(i + 200, len(ws))}/{len(ws)} ok={stats["ok"]} skip={stats["skip"]} fail={len(stats["fail"])}', flush=True)
    SOUT = os.path.join(ROOT, 's'); os.makedirs(SOUT, exist_ok=True)
    ss = sentences()
    await asyncio.gather(*(one(t, sem, stats, os.path.join(SOUT, fnv(t) + '.mp3')) for t in ss))
    print(f'sentences {len(ss)} ok={stats["ok"]} skip={stats["skip"]} fail={len(stats["fail"])}', flush=True)
    if stats['fail']: sys.exit(1)

asyncio.run(main())
