"""Run on Publish. Checks the top-banner video and makes a small moving preview (GIF) of it,
so the admin panel shows what the video really is."""
import json, os, subprocess, hashlib
import shutil, sys
if not shutil.which('ffprobe') or not shutil.which('ffmpeg'):
    print('ffmpeg is not installed here: video check skipped, nothing changed'); sys.exit(0)
R = os.path.dirname(os.path.abspath(__file__)) + '/'
P = R + 'content/sections/top_banner.json'
d = json.load(open(P, encoding='utf8'))
video = (d.get('video') or '').lstrip('/')
# an edited video ("edit:<id>") is checked through its finished file, or its first clip until that is made
if video.startswith('edit:'):
    sys.path.insert(0, R + 'tools'); import video_edit
    try: video = video_edit.resolve(video, (json.load(open(R + 'content/sections/videos.json', encoding='utf8')).get('edits') or {}), R).lstrip('/')
    except Exception: pass
before = json.dumps(d, sort_keys=True)
if video.startswith('http'):
    d['video_check'] = '✓ A link to a video'; d['video_preview'] = ''
elif not video:
    d['video_check'] = 'No video: the banner shows the photo.'; d['video_preview'] = ''
elif not os.path.exists(R + video):
    d['video_check'] = '⚠ The video file was not found: ' + video; d['video_preview'] = ''
else:
    sig = hashlib.md5(open(R + video, 'rb').read()).hexdigest()[:10]
    gif = 'images/media/previews/%s-%s.gif' % (os.path.splitext(os.path.basename(video))[0], sig)
    try:
        info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,codec_name:format=duration',
                                                    '-of', 'json', R + video], timeout=60))
        st = (info.get('streams') or [None])[0]
        if not st: raise ValueError('no picture in this file')
        if float(info.get('format', {}).get('duration') or 0) < 0.5: raise ValueError('it is a still picture, not a moving video')
        secs = float(info.get('format', {}).get('duration') or 0)
        d['video_check'] = '✓ Real video: %d×%d, %.0f seconds (%s).' % (st['width'], st['height'], secs, st.get('codec_name', ''))
        if not os.path.exists(R + gif):
            os.makedirs(os.path.dirname(R + gif), exist_ok=True)
            for old in os.listdir(os.path.dirname(R + gif)):
                if old.startswith(os.path.splitext(os.path.basename(video))[0] + '-'): os.remove(os.path.join(os.path.dirname(R + gif), old))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-t', '4', '-i', R + video, '-vf', 'fps=5,scale=320:-2:flags=lanczos', '-loop', '0', R + gif], check=True, timeout=180)
        d['video_preview'] = gif
    except Exception as e:
        d['video_check'] = '⚠ This file is not a playable video (%s). The banner shows the photo instead.' % str(e)[:80]
        d['video_preview'] = ''
if json.dumps(d, sort_keys=True) != before:
    open(P, 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
print(d['video_check'])
