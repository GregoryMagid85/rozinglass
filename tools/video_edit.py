"""Edited videos for the site, made at Publish. The originals are never changed.

An edit is a recipe kept in content/sections/videos.json under "edits" (made in the editor's
video editor). Anywhere a video can go, "edit:<id>" means "this edit". At Publish this tool
makes the finished file once, as media/edits/<id>-<hash>.mp4; change the recipe or a clip and
a new file is made and the old one removed. Until the file exists the site shows the first clip.

A recipe:
  {"name": "Hero, shorter",
   "size": "16:9" | "9:16" | "1:1" | "4:5" | "source",   "fit": "cover" | "contain",
   "clips": [{"src": "images/media/a.mp4", "in": 0, "out": 12.5}],      out 0 = to the end
             a clip may also have its own "fit" (cover | contain | fill | blur), "fx"/"fy" (0-100, the point kept in view)
             and, with blur, "inner" (0.3-1: how big the whole clip is in the frame)
   "xfade": 0.6,                                 cross dissolve between clips, seconds
   "fade_in": 0.5, "fade_out": 1,                picture (and sound) fades, seconds
   "sound": "keep" | "mute", "vol": 1,           the clips' own sound
   "crf": 22,                                    picture quality, 18 (best, bigger) to 32 (smaller); a muted banner can use 26
   "sound_file": true,                           also save the sound alone as .m4a
   "music": {"src": "media/music/x.mp3", "vol": 0.6, "start": 0, "fade_in": 1, "fade_out": 2},
   "overlays": [{"src": "images/logo.png", "x": 50, "y": 50, "size": 30,
                 "t0": 2, "t1": 6, "anim": "none" | "fade" | "scale", "dur": 0.8}]}
x/y = the overlay's centre in % of the picture, size = its width in % of the picture.

Run by hand:  python tools/video_edit.py
"""
import glob, hashlib, json, os, re, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = 'media/edits/'
SIZES = {'16:9': (1280, 720), '9:16': (720, 1280), '1:1': (1080, 1080), '4:5': (864, 1080)}
FPS = 30


def num(v, d=0.0, lo=None, hi=None):
    try: v = float(v)
    except (TypeError, ValueError): v = d
    if lo is not None: v = max(lo, v)
    if hi is not None: v = min(hi, v)
    return v


def _fingerprint(src, root):
    """a quick stamp of a file (size + its first and last MB), or the link itself"""
    p = root + src.lstrip('/')
    if src.startswith('http') or not os.path.exists(p): return src
    h = hashlib.md5(str(os.path.getsize(p)).encode())
    with open(p, 'rb') as f:
        h.update(f.read(1 << 20))
        if os.path.getsize(p) > 2 << 20: f.seek(-(1 << 20), 2); h.update(f.read())
    return h.hexdigest()


def target(eid, ed, root=R):
    """the finished file this recipe makes (it may not be made yet)"""
    srcs = [c.get('src', '') for c in ed.get('clips') or []] + [(ed.get('music') or {}).get('src', '')] + [o.get('src', '') for o in ed.get('overlays') or []]
    h = hashlib.md5(json.dumps(ed, sort_keys=True).encode())
    for s in srcs:
        if s: h.update(_fingerprint(str(s), root).encode())
    return OUT + '%s-%s.mp4' % (eid, h.hexdigest()[:10])


def resolve(src, edits, root=R):
    """'edit:<id>' -> the finished file if it is made, else its first clip; anything else unchanged"""
    if not src.startswith('edit:'): return src
    ed = (edits or {}).get(src[5:])
    if not ed or not ed.get('clips'): return ''
    t = target(src[5:], ed, root)
    if os.path.exists(root + t): return t
    return str(ed['clips'][0].get('src') or '').strip()


def probe(path):
    try:
        o = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', path]))
        v = [s for s in o.get('streams', []) if s.get('codec_type') == 'video']
        return {'dur': float(o['format'].get('duration') or 0), 'audio': any(s.get('codec_type') == 'audio' for s in o['streams']),
                'w': v[0].get('width') if v else None, 'h': v[0].get('height') if v else None}
    except Exception as e:
        print('  cannot read', path, e); return None


def src_path(s):
    s = str(s or '').strip()
    return s if s.startswith('http') else R + s.lstrip('/')


MUSIC = 'media/music/'


def local_music(src):
    """music chosen by a link (free music library) is downloaded into the site once, then used from there"""
    if not str(src).startswith('http'): return src
    import urllib.request
    ext = (re.search(r'\.(mp3|m4a|ogg|wav|flac|aac)(\?|$)', src, re.I) or [None, 'mp3'])[1].lower()
    p = MUSIC + hashlib.md5(src.encode()).hexdigest()[:12] + '.' + ext
    if not os.path.exists(R + p):
        os.makedirs(R + MUSIC, exist_ok=True)
        try:
            req = urllib.request.Request(src, headers={'User-Agent': 'rozinglass.com publisher'})
            with urllib.request.urlopen(req, timeout=60) as r, open(R + p, 'wb') as f: f.write(r.read())
            print('  music stored in the site:', p)
        except Exception as e:
            print('  music could not be downloaded, using the link:', e); return src
    return p


def render(eid, ed, out):
    clips = [c for c in ed.get('clips') or [] if str(c.get('src') or '').strip()]
    info = [probe(src_path(c['src'])) for c in clips]
    if not clips or any(i is None for i in info): return False
    if ed.get('size') in SIZES: W, H = SIZES[ed['size']]
    else:   # the first clip's own shape, at most 1280 wide, even numbers
        W = min(1280, info[0]['w'] or 1280); H = int(round(W * (info[0]['h'] or 720) / (info[0]['w'] or 1280) / 2)) * 2; W = W // 2 * 2
    cover = ed.get('fit', 'cover') != 'contain'
    keep = ed.get('sound', 'keep') != 'mute'
    xf = num(ed.get('xfade'), 0, 0, 3)
    args, f, n = [], [], 0
    durs = []
    for i, (c, inf) in enumerate(zip(clips, info)):
        a = num(c.get('in'), 0, 0, inf['dur']); b = num(c.get('out'), 0, 0, inf['dur']) or inf['dur']
        if b <= a + 0.2: b = inf['dur']
        durs.append(b - a)
        args += ['-i', src_path(c['src'])]
        z = num(ed.get('zoom'), 1, 1, 2); ZW, ZH = int(W * z) // 2 * 2, int(H * z) // 2 * 2
        # each clip may have its own framing: "fit" (cover | contain | fill | blur) and, for cover, the point kept in view
        # (fx / fy, 0-100 %, as in the banner). "blur" = the whole clip in the middle, a blurred copy of it filling the frame.
        cfit = c.get('fit') or ed.get('fit', 'cover')
        ccover = cfit not in ('contain', 'blur')
        fx, fy = num(c.get('fx'), 50, 0, 100) / 100, num(c.get('fy'), 50, 0, 100) / 100
        # a small clip made bigger: first a light clean-up of compression noise, then a sharp (lanczos) resize and a gentle sharpen
        up = (inf['w'] or W) * 1.15 < ZW and (inf['h'] or H) * 1.15 < ZH * (1 if ccover else 2)
        pre = 'hqdn3d=1.5:1.5:4:4,' if up else ''
        post = ',unsharp=5:5:0.55:5:5:0' if up else ''
        crop = ',crop=%d:%d:(iw-%d)*%.3f:(ih-%d)*%.3f' % (W, H, W, fx, H, fy)                             # the zoom keeps the chosen point
        head = '[%d:v]trim=start=%.3f:end=%.3f,setpts=PTS-STARTPTS' % (i, a, b)
        tail = 'fps=%d,setsar=1,format=yuv420p[v%d]' % (FPS, i)
        if cfit == 'blur':
            f.append(head + ',split[bg%d][fg%d]' % (i, i))
            f.append('[bg%d]scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,boxblur=40:3,eq=brightness=-0.16:saturation=1.2[bb%d]' % (i, W // 2 * 2, H // 2 * 2, W, H, i))
            k = num(c.get('inner'), 1, 0.3, 1)                                          # how big the whole clip is in the frame
            IW, IH = int(ZW * k) // 2 * 2, int(ZH * k) // 2 * 2
            f.append('[fg%d]%sscale=%d:%d:force_original_aspect_ratio=decrease:flags=lanczos%s[ff%d]' % (i, pre, IW, IH, post, i))
            f.append('[bb%d][ff%d]overlay=(W-w)/2:(H-h)/2,%s' % (i, i, tail))
        else:
            if cfit == 'fill': fit = pre + 'scale=%d:%d:flags=lanczos' % (ZW, ZH)                                  # stretched to the frame
            elif ccover: fit = pre + 'scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos' % (ZW, ZH)
            else: fit = pre + 'scale=%d:%d:force_original_aspect_ratio=decrease:flags=lanczos,pad=%d:%d:(ow-iw)/2:(oh-ih)/2:black' % (ZW, ZH, ZW, ZH)
            fit += crop + post
            f.append(head + ',' + fit + ',' + tail)
        if keep:
            if inf['audio']:
                f.append('[%d:a]atrim=start=%.3f:end=%.3f,asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo[a%d]' % (i, a, b, i))
            else:
                f.append('anullsrc=r=44100:cl=stereo,atrim=duration=%.3f[a%d]' % (b - a, i))
    n = len(clips)
    xf = min([xf] + [d / 2 for d in durs])
    # join the clips: a cross dissolve when asked, else straight cuts
    v, a = '[v0]', '[a0]' if keep else None
    total = durs[0]
    for i in range(1, n):
        if xf > 0.05:
            f.append('%s[v%d]xfade=transition=fade:duration=%.3f:offset=%.3f[vx%d]' % (v, i, xf, total - xf, i))
            if keep: f.append('%s[a%d]acrossfade=d=%.3f[ax%d]' % (a, i, xf, i))
            total += durs[i] - xf
        else:
            f.append('%s[v%d]concat=n=2:v=1:a=0[vx%d]' % (v, i, i))
            if keep: f.append('%s[a%d]concat=n=2:v=0:a=1[ax%d]' % (a, i, i))
            total += durs[i]
        v = '[vx%d]' % i
        if keep: a = '[ax%d]' % i
    fi, fo = num(ed.get('fade_in'), 0, 0, total / 2), num(ed.get('fade_out'), 0, 0, total / 2)
    vf = []
    if fi > 0: vf.append('fade=t=in:st=0:d=%.3f' % fi)
    if fo > 0: vf.append('fade=t=out:st=%.3f:d=%.3f' % (total - fo, fo))
    if vf: f.append('%s%s[vf]' % (v, ','.join(vf))); v = '[vf]'
    # pictures on top, each between its own times
    k = n
    for j, o in enumerate(ed.get('overlays') or []):
        p = src_path(o.get('src'))
        if not str(o.get('src') or '').strip() or (not p.startswith('http') and not os.path.exists(p)): continue
        args += ['-loop', '1', '-t', '%.3f' % total, '-i', p]
        t0 = num(o.get('t0'), 0, 0, total); t1 = num(o.get('t1'), 0, 0, total) or total
        if t1 <= t0: t1 = total
        ow = max(2, int(W * num(o.get('size'), 30, 1, 100) / 100) // 2 * 2)
        dur = num(o.get('dur'), 0.8, 0.1, 5); anim = o.get('anim', 'none')
        chain = 'format=rgba'
        if anim == 'scale':   # grows from small to full size, then stays
            chain += ",scale=w='max(2,%d*min(1,0.15+0.85*max(0,t-%.3f)/%.3f))':h=-1:eval=frame" % (ow, t0, dur)
        else:
            chain += ',scale=%d:-1' % ow
        if anim in ('fade', 'scale'):
            chain += ',fade=t=in:st=%.3f:d=%.3f:alpha=1,fade=t=out:st=%.3f:d=%.3f:alpha=1' % (t0, min(dur, (t1 - t0) / 2), max(t0, t1 - min(dur, (t1 - t0) / 2)), min(dur, (t1 - t0) / 2))
        opv = num(o.get('op'), 1, 0, 1)
        if opv < 0.999: chain += ',colorchannelmixer=aa=%.3f' % opv
        f.append('[%d:v]%s[o%d]' % (k, chain, j))
        x = num(o.get('x'), 50, 0, 100) / 100; y = num(o.get('y'), 50, 0, 100) / 100
        f.append("%s[o%d]overlay=x='%.4f*W-w/2':y='%.4f*H-h/2':enable='between(t,%.3f,%.3f)':eval=frame[vo%d]" % (v, j, x, y, t0, t1, j))
        v = '[vo%d]' % j; k += 1
    # sound: the clips' own sound and/or music, with fades
    m = dict(ed.get('music') or {})
    if m.get('src'): m['src'] = local_music(m['src'])
    afs = []
    if keep:
        f.append('%svolume=%.2f[ak]' % (a, num(ed.get('vol'), 1, 0, 2))); afs.append('[ak]')
    if str(m.get('src') or '').strip() and (m['src'].startswith('http') or os.path.exists(src_path(m['src']))):
        args += ['-stream_loop', '-1', '-ss', '%.3f' % num(m.get('start'), 0, 0), '-i', src_path(m['src'])]
        mfi, mfo = num(m.get('fade_in'), 0, 0, total / 2), num(m.get('fade_out'), 0, 0, total / 2)
        ch = '[%d:a]atrim=duration=%.3f,asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,volume=%.2f' % (k, total, num(m.get('vol'), 0.6, 0, 2))
        if mfi > 0: ch += ',afade=t=in:st=0:d=%.3f' % mfi
        if mfo > 0: ch += ',afade=t=out:st=%.3f:d=%.3f' % (total - mfo, mfo)
        f.append(ch + '[am]'); afs.append('[am]'); k += 1
    amap = None
    if afs:
        if len(afs) == 2: f.append('%s%samix=inputs=2:duration=first:normalize=0[amx]' % tuple(afs)); amap = '[amx]'
        else: amap = afs[0]
        af = []
        if fi > 0: af.append('afade=t=in:st=0:d=%.3f' % fi)
        if fo > 0: af.append('afade=t=out:st=%.3f:d=%.3f' % (total - fo, fo))
        if af: f.append('%s%s[af]' % (amap, ','.join(af))); amap = '[af]'
    cmd = ['ffmpeg', '-v', 'error', '-y'] + args + ['-filter_complex', ';'.join(f), '-map', v]
    cmd += (['-map', amap, '-c:a', 'aac', '-b:a', '128k'] if amap else ['-an'])
    cmd += ['-t', '%.3f' % total, '-c:v', 'libx264', '-preset', 'slow', '-crf', '%d' % int(num(ed.get('crf'), 22, 18, 32)), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', R + out]
    if subprocess.call(cmd) != 0 or not os.path.exists(R + out):
        print('  ffmpeg failed for', eid); print(' '.join(cmd)); return False
    if ed.get('sound_file') and amap:
        subprocess.call(['ffmpeg', '-v', 'error', '-y', '-i', R + out, '-vn', '-c:a', 'copy', R + out[:-4] + '.m4a'])
    print('  made', out, '%.1f s, %.1f MB' % (total, os.path.getsize(R + out) / 1e6))
    return True


def main():
    try: edits = json.load(open(R + 'content/sections/videos.json', encoding='utf8')).get('edits') or {}
    except Exception: edits = {}
    os.makedirs(R + OUT, exist_ok=True)
    want = {eid: target(eid, ed) for eid, ed in edits.items() if ed.get('clips')}
    # the version from the publish before stays one more publish: a visitor whose page was loaded just before
    # Publish (or a page kept in the browser's cache) still asks for it, and it must not be missing
    LAST = R + OUT + 'last.json'
    try: last = json.load(open(LAST, encoding='utf8'))
    except Exception: last = {}
    prev = {v for v in last.values() if isinstance(v, str) and v not in want.values()}
    keep = set(want.values()) | prev
    keep |= {t[:-4] + '.m4a' for t in keep} | {OUT + 'last.json'}
    for p in glob.glob(R + OUT + '*'):
        if p[len(R):] not in keep: os.remove(p); print('removed', p[len(R):])
    if last != want: json.dump(want, open(LAST, 'w', encoding='utf8'), indent=1, sort_keys=True)
    for eid, t in want.items():
        if os.path.exists(R + t): print('edit', eid, 'already made'); continue
        print('edit', eid, '…'); render(eid, edits[eid], t)


if __name__ == '__main__':
    main()
