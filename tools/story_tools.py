"""Stories: the helpers build.py uses, and the audio maker that runs at Publish.

A story is content/stories/<name>.json (English text in title_en / teaser_en / body_en; Hebrew and Russian are
made by translate.py like every other text). The audio is read aloud in English only, in Olga's voice:
  python tools/story_tools.py            makes audio for approved stories whose text changed (needs ELEVENLABS_TTS_KEY)
  python tools/story_tools.py --placeholder <name>   makes a quiet sample sound so the player can be tried without a voice

The words highlighted while the audio plays are counted the same way here, in build.py and in the editor:
split the read-aloud text on whitespace. If the counts ever differ the page still plays, it just does not highlight.
"""
import re, json, os, glob, html, base64, sys, datetime, shutil, urllib.request

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
BLOCK = re.compile(r'</?(?:p|li|ul|ol|h[1-6]|div|blockquote|br|hr|figure|figcaption)\b[^>]*>', re.I)
WORD = re.compile(r'\S+')
MAX_CHARS = 9500   # one ElevenLabs request (eleven_multilingual_v2) takes up to 10,000 characters


def paragraphs(body_html):
    parts = [html.unescape(re.sub(r'<[^>]+>', '', x)) for x in BLOCK.split(body_html or '')]
    return [' '.join(x.split()) for x in parts if x.strip()]


def script(d):
    """the words read aloud: the title, then every paragraph"""
    return '\n\n'.join([' '.join(str(d.get('title_en') or '').split())] + paragraphs(d.get('body_en'))).strip()


def fnv(text):
    h = 0x811c9dc5
    for b in text.encode('utf8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return '%08x' % h


def text_hash(d, voice):
    """changes when the read-aloud words or the voice change (the editor works this out the same way)"""
    return fnv(script(d) + '|' + (voice or ''))


def minutes(d):
    return max(1, round(len(WORD.findall(script(d))) / 200.0))


def wrap_words(fragment, start=0):
    """wraps every word of an html fragment in <span class="w" data-i="n">; returns (html, next index)"""
    n = [start]
    def word(m):
        i = n[0]; n[0] += 1
        return '<span class="w" data-i="%d">%s</span>' % (i, html.escape(m.group(0), quote=False))
    out = []
    for i, part in enumerate(re.split(r'(<[^>]+>)', fragment or '')):
        if i % 2 or not part: out.append(part); continue
        text = html.unescape(part)
        out.append(''.join(WORD.sub(word, x) if j % 2 == 0 else x for j, x in enumerate(re.split(r'(\s+)', text))))
    return ''.join(out), n[0]


def story_files():
    return sorted(glob.glob(R + 'content/stories/*.json'))


def settings():
    p = R + 'content/sections/stories.json'
    return json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}


def save(path, d):
    open(path, 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')


def media_dir(name): return R + 'media/stories/%s/' % name


def make_audio(name, d, key, voice):
    text = script(d)
    if len(text) > MAX_CHARS:
        print('  %s: too long for one go (%d characters, the most is %d). Split it into two stories.' % (name, len(text), MAX_CHARS)); return False
    body = json.dumps({'text': text, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {'stability': .5, 'similarity_boost': .8, 'style': .15, 'use_speaker_boost': True}}).encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/text-to-speech/%s/with-timestamps?output_format=mp3_44100_64' % voice, data=body,
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=240))
    except Exception as ex:
        print('  %s: the voice service did not answer (%s). The old audio stays.' % (name, str(ex)[:120])); return False
    mp3 = base64.b64decode(r['audio_base64'])
    al = r.get('alignment') or {}
    st, en = al.get('character_start_times_seconds') or [], al.get('character_end_times_seconds') or []
    words = [[round(st[m.start()], 3), round(en[m.end() - 1], 3)] for m in WORD.finditer(text)] if len(st) == len(text) == len(en) else None
    folder = media_dir(name); os.makedirs(folder, exist_ok=True)
    for ext in ('mp3', 'json'):   # the one before stays, so a bad take can be undone
        if os.path.exists(folder + 'en.' + ext): shutil.copy(folder + 'en.' + ext, folder + 'en.prev.' + ext)
    open(folder + 'en.mp3', 'wb').write(mp3)
    open(folder + 'en.json', 'w').write(json.dumps(words) if words else '[]')
    d['audio'] = {'en': {'hash': text_hash(d, voice), 'voice': voice, 'made': datetime.date.today().isoformat(), 'chars': len(text), 'timed': bool(words)}}
    return True


def placeholder(name):
    """a quiet furnace hum with evenly spread word times, only to try the player"""
    import subprocess
    p = R + 'content/stories/%s.json' % name
    d = json.load(open(p, encoding='utf8')); text = script(d)
    words = list(WORD.finditer(text)); secs = max(8.0, len(words) * 0.42)
    folder = media_dir(name); os.makedirs(folder, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anoisesrc=d=%.1f:c=brown:a=0.18' % (secs + 0.5), '-ac', '1', '-b:a', '40k', folder + 'en.mp3'], check=True)
    total = sum(len(m.group(0)) + 1 for m in words); t = 0.0; out = []
    for m in words:
        dur = secs * (len(m.group(0)) + 1) / total; out.append([round(t, 3), round(t + dur * 0.92, 3)]); t += dur
    open(folder + 'en.json', 'w').write(json.dumps(out))
    d['audio'] = {'en': {'hash': 'sample', 'made': datetime.date.today().isoformat(), 'chars': len(text), 'timed': True, 'placeholder': True}}
    save(p, d)
    print('sample sound made for', name, '(%.0f seconds)' % secs)


def main():
    key = (os.environ.get('ELEVENLABS_TTS_KEY') or '').strip()
    voice = str(settings().get('voice_id') or '').strip()
    made = 0
    for f in story_files():
        d = json.load(open(f, encoding='utf8')); name = os.path.splitext(os.path.basename(f))[0]
        cur = (d.get('audio') or {}).get('en') or {}
        if not d.get('audio_on') or d.get('status') != 'approved': continue
        if cur.get('hash') == text_hash(d, voice): continue
        if not key or not voice:
            print('  %s: audio not made yet (%s). The story still publishes as text.' % (name, 'the voice key is not set' if not key else "Olga's voice is not chosen in Stories settings")); continue
        if make_audio(name, d, key, voice): save(f, d); made += 1; print('  %s: audio made (%d characters)' % (name, d['audio']['en']['chars']))
    print('story audio made: %d' % made)


if __name__ == '__main__':
    if '--placeholder' in sys.argv: placeholder(sys.argv[sys.argv.index('--placeholder') + 1])
    else: main()
