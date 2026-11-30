"""The banner picture taken from the video itself, made at Publish.

While a banner video loads (and on phones that save data) the site shows a still picture. Unless "My own photo"
is chosen in the editor (Homepage > Background), that picture is the first frame of the video that plays: of an
edited video that is its first frame after the trim. One picture per banner video, in media/posters/; when a video
changes a new one is made and old ones are removed.
Run by hand:  python tools/posters.py
"""
import glob, hashlib, json, os, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = 'media/posters/'
sys.path.insert(0, R + 'tools')
import video_edit


def load(p):
    try: return json.load(open(R + p, encoding='utf8'))
    except Exception: return {}


def sources():
    """every video the banner can play (already resolved: an edit is its finished file)"""
    tb, vids = load('content/sections/top_banner.json'), load('content/sections/videos.json')
    ed = vids.get('edits') or {}
    out = [video_edit.resolve(str(tb.get('video') or '').strip(), ed, R)]
    out += [video_edit.resolve(str(i.get('src') or '').strip(), ed, R) for i in ((vids.get('lists') or {}).get('hero') or {}).get('items') or []]
    return [s.lstrip('/') for s in out if s and not s.startswith('http') and os.path.exists(R + s.lstrip('/'))]


def poster(src):
    """the picture for a video file (it may not be made yet)"""
    return OUT + 'p-' + hashlib.md5((src + video_edit._fingerprint(src, R)).encode()).hexdigest()[:12] + '.jpg'


def main():
    want = {s: poster(s) for s in sources()}
    os.makedirs(R + OUT, exist_ok=True)
    for f in glob.glob(R + OUT + '*'):
        if f[len(R):] not in want.values(): os.remove(f); print('removed', f[len(R):])
    for s, p in want.items():
        if os.path.exists(R + p): continue
        r = subprocess.call(['ffmpeg', '-v', 'error', '-y', '-ss', '0.05', '-i', R + s, '-frames:v', '1', '-vf', "scale='min(1600,iw)':-2", '-q:v', '4', R + p])
        print('banner picture', 'made' if r == 0 and os.path.exists(R + p) else 'not made', 'for', s)


if __name__ == '__main__':
    main()
