"""Makes the banner blur permanent for the live site, without touching the original video.

In the editor the blur is done by the browser (live, non-destructive). When "Make the blur
permanent" is on, Publish runs this once: it writes a blurred copy of the video and of the
banner photo to media/baked/, named after the original and the blur value. build.py then uses
the copy (no work for the visitor's phone). Change the blur or the video and a new copy is made;
the old one is removed. The original file is never changed.
Run by hand:  python tools/hero_bake.py
"""
import hashlib, json, os, subprocess, sys, glob

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
BAKED = 'media/baked/'
CSS_PX = 26            # the browser blur at 1.0, in screen pixels (site.css)
SCREEN_W = 1440        # a typical banner width on a computer


def _videos():
    try: return json.load(open(R + 'content/sections/videos.json', encoding='utf8'))
    except Exception: return {}


def banner():
    """the banner settings, with an edited video ("edit:<id>") turned into its file"""
    try: tb = json.load(open(R + 'content/sections/top_banner.json', encoding='utf8'))
    except Exception: return {}
    v = str(tb.get('video') or '').strip()
    if v.startswith('edit:'):
        sys.path.insert(0, R + 'tools'); import video_edit
        tb['video'] = video_edit.resolve(v, _videos().get('edits') or {}, R)
    return tb


def blur_of(tb):
    try: return max(0.0, min(1.0, float(tb.get('blur') or 0)))
    except (TypeError, ValueError): return 0.0


def key(path, blur):
    """the same original + the same blur -> the same name"""
    h = hashlib.md5()
    with open(R + path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    h.update(('%.2f' % blur).encode())
    return h.hexdigest()[:12]


def wanted(tb=None):
    """(video copy, photo copy) the live site should use, or None when the browser blurs"""
    tb = banner() if tb is None else tb
    blur, vid = blur_of(tb), (tb.get('video') or '').lstrip('/')
    # a list of banner videos (random / by holiday): the browser blurs whichever one plays
    if ((_videos().get('lists') or {}).get('hero') or {}).get('mode') in ('random', 'order', 'fixed'): return None
    if not tb.get('blur_bake') or blur <= 0 or not vid or vid.startswith('http') or not os.path.exists(R + vid): return None
    k = key(vid, blur)
    return BAKED + 'hero-%s.mp4' % k, BAKED + 'hero-%s.jpg' % k


def sigma_for(w, blur):
    return max(0.5, CSS_PX * blur * w / SCREEN_W)


def main():
    tb = banner(); want = wanted(tb)
    os.makedirs(R + BAKED, exist_ok=True)
    keep = set(want or ())
    for f in glob.glob(R + BAKED + 'hero-*'):
        if f[len(R):] not in keep: os.remove(f); print('removed', f[len(R):])
    if not want: print('banner blur: done by the browser'); return
    vout, pout = want; blur = blur_of(tb); vid = tb['video'].lstrip('/')
    if os.path.exists(R + vout) and os.path.exists(R + pout): print('banner blur: already made', vout); return
    try:
        w = int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', R + vid]).decode().split()[0])
    except Exception as e:
        print('banner blur: cannot read the video, the browser keeps blurring it', e); return
    w2 = min(w, 1280); s = sigma_for(w2, blur)
    # a blurred picture needs few details: 1280 wide is plenty, and the file gets much smaller
    vf = 'scale=%d:-2,gblur=sigma=%.1f' % (w2, s)
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', R + vid, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', R + vout]
    if subprocess.call(cmd) != 0 or not os.path.exists(R + vout):
        print('banner blur: ffmpeg failed, the browser keeps blurring it'); return
    photo = (tb.get('photo') or 'images/hero.jpg').lstrip('/')
    if os.path.exists(R + photo):
        try:
            from PIL import Image, ImageFilter, ImageOps
            im = ImageOps.exif_transpose(Image.open(R + photo)).convert('RGB'); im.thumbnail((1600, 1600))
            im.filter(ImageFilter.GaussianBlur(CSS_PX * blur * im.width / SCREEN_W)).save(R + pout, 'JPEG', quality=80, optimize=True, progressive=True)
        except Exception as e: print('banner photo not blurred:', e)
    if not os.path.exists(R + pout):   # no photo: the first frame of the blurred video
        subprocess.call(['ffmpeg', '-v', 'error', '-y', '-i', R + vout, '-frames:v', '1', '-q:v', '4', R + pout])
    print('banner blur: made', vout, '%.1f MB' % (os.path.getsize(R + vout) / 1e6))


if __name__ == '__main__':
    main()
