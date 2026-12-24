"""Builds the finished website into the _site folder from:
     index.template.html + chat-markup.html  (layout)
     content/*.json                          (everything the admin panel edits)
   Output: English at /, Hebrew at /he/, Russian at /ru/, extra pages at /<page>/,
   optimized photos, sitemap.xml. Run:  python3 build.py
"""
import re, json, html, os, shutil, glob, colorsys, datetime
R = os.path.dirname(os.path.abspath(__file__)) + '/'
OUT = R + '_site/'
SITE = 'https://www.rozinglass.com/'
LANGS = ['en', 'he', 'ru']

def load(p): return json.load(open(R + p, encoding='utf8'))
S = load('content/settings.json')
# Hebrew and Russian: content/translations/<file>.json (one per page, section or piece)
TRX = {}
for f in glob.glob(R + 'content/translations/*.json'):
    src = 'content/' + os.path.splitext(os.path.basename(f))[0].replace('--', '/') + '.json'
    for it in json.load(open(f, encoding='utf8')).get('items') or []:
        TRX[(src, it.get('id'))] = it
def trl(file, tid, l, en):
    v = (TRX.get((file, tid)) or {}).get(l) if l != 'en' else None
    return (v or en or '').strip()
# a line of Education & Experience is known by its English words (so a fixed translation follows the line when lines move)
def cvid(text):
    h = 0x811c9dc5
    for b in ' '.join(str(text or '').split()).encode('utf8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return 'cv:%08x' % h
CV_FILE = 'content/sections/education_and_experience.json'
CV_NOW = {'he': 'היום', 'ru': 'н. в.'}
def cv_row(i, l):
    y, t = str(i.get('year') if i.get('year') is not None else ''), i.get('text') or ''
    if l != 'en':
        y = re.sub(r'(?i)\b(now|present|today)\b', CV_NOW[l], y)
        if l == 'he' and y and not re.search('[\u0590-\u05ff]', y): y = '\u2066' + y + '\u2069'   # keep 2005–2010 in reading order on a right-to-left page
        t = trl(CV_FILE, cvid(t), l, t)
    return y, t
# each section of the site has its own file in content/sections (same order as the admin panel)
SEC = {os.path.splitext(os.path.basename(f))[0]: json.load(open(f, encoding='utf8')) for f in sorted(glob.glob(R + 'content/sections/*.json'))}
TEXTS = {k: v.get('texts') or {} for k, v in SEC.items()}
ed = SEC.get('education_and_experience', {})
CV = {k: ed.get(k) or [] for k in ['education', 'work', 'exhibitions', 'awards']}
show = lambda k: SEC.get(k, {}).get('show', True) is not False
S['contact'] = SEC.get('contact', {}).get('details') or {}
_tb = SEC.get('top_banner', {})
# ---------- videos: edited videos (made at Publish by tools/video_edit.py) and lists (random / by holiday) ----------
import importlib.util as _ilu2
_vs = _ilu2.spec_from_file_location('video_edit', R + 'tools/video_edit.py'); VE = _ilu2.module_from_spec(_vs); _vs.loader.exec_module(VE)
VIDS = SEC.get('videos', {})
def vres(src):
    """'edit:<id>' -> the finished edit (or, until it is made, its first clip); anything else as it is"""
    return VE.resolve(str(src or '').strip(), VIDS.get('edits') or {}, R)
_tb['video'] = vres(_tb.get('video'))
def vview(o):
    """how a banner video sits in the banner, set in the editor and never changing the video file:
    fx / fy = the point kept in view (0-100 %, across / up-down), zoom 0.5-3 (below 1 = smaller, a blurred picture around it).
    Older "focus" words (top, upper...) still work."""
    out = {}
    def num(k, lo, hi):
        x = o.get(k)
        return max(lo, min(hi, float(x))) if isinstance(x, (int, float)) and not isinstance(x, bool) else None
    y = num('fy', 0, 100)
    if y is None: y = {'top': 0, 'upper': 25, 'lower': 75, 'bottom': 100}.get(o.get('focus'))
    if y is not None and y != 50: out['y'] = '%g%%' % round(y, 1)
    x = num('fx', 0, 100)
    if x is not None and x != 50: out['x'] = '%g%%' % round(x, 1)
    z = num('zoom', 0.5, 3)
    if z is not None and abs(z - 1) > 0.001: zr = round(z, 2); out['z'] = int(zr) if zr == int(zr) else zr
    return out


def vlist(k):
    L = (VIDS.get('lists') or {}).get(k) or {}
    _fy = {'top': '0%', 'upper': '25%', 'lower': '75%', 'bottom': '100%'}
    items = [dict({'n': str(i.get('name') or '').strip() or 'Video %d' % (n + 1), 's': vres(i.get('src'))}, **({'o': 1} if i.get('off') else {}), **({'w': vres(i['wide'])} if str(i.get('wide') or '').strip() else {}), **vview(i)) for n, i in enumerate(L.get('items') or []) if str(i.get('src') or '').strip()]
    rules = [dict({'o': r.get('occasion') or '', 'f': str(r.get('from') or '')[:10], 't': str(r.get('to') or '')[:10], 'i': str(r.get('item') or '')}, **({'b': int(r['before'])} if str(r.get('before', '')).strip().isdigit() else {})) for r in (L.get('rules') or []) if r.get('item')]
    # m: main (list off) | random | order | fixed;  mo: the main video is left out of the shuffle;  pl: one after another;  snd: with sound (chat)
    return {'m': L.get('mode') if L.get('mode') in ('random', 'order', 'fixed') else 'main', 'x': str(L.get('fixed') or ''), 'items': items, 'rules': rules,
            'mo': 1 if L.get('main_off') else 0, 'pl': 1 if L.get('playlist') else 0, 'snd': 0 if L.get('sound') is False else 1}
S['design'].update(hero_image=_tb.get('photo'), hero_video=_tb.get('video') if (_tb.get('video') and (str(_tb['video']).startswith('http') or not str(_tb.get('video_check', '')).startswith('⚠'))) else None, statement_image=vres(SEC.get('artist_statement', {}).get('photo')) or None)
S['sections'] = {'statement': show('artist_statement'), 'gallery': show('gallery'), 'shop': show('shop'), 'custom': show('custom_pieces'), 'experience': show('education_and_experience'), 'contact': show('contact')}
_ga = SEC.get('gallery', {})
S['gallery'] = {'first_count': _ga.get('first_count'), 'carousel_seconds': _ga.get('carousel_seconds'), 'new_badges': _ga.get('new_badges'), 'gap': _ga.get('gap'), 'inset': _ga.get('inset'), 'outline': _ga.get('outline'), 'outline_color': _ga.get('outline_color'), 'zoom': _ga.get('zoom')}
def coll(folder):
    items = []
    for f in sorted(glob.glob(R + 'content/%s/**/*.json' % folder, recursive=True)):
        d = json.load(open(f, encoding='utf8')); d['_slug'] = os.path.splitext(os.path.basename(f))[0]; d['_file'] = os.path.relpath(f, R)
        for i, blk in enumerate(d.get('sections') or []):
            if isinstance(blk, dict): blk['_file'], blk['_prefix'] = d['_file'], 'sections/%d/' % i
        sub = os.path.basename(os.path.dirname(f))
        if folder == 'gallery' and not d.get('category') and sub in ('blown', 'sculpted'): d['category'] = sub
        if not d.get('hidden'): items.append(d)
    return sorted(items, key=lambda d: (d.get('order') if isinstance(d.get('order'), (int, float)) else 999, d['_slug']))
def fl(d, name, l):
    en = d.get('%s_en' % name) or ''
    return trl(d.get('_file'), d.get('_prefix', '') + name, l, en) if d.get('_file') else en.strip()
ORDER = load('content/order.json') if os.path.exists(R + 'content/order.json') else {}
def arrange(items, folder):
    """the drag-and-drop order from the panel; pieces not in that list go at the end"""
    lst = [re.sub(r'^/', '', (p.get('piece') or '') if isinstance(p, dict) else (p or '')) for p in ORDER.get(folder) or []]
    pos = {}
    for i, p in enumerate(lst):   # entries are piece names (or file paths)
        pos.setdefault(p.strip().lower(), i); pos.setdefault(os.path.splitext(os.path.basename(p))[0], i)
    return sorted(items, key=lambda d: (pos.get(fl(d, 'title', 'en').lower(), pos.get(d['_slug'], 10000)), d.get('order') if isinstance(d.get('order'), (int, float)) else 999))
GALLERY, SHOP, PAGES = arrange(coll('gallery'), 'gallery'), arrange(coll('shop'), 'shop'), arrange(coll('pages'), 'pages')
# ---------- stories: content/stories/*.json (the Stories screen in the editor). Only the ones switched on are built; STORIES_PREVIEW=1 builds all (to look at drafts) ----------
_sts = _ilu2.spec_from_file_location('story_tools', R + 'tools/story_tools.py'); ST = _ilu2.module_from_spec(_sts); _sts.loader.exec_module(ST)
_STSEC = SEC.get('stories', {})
STORIES = sorted([d for d in coll('stories') if d.get('published') is True or os.environ.get('STORIES_PREVIEW')], key=lambda d: str(d.get('date') or ''), reverse=True) if _STSEC.get('show', True) is not False else []
SPAGES = [dict(d, _slug='stories/' + d['_slug'], _story=d['_slug'], sections=[{'type': 'story', '_file': d['_file'], '_prefix': '', 'body_en': d.get('body_en')}]) for d in STORIES]
if STORIES: SPAGES.insert(0, {'_slug': 'stories', '_list': True, '_file': 'content/sections/stories.json', 'title_en': _STSEC.get('texts', {}).get('st_title', 'Stories'), 'sections': [{'type': 'storylist'}]})
TX = {l: {} for l in LANGS}
for name, sec in SEC.items():
    for k, en in (sec.get('texts') or {}).items():
        en = en.get('en', '') if isinstance(en, dict) else (en or '')
        TX['en'][k] = en
        for l in ('he', 'ru'): TX[l][k] = trl('content/sections/%s.json' % name, k, l, en)
def tl(obj, l):
    obj = obj or {}
    return (obj.get(l) or obj.get('en') or '').strip()

# ---------- output folder ----------
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT + 'images')
for f in ['site.css', 'chat.css', 'site.js', 'chat.js', 'occasions.js', 'favicon.ico', 'robots.txt']:
    shutil.copy(R + f, OUT + f)
for f in glob.glob(R + 'images/*'):
    if os.path.isfile(f): shutil.copy(f, OUT + 'images/')
# small sounds: the glass "cling" when a piece goes in the cart, and the editor's interface sounds (Kenney, CC0)
shutil.copytree(R + 'sfx', OUT + 'sfx', dirs_exist_ok=True)

# ---------- photos: every photo gets a sharp version (max 1600px) and a small one (560px) ----------
try:
    from PIL import Image, ImageOps
except ImportError:
    Image = None
KEYS = {}
def photo(path):
    """content path like 'images/uploads/IMG_2041.jpg' -> key used by the site ('uploads-img_2041')"""
    if not path: return ''
    path = path.lstrip('/')
    if path in KEYS: return KEYS[path]
    rel = re.sub(r'^images/(media/)?', '', os.path.splitext(path)[0])
    key = re.sub(r'[^a-z0-9]+', '-', rel.lower()).strip('-')
    KEYS[path] = key
    src = R + path
    big, sm = OUT + 'images/%s.jpg' % key, OUT + 'images/%s-sm.jpg' % key
    if Image and os.path.exists(src):
        im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
        for size, dst, q in [(1600, big, 84), (560, sm, 80)]:
            c = im.copy(); c.thumbnail((size, size * 2), Image.LANCZOS); c.save(dst, 'JPEG', quality=q, optimize=True, progressive=True)
    elif os.path.exists(src):
        shutil.copy(src, big)
        smsrc = os.path.splitext(src)[0] + '-sm.jpg'
        shutil.copy(smsrc if os.path.exists(smsrc) else src, sm)
    else:
        print('  ! missing photo', path)
    return key

# ---------- logo and browser-tab icon (Header and footer section) ----------
_hf = SEC.get('menu_and_footer', {})
_logo = (_hf.get('logo') or '').lstrip('/')
if _logo and os.path.exists(R + _logo) and Image:
    im = ImageOps.exif_transpose(Image.open(R + _logo)).convert('RGBA'); im.thumbnail((600, 136)); im.save(OUT + 'images/logo.png')
# the chat's round photo (Settings -> Chat assistant -> Photo): a square crop replaces images/olga.jpg
_cph = (SEC.get('chat_assistant', {}).get('photo') or '').lstrip('/')
if _cph and os.path.exists(R + _cph) and Image:
    _im = ImageOps.fit(ImageOps.exif_transpose(Image.open(R + _cph)).convert('RGB'), (240, 240), Image.LANCZOS, centering=(0.5, 0.35)); _im.save(OUT + 'images/olga.jpg', quality=88)
# the voice agent (Settings -> Chat assistant -> Voice): an ElevenLabs agent id replaces the one in chat.js
_agent = ((S.get('chat') or {}).get('agent') or '').strip()
if re.fullmatch(r'agent_[A-Za-z0-9]{10,60}', _agent):
    _cj = open(OUT + 'chat.js', encoding='utf8').read()
    open(OUT + 'chat.js', 'w', encoding='utf8').write(re.sub(r"const AGENT = '[^']*';", "const AGENT = '%s';" % _agent, _cj, count=1))
_fav = (_hf.get('favicon') or '').lstrip('/')
DEFAULT_FAV = 'images/media/favicon.png'
if _fav and _fav != DEFAULT_FAV and os.path.exists(R + _fav) and Image:
    src = ImageOps.exif_transpose(Image.open(R + _fav)).convert('RGBA')
    side = max(src.size); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(src, ((side - src.width) // 2, (side - src.height) // 2))
    for n in (16, 32, 48, 180, 192, 512): sq.resize((n, n), Image.LANCZOS).save(OUT + 'images/favicon-%d.png' % n)
    sq.resize((180, 180), Image.LANCZOS).save(OUT + 'images/apple-touch-icon.png')
    sq.save(OUT + 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])

# ---------- data for the page scripts ----------
gallery = [{'title': fl(g, 'title', 'en'), 'cat': g.get('category', 'blown'), 'images': [photo(p) for p in g.get('images') or [] if p], 'featured': bool(g.get('featured')), 'new': bool(g.get('new'))} for g in GALLERY]
gallery = [g for g in gallery if g['images']]
products = []
for p in SHOP:
    imgs = [photo(x) for x in p.get('images') or [] if x]
    price = p.get('price')
    products.append({'id': p['_slug'], 'title': fl(p, 'title', 'en'), 'price': price if isinstance(price, (int, float)) and price > 0 else None,
                     'image': imgs[0] if imgs else '', 'paypal': (p.get('paypal') or '').strip(), 'status': p.get('status') or 'soon',
                     'desc': [fl(p, 'description', l) for l in LANGS] if fl(p, 'description', 'en') else None})
# shop settings (editor > Store > settings): hide "coming soon" pieces; the "talk to Olga" pop-up; PayPal for the whole cart
_sh = SEC.get('shop', {})
if _sh.get('show_soon') is False: products = [p for p in products if (p['status'] == 'available' and p['price']) or p['status'] == 'sold']
_pp = str(_sh.get('paypal') or '').strip()
shop_ui = {'popup': _sh.get('talk_popup') is not False, 'pay': _pp.split('@') if '@' in _pp else re.sub(r'^.*paypal\.me/', '', _pp, flags=re.I).strip('/ ')}
titles = {}
for g in GALLERY + SHOP:
    if fl(g, 'title', 'en'): titles[fl(g, 'title', 'en')] = [fl(g, 'title', 'he'), fl(g, 'title', 'ru')]
# kind words (testimonials): only those marked "show" with the client's consent; stars stay private (never stored here)
def review(r):
    return {'n': str(r.get('name') or '').strip(), 'a': str(r.get('about') or '').strip(), 'p': str(r.get('place') or '').strip(), 'q': str(r.get('quote') or '').strip(),
            'f': str(r.get('full') or '').strip(), 'lang': r.get('lang') if r.get('lang') in ('en', 'he', 'ru') else '', 'ph': photo(r.get('photo')) if r.get('photo') else '',
            'sh': photo(r.get('shot')) if r.get('shot') else '', 's': str(r.get('source') or ''), 'd': str(r.get('date') or '')[:7]}
_rvs = [r for r in (SEC.get('testimonials', {}).get('items') or []) if r.get('show') and r.get('consent') and str(r.get('quote') or '').strip()]
reviews = [review(r) for r in sorted(_rvs, key=lambda r: 0 if r.get('featured') else 1)]
c = S['contact']
data = {'phone': c['phone'], 'whatsapp': re.sub(r'\D', '', c['whatsapp']), 'email': c['email'].split('@'),
        'instagram': c['instagram'], 'facebook': c['facebook'], 'youtube': c['youtube'],
        'first_count': int(S['gallery'].get('first_count') or 8), 'new_badges': S['gallery'].get('new_badges') is not False, 'carousel_seconds': float(S['gallery'].get('carousel_seconds') or 4.2), 'gallery_gap': float(S['gallery'].get('gap') if S['gallery'].get('gap') is not None else 20), 'gallery_inset': float(S['gallery'].get('inset') if S['gallery'].get('inset') is not None else 8), 'gallery_outline': S['gallery'].get('outline') is not False, 'gallery_outline_color': str(S['gallery'].get('outline_color') or '#d9a441'), 'gallery_zoom': S['gallery'].get('zoom') is not False,
        'gallery': gallery, 'products': products, 'reviews': reviews, 'sfx': 0 if (S.get('sounds') or {}).get('site') is False else 1, 'cling_volume': max(0, min(1, float((S.get('sounds') or {}).get('cling_volume', 0.45)))), 'a11y': dict({'show': SEC.get('accessibility', {}).get('show') is not False, 'side': 'right' if SEC.get('accessibility', {}).get('side') == 'right' else 'left', 'pos': 'middle' if SEC.get('accessibility', {}).get('pos') == 'middle' else 'corner'}, **({'away': 1} if SEC.get('accessibility', {}).get('away') is True else {})), 'video': vres(SEC.get('chat_assistant', {}).get('video')), 'videos': {'hero': vlist('hero'), 'chat': vlist('chat')}, 'shop_ui': shop_ui, 'chat_ui': {'icon': str((S.get('chat') or {}).get('voice_icon') or 'wave'), 'color': str((S.get('chat') or {}).get('icon_color') or 'theme')}, 'gallery_outline_color': str(_ga.get('outline_color') or '#d9a441')}
# banner pictures taken from the videos at Publish (tools/posters.py): shown while each banner video loads
_ps = _ilu2.spec_from_file_location('posters', R + 'tools/posters.py'); PS = _ilu2.module_from_spec(_ps); _ps.loader.exec_module(PS)
data['posters'] = {}
for _s in [str(S['design'].get('hero_video') or '').lstrip('/')] + [i['s'].lstrip('/') for i in data['videos']['hero']['items']]:
    if _s and not _s.startswith('http') and os.path.exists(R + _s):
        _p = PS.poster(_s)
        if os.path.exists(R + _p):
            data['posters'][_s] = _p; os.makedirs(os.path.dirname(OUT + _p), exist_ok=True); shutil.copy(R + _p, OUT + _p)
if _tb.get('photo_mode') != 'own' and data['posters'].get(str(S['design'].get('hero_video') or '').lstrip('/')):
    S['design']['hero_image'] = data['posters'][str(S['design']['hero_video']).lstrip('/')]
# the picture next to the statement: one or more photos; with "shuffle" each visit (or every few seconds) shows another.
# The photo effects (edge feather, the reveal) belong to the place, so they apply to every photo.
_st = SEC.get('artist_statement', {}) or {}
_stp = [str(x).strip().lstrip('/') for x in [_st.get('photo')] + list(_st.get('photos') or []) if str(x or '').strip()]
_stp = [x for x in _stp if not re.search(r'\.(mp4|webm|mov|m4v)(\?|$)', x, re.I) and not x.startswith('edit:')]
try: _sts = max(0, min(60, int(float(_st.get('photo_seconds') or 0))))
except (TypeError, ValueError): _sts = 0
data['statement'] = {'photos': _stp if _stp and _stp[0] == str(_st.get('photo') or '').strip().lstrip('/') else [], 'shuffle': 1 if _st.get('photo_shuffle') and len(_stp) > 1 else 0, 'sec': _sts}
open(OUT + 'content.js', 'w', encoding='utf8').write('window.RG = ' + json.dumps(data, ensure_ascii=False) + ';\n')
open(OUT + 'i18n.js', 'w', encoding='utf8').write('window.RG_T = ' + json.dumps(TX, ensure_ascii=False) + ';\nwindow.RG_TITLES = ' + json.dumps(titles, ensure_ascii=False) + ';\nwindow.RG_CV = ' + json.dumps({l: [[list(cv_row(i, l)) for i in CV.get(k) or []] for k in ['education', 'work', 'exhibitions', 'awards']] for l in LANGS}, ensure_ascii=False) + ';\n')

# ---------- layout ----------
e = lambda x: html.escape(x or '', quote=True)
# short texts may have bold, italic, underline and strikethrough (made in the editor); everything else is shown as written
rich = lambda x: re.sub(r'&lt;(/?)(b|i|u|s)&gt;', r'<\1\2>', e(x))
plain = lambda x: re.sub(r'</?(b|i|u|s)>', '', x or '')
tpl = open(R + 'index.template.html', encoding='utf8').read().replace('{{CHAT_MARKUP}}', open(R + 'chat-markup.html', encoding='utf8').read())
# contact details
tel = '+' + data['whatsapp']
tpl = tpl.replace('tel:+972546437772', 'tel:' + tel).replace('+972-54-643-7772', e(c['phone']))
tpl = tpl.replace('https://www.instagram.com/olga_rozin/', e(c['instagram'])).replace('https://www.facebook.com/olga.rozin.5', e(c['facebook'])).replace('https://youtu.be/Et8KFwQmsZY', e(c['youtube']))
tpl = tpl.replace('https://wa.me/972546437772', 'https://wa.me/' + data['whatsapp'])
# hero and statement photo
d = S['design']
hero_img = (d.get('hero_image') or 'images/hero.jpg').lstrip('/')
tpl = tpl.replace('images/hero.jpg', e(hero_img))
if d.get('hero_video'): tpl = tpl.replace('images/hero.mp4', e(d['hero_video'].lstrip('/')))
else: tpl = re.sub(r'<video [^>]*>.*?</video>', '', tpl, count=1, flags=re.S)
if d.get('statement_image'): tpl = tpl.replace('images/olga-at-work.jpg', e(d['statement_image'].lstrip('/')))
statement_feather = str(SEC.get('artist_statement', {}).get('photo_feather', 0))
if re.fullmatch(r'[0-9]{1,3}', statement_feather) and int(statement_feather):
    tpl = tpl.replace('<figure class="rv rv-img">', '<figure class="rv rv-img feathered" style="--statement-feather:%d%%">' % min(24, int(statement_feather)), 1)
# the statement picture can also be a video (an upload, a link or an edited video): it plays silently, in a loop
if re.search(r'\.(mp4|webm|mov|m4v)(\?|$)', str(d.get('statement_image') or ''), re.I):
    tpl = re.sub(r'<img src="([^"]*)" data-t-alt="st_img" alt="([^"]*)" loading="lazy">', lambda m: '<video src="%s" data-t-alt="st_img" alt="%s" role="img" aria-label="%s" autoplay muted loop playsinline preload="metadata"></video>' % (m.group(1), m.group(2), m.group(2)), tpl, count=1)
# a list of banner videos is on: the page does not start loading (or showing the picture of) the main video;
# the site picks the video first, then shows that video's own picture and plays it
if data['videos']['hero']['m'] != 'main' and d.get('hero_video'):
    tpl = re.sub(r'<video ([^>]*?)poster="[^"]*"([^>]*)><source src="([^"]*)" type="video/mp4"></video>', r'<video \1\2 data-main="\3"></video>', tpl, count=1)
    tpl = tpl.replace('<section class="hero" style="background-image:url(%s)' % e(hero_img), '<section class="hero" style="', 1)   # data-pick is added below, after the style
# banner blur (0 = sharp, 1 = fully blurred), applied by the browser so the video itself can stay sharp
try: _hb = max(0.0, min(1.0, float(_tb.get('blur') or 0)))
except (TypeError, ValueError): _hb = 0.0
# "Make the blur permanent": a blurred copy made at Publish (tools/hero_bake.py) replaces the browser blur
import importlib.util as _ilu
_spec = _ilu.spec_from_file_location('hero_bake', R + 'tools/hero_bake.py'); _hbk = _ilu.module_from_spec(_spec); _spec.loader.exec_module(_hbk)
_baked = _hbk.wanted(_tb)
if _baked and os.path.exists(R + _baked[0]):
    for _f in _baked:
        if os.path.exists(R + _f): os.makedirs(os.path.dirname(OUT + _f), exist_ok=True); shutil.copy(R + _f, OUT + _f)
    tpl = re.sub(r'(<video [^>]*?)poster="[^"]*"', r'\1poster="%s"' % _baked[1], tpl, count=1).replace('src="%s"' % e((d.get('hero_video') or '').lstrip('/')), 'src="%s"' % _baked[0], 1)
    tpl = tpl.replace('<section class="hero" style="background-image:url(%s)' % e(hero_img), '<section class="hero" style="background-image:url(%s)' % _baked[1], 1)
    _hb = 0.0
# the main banner video's place in the banner: the point kept in view and its zoom (the file itself is not changed)
_vv = vview(_tb)
_hf = {'contain': 'contain', 'stretch': 'fill'}.get(_tb.get('fit'))   # fill (crop), the whole video, or stretched
_hst = ('--hfit:%s;' % _hf if _hf else '') + ''.join('--h%s:%s;' % (k, _vv[k]) for k in ('x', 'y', 'z') if k in _vv)
if _hst: tpl = tpl.replace('<section class="hero" style="', '<section class="hero" style="%s' % _hst, 1)
# non-destructive hero image treatment: the source media stays untouched; the browser applies contrast and vignette layers
try: _hv = max(0.0, min(1.0, float(_tb.get('vignette') if _tb.get('vignette') is not None else .35)))
except (TypeError, ValueError): _hv = .35
try: _hc = max(0.5, min(1.5, float(_tb.get('contrast') if _tb.get('contrast') is not None else .5) + .5))
except (TypeError, ValueError): _hc = 1.25
_hvc = str(_tb.get('vignette_color') or '#000000')
if not re.fullmatch(r'#[0-9a-fA-F]{6}', _hvc): _hvc = '#000000'
try: _hg = max(0.0, min(1.0, float(_tb.get('glass') if _tb.get('glass') is not None else 0)))
except (TypeError, ValueError): _hg = 0.0
try: _hl = max(0.0, min(1.0, float(_tb.get('liquid') if _tb.get('liquid') is not None else 0)))
except (TypeError, ValueError): _hl = 0.0
_liquid_attr = ' data-hero-liquid' if _hl > 0 else ''
tpl = tpl.replace('<section class="hero" style="', '<section class="hero" data-hero-fx%s style="--hero-vignette:%g;--hero-vignette-color:%s;--hero-contrast:%g;--hero-glass:%g;--hero-liquid:%g;--hero-image:url(%s);background-image:none;' % (_liquid_attr, _hv, _hvc, _hc, _hg, _hl, e(hero_img)), 1)
# a logo over every banner video (the same place, size and see-through for all of them)
_wm = _tb.get('wm') or {}
if _wm.get('on'):
    def _n(k, dflt, lo, hi):
        try: return max(lo, min(hi, float(_wm.get(k, dflt))))
        except (TypeError, ValueError): return dflt
    _wsrc = str(_wm.get('src') or SEC.get('menu_and_footer', {}).get('logo') or 'images/logo.png').lstrip('/')
    if os.path.exists(R + _wsrc): os.makedirs(os.path.dirname(OUT + _wsrc), exist_ok=True); shutil.copy(R + _wsrc, OUT + _wsrc)
    tpl = tpl.replace('<div class="t">', '<img class="hero-wm" src="%s" alt="" aria-hidden="true" style="left:%g%%;top:%g%%;width:%g%%;opacity:%g">\n    <div class="t">' % (e(_wsrc), _n('x', 88, 0, 100), _n('y', 86, 0, 100), _n('size', 10, 2, 60), _n('op', 0.8, 0, 1)), 1)
if _hb > 0: tpl = tpl.replace('<section class="hero" style="', '<section class="hero" data-blur style="--hb:%s;' % ('%g' % round(_hb, 2)), 1)
if _tb.get('name_line') is False: tpl = tpl.replace('<section class="hero"', '<section class="hero" data-noline', 1)   # no line under the name
if _tb.get('title_line') is True: tpl = tpl.replace('<section class="hero"', '<section class="hero" data-tline', 1)   # a drawn line under the title
if _vv.get('z', 1) < 1: tpl = tpl.replace('<section class="hero"', '<section class="hero" data-zo', 1)
# (added last: the lines above add to style="..." right after class="hero")
if data['videos']['hero']['m'] != 'main' and d.get('hero_video'): tpl = tpl.replace('<section class="hero"', '<section class="hero" data-pick', 1)   # zoomed out: a blurred picture fills around the video
# how the banner title and the name arrive (letter animations), and how long after the title the name starts
_KA = ('blur', 'type', 'drop', 'wave', 'zoom', 'fade', 'none')
_ta, _na = _tb.get('title_anim'), _tb.get('name_anim')
tpl = tpl.replace('<h1 class="kin"', '<h1 class="kin%s"' % (' ka-' + _ta if _ta in _KA else ''), 1)
tpl = tpl.replace('<div class="sub" data-t="hero_name">', '<div class="sub kin%s" style="--ko:%ss" data-t="hero_name">' % (' ka-' + _na if _na in _KA else '', {'together': '.1', 'after': '1.3'}.get(_tb.get('name_delay'), '.7')), 1)
for p in [hero_img, d.get('hero_video'), d.get('statement_image')] + data['statement']['photos'][1:]:
    if p and os.path.exists(R + p.lstrip('/')):
        dst = OUT + p.lstrip('/'); os.makedirs(os.path.dirname(dst), exist_ok=True)
        if Image and dst.lower().endswith(('.jpg', '.jpeg')):
            im = ImageOps.exif_transpose(Image.open(R + p.lstrip('/'))).convert('RGB'); im.thumbnail((2000, 2000)); im.save(dst, 'JPEG', quality=82, optimize=True, progressive=True)
        else: shutil.copy(R + p.lstrip('/'), dst)
# education & experience
CV_KEYS = ['education', 'work', 'exhibitions', 'awards']
def cvlist(items, l): return '<ul>' + ''.join('<li><b>%s</b><span>%s</span></li>' % tuple(e(x) for x in cv_row(i, l)) for i in items or []) + '</ul>'
def cv_lang(s, l):
    """the four lists in this language, and the CV download in this language"""
    parts = iter([cvlist(CV.get(k), l) for k in CV_KEYS])
    s = re.sub(r'<div class="acc-body" dir="ltr"><ul>.*?</ul>', lambda m: '<div class="acc-body" dir="%s">' % ('rtl' if l == 'he' else 'ltr') + next(parts), s, flags=re.S)
    return s.replace('href="cv/olga-rozin-cv-en.pdf" download="Olga-Rozin-CV.pdf"', 'href="cv/olga-rozin-cv-%s.pdf" download="Olga-Rozin-CV%s.pdf"' % (l, '' if l == 'en' else '-' + l.upper()), 1)
# design: colors, fonts, hidden sections
# the small drawn icons above the headings (Design -> Animations & lines -> Icons)
def icon_css(mode, speed):
    dur = {'slow': 2.4, 'fast': .6}.get(speed, 1.2)
    base = '.js .si path{stroke-dashoffset:0!important;transition:none!important}'
    show = '.js .in .si,.js .rv.in.si{transform:none;opacity:1}'
    css = {'fade': base + '.js .si{opacity:0;transition:opacity %ss ease}' % dur + show,
           'pop': base + '.js .si{transform:scale(.2);opacity:0;transition:transform %ss cubic-bezier(.34,1.56,.64,1),opacity %ss ease}' % (dur, dur * .6) + show,
           'spin': base + '.js .si{transform:rotate(-200deg) scale(.4);opacity:0;transition:transform %ss cubic-bezier(.22,.61,.36,1),opacity %ss ease}' % (dur, dur * .6) + show,
           'drop': base + '.js .si{transform:translateY(-40px);opacity:0;transition:transform %ss cubic-bezier(.34,1.56,.64,1),opacity %ss ease}' % (dur, dur * .5) + show,
           'none': base + '.js .rv-stagger .ic{transform:none!important;transition:none!important}'}.get(mode)
    if css is None and speed in ('slow', 'fast'): css = '.js .si path{transition-duration:%ss!important}' % {'slow': 3, 'fast': .7}[speed]
    return '@media (prefers-reduced-motion:no-preference){%s}' % css if css else ''
def darker(hx, f=.8):
    hx = hx.lstrip('#'); r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, li, s = colorsys.rgb_to_hls(r, g, b); r, g, b = colorsys.hls_to_rgb(h, li * f, s)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))
def lighter(hx, k=.45):   # the accent for dark mode: the same hue, lighter, so it reads on black
    hx = hx.lstrip('#'); r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, li, s = colorsys.rgb_to_hls(r, g, b); r, g, b = colorsys.hls_to_rgb(h, li + (1 - li) * k, s)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))
def tone(hx, shift=0, bg=None):
    """a main color made lighter or darker (shift: -40..40, Design > Colors), and, when bg is given, nudged until it
    reads well on that background (contrast 4.5:1 against white for light mode, black for dark mode)"""
    hx = hx.lstrip('#'); r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, li, s = colorsys.rgb_to_hls(r, g, b)
    li0 = li = min(1.0, max(0.0, li + shift / 100.0)) if shift else li
    def lum(l):
        c = colorsys.hls_to_rgb(h, l, s)
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in (int(v * 255) / 255 for v in c)]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    if bg in ('white', 'black'):
        for _ in range(60):
            L = lum(li)
            ok = (1.05 / (L + 0.05) >= 4.5) if bg == 'white' else ((L + 0.05) / 0.05 >= 4.5)
            if ok: break
            li = max(0.0, li - 0.02) if bg == 'white' else min(1.0, li + 0.02)
    if li == li0: return '#' + hx.lower()   # unchanged: the colour exactly as chosen
    r, g, b = colorsys.hls_to_rgb(h, li, s)
    return '#%02x%02x%02x' % tuple(int(x * 255 + 0.5) for x in (r, g, b))
def color(v, dflt):
    """a #code, or a palette picture named like glass-teal--37718d.png"""
    m = re.search(r'#?([0-9a-fA-F]{6})(?:\.png)?$', v or '')
    return '#' + m.group(1).lower() if m else dflt
accent, hl = color(d.get('accent'), '#37718d'), color(d.get('highlight'), '#e8742a')
FONTS = {'Oswald': 'Oswald:wght@400;500;600', 'Playfair Display': 'Playfair+Display:wght@400;600', 'Cormorant Garamond': 'Cormorant+Garamond:wght@400;600',
         'Montserrat': 'Montserrat:wght@400;500;600', 'Raleway': 'Raleway:wght@400;500;600', 'Josefin Sans': 'Josefin+Sans:wght@400;600',
         'Open Sans': 'Open+Sans:wght@400;600;700', 'Lato': 'Lato:wght@400;700', 'Nunito Sans': 'Nunito+Sans:wght@400;600;700', 'Lora': 'Lora:wght@400;600', 'Source Sans 3': 'Source+Sans+3:wght@400;600;700'}
hf, bf = d.get('heading_font') if d.get('heading_font') in FONTS else 'Oswald', d.get('body_font') if d.get('body_font') in FONTS else 'Open Sans'
fonts = 'https://fonts.googleapis.com/css2?family=%s&family=%s&family=Heebo:wght@400;500;700&display=swap' % (FONTS[hf], FONTS[bf])
tpl = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?[^"]*">', '<link rel="stylesheet" href="%s">' % fonts, tpl, count=1)
# light and dark mode each get their own main color: its own choice (or, for dark, a lighter version of the light one),
# made lighter or darker by its slider, and, if "keep it readable" is on, nudged until it reads on white / on black
def _num(v):
    try: return max(-40, min(40, int(round(float(v)))))
    except (TypeError, ValueError): return 0
_auto = d.get('readable') is not False
_light = tone(accent, _num(d.get('tone_light')), 'white' if _auto else None) if (_num(d.get('tone_light')) or _auto) else accent
_night = tone(color(d.get('accent_dark'), '') or lighter(accent), _num(d.get('tone_dark')), 'black' if _auto else None)
style = ':root{--teal:%s;--teal-dark:%s;--teal-night:%s;--hl:%s;--head:"%s","Arial Narrow",Arial,sans-serif;--body:"%s",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' % (_light, darker(_light), _night, hl, hf, bf)
if d.get('heading_line') is False: style += '.title h2::after{display:none}'
style += icon_css(d.get('icon_anim'), d.get('icon_speed'))   # no short line under the section headings
tpl = tpl.replace('<link rel="stylesheet" href="chat.css">', '<link rel="stylesheet" href="chat.css">\n<style id="rg-design">%s</style>' % style, 1)

META = {
  'en': ('Olga Rozin – Art In Glass | Hand-blown glass, Ramat Gan', 'Hand-blown and hot-sculpted art glass by Olga Rozin, Bezalel-trained glass artist. One-of-a-kind pieces and custom commissions from her studio in Ramat Gan, Israel.', 'en_US'),
  'he': ('אולגה רוזין – אמנות בזכוכית | זכוכית מנופחת בעבודת יד, רמת גן', 'אמנות זכוכית בניפוח ובפיסול חם מאת אולגה רוזין, בוגרת בצלאל. עבודות יחידות במינן והזמנות אישיות – מתנות, יודאיקה, תאורה – מהסטודיו ברמת גן.', 'he_IL'),
  'ru': ('Ольга Розин – Искусство в стекле | Выдувное стекло ручной работы, Рамат-Ган', 'Художественное выдувное стекло и горячая скульптура Ольги Розин, выпускницы «Бецалеля». Уникальные работы и изделия на заказ из студии в Рамат-Гане, Израиль.', 'ru_RU'),
}
def home_meta(l):
    """the home page's title and description for Google and for sharing: built from the banner's own words, so a new
    banner title shows up everywhere by itself (name – banner title | the line from Settings > Google & sharing)"""
    t = TX[l]; clean = lambda x: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', str(x or ''))).strip()
    name, art, tag = clean(t.get('hero_name')) or 'Olga Rozin', clean(t.get('hero_title')), clean(t.get('seo_tag'))
    # the description: the words from Settings > Google & sharing; left empty, it is written by itself at every Publish
    # from the artist statement (about 155 letters, ending on a whole word)
    auto = clean(' '.join(str(t.get(k) or '') for k in ('st_p1a', 'st_link', 'st_p1b', 'st_p2')))
    if len(auto) > 158: auto = auto[:155].rsplit(' ', 1)[0].rstrip(',;:–-') + '…'
    return name + (' – ' + art if art else '') + (' | ' + tag if tag else ''), clean(t.get('seo_desc')) or auto or META[l][1], art
OG_IMG = (S['design'].get('hero_image') or '') if re.search(r'\.(jpe?g|png|webp)$', str(S['design'].get('hero_image') or ''), re.I) else ''
def path(l, slug=''): return ('' if l == 'en' else l + '/') + (slug + '/' if slug else '')
def url(l, slug=''): return SITE + path(l, slug)
person = {"@context": "https://schema.org", "@type": "Person", "name": "Olga Rozin", "alternateName": ["אולגה רוזין", "Ольга Розин"], "jobTitle": "Glass artist", "url": SITE,
          "image": SITE + "images/olga.jpg", "alumniOf": {"@type": "CollegeOrUniversity", "name": "Bezalel Academy of Arts and Design"},
          "worksFor": {"@type": "LocalBusiness", "name": "Olga Rozin Glass"}, "sameAs": [c['instagram'], c['facebook']] + ([c['youtube']] if re.search(r'youtube\.com/(@|channel/)', c.get('youtube') or '') else [])}
# Hidden from Google and other search engines until launch day (content/settings.json -> launch.visible_to_search_engines)
LAUNCHED = bool(json.load(open(R + 'content/settings.json', encoding='utf8')).get('launch', {}).get('visible_to_search_engines'))
# a big picture next to the result in Google, when the site is open to it
NOINDEX = ('<meta name="robots" content="max-image-preview:large">\n' if LAUNCHED else '<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">\n') + '<script>if(!/(^|\\.)rozinglass\\.com$/.test(location.hostname)){var m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m)}</script>\n'

# ---------- pages are built from blocks ----------
# the sections of the layout, cut out of the template so a page can use them in any order
BLOCK_IDS = {'banner': 'hero', 'statement': 'statement', 'gallery': 'gallery', 'shop': 'shop', 'custom': 'custom', 'newsletter': 'newsletter', 'reviews': 'reviews', 'experience': 'experience', 'contact': 'contact'}
main_html = re.search(r'<main id="top">(.*?)</main>', tpl, re.S).group(1)
BLOCKS = {}
for m in re.finditer(r'\n  <section (?:class="hero"|id="(\w+)")[^>]*>.*?\n  </section>', main_html, re.S):
    BLOCKS['hero' if m.group(1) is None else m.group(1)] = m.group(0)
STUBS = {'hero': '<div class="hero"><div class="t"></div></div>',
         'gallery': '<div id="grid"></div><div><button id="grid-more"></button></div><div id="viewport"><div id="track"></div></div><div id="dots"></div><button id="car-prev"></button><button id="car-next"></button>',
         'shop': '<div id="products"></div>'}
HOME = next((p for p in PAGES if p['_slug'] == 'home'), None)
LIVE = [p for p in PAGES if p.get('published', True) is not False and (p.get('sections') or p['_slug'] == 'home')]
def slug_of(p): return '' if p is HOME else p['_slug']
WHERE = {}   # section -> the page it is on (first one wins), for the menu links
for p in LIVE:
    for blk in p.get('sections') or []:
        WHERE.setdefault(blk.get('type'), slug_of(p))

ANI_IN = ('fade', 'zoom', 'left', 'right', 'high', 'blur', 'flip', 'bounce', 'spin', 'none')
ANI_HOVER = ('lift', 'zoom', 'glow', 'tilt')
ANI_TEXT = ('type', 'drop', 'wave', 'zoom', 'none')
MOTION_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css'   # Animate.css (MIT), the motion library
ANI_DEF = S['design'].get('anim') or {}   # the whole site (Design -> Animations); a section can choose its own
def animate(x, blk):
    """how a section appears, how its photos react to the mouse and how heading letters arrive (chosen in the editor)"""
    g = lambda k: blk.get('anim_' + k) or ANI_DEF.get(k)
    cls = (['ani-' + g('in')] if g('in') in ANI_IN else []) + (['hov-' + g('hover')] if g('hover') in ANI_HOVER else []) + (['kin-' + g('text')] if g('text') in ANI_TEXT else [])
    mo = ''.join(' data-motion%s="%s"' % (a, re.sub(r'[^A-Za-z]', '', g(k))) for a, k in (('', 'motion'), ('-hover', 'motion_hover'), ('-speed', 'motion_speed')) if g(k))
    if mo: x = x.replace('<section', '<section' + mo, 1)
    return re.sub(r'<section\b([^>]*?) class="([^"]*)"', lambda m: '<section%s class="%s %s"' % (m.group(1), m.group(2), ' '.join(cls)), x, count=1) if cls else x
# links chosen in the editor for a text that is a link or a button (content/sections/<name>.json -> "links")
LINKS = {}
for _n, _sec in SEC.items():
    for _k, _v in (_sec.get('links') or {}).items():
        if isinstance(_v, dict) and _v.get('type'): LINKS[_k] = _v
def relink(s, l, path):
    def one(m):
        tag, attrs, txt = m.group(1), m.group(2), m.group(3)
        k = re.search(r'data-t="(\w+)"', attrs).group(1)
        lk = LINKS.get(k)
        if not lk: return m.group(0)
        attrs = re.sub(r'\s(?:href|target|rel|type|data-video|data-voice|data-chat-key|data-chat)(?=[\s=]|$)(?:="[^"]*")?', '', attrs)
        t, v = lk.get('type'), str(lk.get('value') or '').strip()
        if t == 'video': new = ' href="#" data-video' + ('="%s"' % e(v) if v else '')
        elif t == 'voice': new = ' href="#" data-voice'
        elif t == 'chat': new = ' href="#" data-chat="%s"' % e(v)
        elif t == 'section': new = ' href="#%s"' % e(re.sub(r'[^\w-]', '', v) or 'top')
        elif t == 'page': new = ' href="%s"' % e(path(l, '' if v == 'home' else re.sub(r'[^\w-]', '', v)) or './')
        elif t == 'whatsapp': new = ' href="https://wa.me/%s" target="_blank" rel="noopener"' % re.sub(r'\D', '', v)
        elif t == 'phone': new = ' href="tel:+%s"' % re.sub(r'\D', '', v)
        elif t == 'url': new = ' href="%s" target="_blank" rel="noopener"' % e(v if re.match(r'^https?://', v) else 'https://' + v)
        else: return m.group(0)
        return '<a%s%s>%s</a>' % (new, attrs, txt)
    return re.sub(r'<(a|button)\b([^>]*\sdata-t="\w+"[^>]*)>([^<]*)</\1>', one, s)

def ptitle(p, l):
    return TX[l].get('st_title') or 'Stories' if p.get('_list') else fl(p, 'title', l)
def sdate(d):
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', str(d.get('date') or ''))
    return '%s.%s.%s' % (m.group(3), m.group(2), m.group(1)) if m else ''
def story_audio(d, l):
    """the English audio of a story, when it has been made"""
    a = (d.get('audio') or {}).get('en')
    return a if (l == 'en' and a and os.path.exists(R + 'media/stories/%s/en.mp3' % (d.get('_story') or d['_slug']))) else None
def story_html(d, l):
    t = TX[l]; au = story_audio(d, l)
    title, body = fl(d, 'title', l), re.sub(r'(src|href)="/', r'\1="', fl(d, 'body', l))
    n = 0
    if au: title_h, n = ST.wrap_words(title); body, n = ST.wrap_words(body, n)
    else: title_h = e(title)
    meta = ' · '.join(x for x in [sdate(d), '%d %s' % (ST.minutes(d), t.get('st_min', 'min read'))] if x)
    tools = ('<div class="story-tools"><button type="button" class="story-play" data-listen="%s" data-pause="%s">%s</button><span class="story-voice">%s</span></div>' %
             (e(t.get('st_listen', 'Listen')), e(t.get('st_pause', 'Pause')), e(t.get('st_listen', 'Listen')), e(t.get('st_voice', '')))) if au else ''
    attrs = ' data-audio="media/stories/%s/en.mp3" data-words="media/stories/%s/en.json" data-n="%d"' % (d.get('_story') or d['_slug'], d.get('_story') or d['_slug'], n) if au else ''
    return ('\n  <section class="sec sec-story"><div class="wrap"><article class="story"%s><p class="story-meta">%s</p><h1 class="story-title">%s</h1>%s'
            '<div class="prose story-body">%s</div><p class="story-fine">%s</p><p class="story-back"><a href="%s">%s</a></p></article></div></section>' %
            (attrs, e(meta), title_h, tools, body, e(t.get('st_true', '')), path(l, 'stories') or './', e(t.get('st_back', 'All stories'))))
def storylist_html(l):
    t = TX[l]
    cards = ''.join('<a class="story-card" href="%s"><span class="story-card-meta">%s</span><span class="story-card-title">%s</span><span class="story-card-teaser">%s</span></a>' %
                    (path(l, 'stories/' + d['_slug']), e(' · '.join(x for x in [sdate(d), '%d %s' % (ST.minutes(d), t.get('st_min', 'min read'))] + (['\u266a'] if story_audio(d, l) else []) if x)),
                     e(fl(d, 'title', l)), e(fl(d, 'teaser', l))) for d in STORIES)
    return '\n  <section class="sec sec-stories"><div class="wrap"><p class="story-intro">%s</p><div class="story-list">%s</div></div></section>' % (e(t.get('st_intro', '')), cards or '<p>%s</p>' % e(t.get('st_empty', '')))

def assemble(p, l):
    parts, used, n = [], set(), 0
    for blk in p.get('sections') or []:
        t = blk.get('type')
        if blk.get('hidden'): continue
        if t == 'text':
            body = re.sub(r'(src|href)="/', r'\1="', fl(blk, 'body', l))
            head = '<div class="title rv"><h2 class="kin">%s</h2></div>' % e(fl(blk, 'heading', l)) if fl(blk, 'heading', l) else ''
            parts.append('\n  <section class="sec sec-text"><div class="wrap">%s<div class="prose rv">%s</div></div></section>' % (head, body))
        elif t == 'story': parts.append(story_html(p, l))
        elif t == 'storylist': parts.append(storylist_html(l))
        elif t in BLOCK_IDS and BLOCK_IDS[t] in BLOCKS and BLOCK_IDS[t] not in used:
            used.add(BLOCK_IDS[t]); parts.append(BLOCKS[BLOCK_IDS[t]])
        else: continue
        parts[-1] = animate(parts[-1], blk)
    # a heading for pages that don't start with the banner or a section title
    if p is not HOME and (p.get('sections') or [{}])[0].get('type') not in ('banner', 'story'):
        parts.insert(0, '\n  <section class="sec page-head"><div class="wrap"><div class="title rv"><h2 class="kin">%s</h2></div></div></section>' % e(ptitle(p, l)))
    # alternate the light grey background like the original layout
    out = []
    for x in parts:
        if x.startswith('\n  <section class="hero') or 'page-head' in x: out.append(x); continue
        cls = 'sec alt' if n % 2 else 'sec'
        x = re.sub(r'class="sec(?: alt)?', 'class="' + cls, x, count=1) if 'sec-custom' not in x else x
        if 'sec-custom' not in x: n += 1
        out.append(x)
    stubs = ''.join(v for k, v in STUBS.items() if k not in used)
    return '<main id="top"%s>%s\n%s</main>' % ('' if p is HOME else ' class="subpage"', ''.join(out), '<div hidden id="rg-stubs">%s</div>' % stubs if stubs else '')

def theme(s):
    """light or dark: the visitor's own choice (the sun/moon button next to the cart), else the default chosen in the editor
    (Design > Light & dark). The choice is set before the page shows, so it never flashes the wrong colours."""
    th = S.get('theme') or {}
    d = th.get('default') if th.get('default') in ('light', 'dark', 'auto') else 'auto'
    on = th.get('toggle') is not False
    if not on: s = re.sub(r'\s*<button class="ib theme-btn".*?</button>', '', s, count=1, flags=re.S)
    js = ('<script>window.RG_THEME={t:%d,d:"%s"};(function(){var m="%s";try{var t=%s;if(t==="light"||t==="dark")m=t}catch(e){}'
          'if(m==="auto"){var h=new Date().getHours();m=h>=7&&h<18?"light":"dark"}document.documentElement.setAttribute("data-theme",m)})();</script>') % (
          1 if on else 0, d, d, 'localStorage.getItem("rg-theme")' if on else 'null')
    return s.replace('<head>', '<head>\n' + js, 1)


def custom_code(s, home):
    """your own code (editor > Settings > Custom code): added to every page, or only the home page, at the end of <head>
    or of <body>. Each piece can be switched off; nothing else on the site changes, so removing it puts the site back as it was."""
    for c in (SEC.get('custom_code', {}).get('snippets') or []):
        code = str(c.get('code') or '').strip()
        if c.get('on') is False or not code or (c.get('pages') == 'home' and not home): continue
        mark = '<!-- custom code: %s -->\n' % re.sub(r'-{2,}|[<>]', '', str(c.get('name') or 'code'))[:60]
        if c.get('where') == 'head': s = s.replace('</head>', mark + code + '\n</head>', 1)
        else:
            i = s.rfind('</body>')
            if i >= 0: s = s[:i] + mark + code + '\n' + s[i:]
    return s


def page(p, l):
    slug = slug_of(p)
    s, dt = tpl, TX[l]
    depth = (0 if l == 'en' else 1) + (slug.count('/') + 1 if slug else 0)
    title = home_meta(l)[0] if p is HOME else ptitle(p, l) + ' – ' + ('אולגה רוזין' if l == 'he' else 'Ольга Розин' if l == 'ru' else 'Olga Rozin')
    seo = p.get('seo') if isinstance(p.get('seo'), dict) else {}
    if p is not HOME and l == 'en' and str(seo.get('title') or '').strip(): title = str(seo['title']).strip()   # a page's own Google title (Pages > the page > Google)
    s = re.sub(r'<main id="top">.*?</main>', lambda m: assemble(p, l), s, count=1, flags=re.S)
    s = cv_lang(s, l)
    if 'data-motion' in s: s = s.replace('</head>', '<link rel="stylesheet" href="%s">\n</head>' % MOTION_CSS, 1)   # the motion library, only when used
    text = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', ''.join(fl(b, 'body', l) for b in p.get('sections') or []))).strip()
    desc = home_meta(l)[1] if p is HOME or not text else text[:155]
    if p.get('_story') and fl(p, 'teaser', l): desc = fl(p, 'teaser', l)[:155]
    if p.get('_list') and TX[l].get('st_intro'): desc = TX[l]['st_intro'][:155]
    if p is not HOME and l == 'en' and str(seo.get('description') or '').strip(): desc = str(seo['description']).strip()
    if home_meta(l)[2]: s = s.replace('aria-label="Art In Glass"', 'aria-label="%s"' % e(home_meta(l)[2]), 1)   # the banner, named by its title
    s = s.replace('<html lang="en" translate="no">', '<html lang="%s" dir="%s" translate="no">' % (l, 'rtl' if l == 'he' else 'ltr'), 1)
    head = ('<meta name="rg-pages" content="1">\n' + ('<meta name="rg-slug" content="%s">\n' % slug if slug else '') + NOINDEX +
            ('<base href="%s">\n' % ('../' * depth) if depth else '') +
            '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n' % (e(title), e(desc), url(l, slug)) +
            ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (x, url(x, slug)) for x in LANGS) +
            '<link rel="alternate" hreflang="x-default" href="%s">\n' % url('en', slug) +
            '<meta property="og:type" content="website">\n<meta property="og:locale" content="%s">\n<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n' % (META[l][2], e(title), e(desc), url(l, slug)))
    s = re.sub(r'<title>.*?<meta property="og:url"[^>]*>\n', lambda m: head, s, count=1, flags=re.S)
    if p.get('_story'):   # how a story shows in Google
        art = {"@context": "https://schema.org", "@type": "Article", "headline": fl(p, 'title', l), "inLanguage": l, "mainEntityOfPage": url(l, slug), "author": {"@type": "Person", "name": "Olga Rozin"}, "publisher": {"@type": "Organization", "name": "Olga Rozin Glass"}}
        if re.match(r'\d{4}-\d{2}-\d{2}', str(p.get('date') or '')): art['datePublished'] = str(p['date'])[:10]
        s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(art, ensure_ascii=False).replace('</', '<\\/'), 1)
    s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(person, ensure_ascii=False), 1)
    # How the site looks in Google, made fresh at every Publish from what is on the site:
    # the site's name and logo (WebSite + LocalBusiness), and the pieces for sale with price and stock (Product).
    if p is HOME:
        _t, _d, _art = home_meta(l)
        _logo = SITE + 'images/favicon-512.png'
        _img = SITE + (OG_IMG or 'images/roger-no5.jpg').lstrip('/')
        ld = [{"@context": "https://schema.org", "@type": "WebSite", "name": _t.split(' | ')[0], "alternateName": ["Rozin Glass", "Olga Rozin Glass"], "url": url(l), "inLanguage": l},
              {"@context": "https://schema.org", "@type": "LocalBusiness", "name": "Olga Rozin Glass", "url": SITE, "logo": _logo, "image": _img, "description": _d,
               "telephone": c.get('phone') or None, "address": {"@type": "PostalAddress", "addressLocality": "Ramat Gan", "addressCountry": "IL"},
               "sameAs": [x for x in [c.get('instagram'), c.get('facebook'), c.get('youtube')] if x]}]
        for q in products:
            if not q['price'] or q['status'] not in ('available', 'sold') or not q['image']: continue
            ld.append({"@context": "https://schema.org", "@type": "Product", "name": q['title'] or 'Hand-blown glass piece', "image": SITE + q['image'].lstrip('/'),
                       "description": (q['desc'][LANGS.index(l)] if q['desc'] else '') or _d, "brand": {"@type": "Brand", "name": "Olga Rozin Glass"},
                       "offers": {"@type": "Offer", "price": q['price'], "priceCurrency": "ILS", "url": url(l) + '#shop',
                                  "availability": "https://schema.org/" + ('InStock' if q['status'] == 'available' else 'SoldOut')}})
        ld[1] = {k: v for k, v in ld[1].items() if v is not None}
        s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(ld, ensure_ascii=False).replace('</', '<\\/'), 1)
    # the picture Google and chat apps show: the banner's own picture when there is one
    if OG_IMG: s = re.sub(r'<meta property="og:image" content="[^"]*">', '<meta property="og:image" content="%s">' % (SITE + OG_IMG.lstrip('/')), s, count=1)
    # the banner and chat videos, described for Google (the words come from the editor, in this page's language)
    if p is HOME:
        vids = []
        for src, desc_k, name, thumb in [(d.get('hero_video'), 'hero_vid_desc', home_meta(l)[0], hero_img), (data.get('video'), 'ch_vid_desc', TX[l].get('ch_vid') or 'Olga at work', hero_img)]:
            src = (src or '').strip(); desc = plain(TX[l].get(desc_k, '')).strip()
            if not src or not desc or not re.search(r'\.(mp4|webm|mov)$', src, re.I): continue
            vids.append({"@context": "https://schema.org", "@type": "VideoObject", "name": plain(name), "description": desc, "thumbnailUrl": SITE + thumb.lstrip('/'),
                         "contentUrl": src if src.startswith('http') else SITE + src.lstrip('/'), "uploadDate": datetime.date.today().isoformat(), "inLanguage": l})
        if vids: s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(vids if len(vids) > 1 else vids[0], ensure_ascii=False), 1)
    s = relink(s, l, path)
    s = re.sub(r'<(\w+)([^>]*?) data-t="(\w+)"([^>]*)>([^<]*)</\1>', lambda m: '<%s%s data-t="%s"%s>%s</%s>' % (m.group(1), m.group(2), m.group(3), m.group(4), rich(dt.get(m.group(3), m.group(5))), m.group(1)), s)
    s = re.sub(r'data-t-aria="(\w+)"([^>]*?)aria-label="[^"]*"', lambda m: 'data-t-aria="%s"%saria-label="%s"' % (m.group(1), m.group(2), e(plain(dt.get(m.group(1), '')))), s)
    s = re.sub(r'data-t-alt="(\w+)"([^>]*?)alt="[^"]*"', lambda m: 'data-t-alt="%s"%salt="%s"' % (m.group(1), m.group(2), e(plain(dt.get(m.group(1), '')))), s)
    # section links in the menus go to the page that has that section, or disappear when no page has it
    def sec_link(m):
        sec = {'statement': 'statement', 'gallery': 'gallery', 'shop': 'shop', 'experience': 'experience', 'contact': 'contact'}[m.group(2)]
        if sec not in WHERE: return ''
        target = WHERE[sec]
        href = '#' + m.group(2) if target == slug else (path(l, target) or './') + '#' + m.group(2)
        return '<a href="%s"%s>' % (href, m.group(3)) + m.group(4) + '</a>'
    s = re.sub(r'<a href="(#)(statement|gallery|shop|experience|contact)"([^>]*)>(.*?)</a>', sec_link, s)
    s = re.sub(r'<li></li>', '', s)
    if slug: s = s.replace('href="#top"', 'href="%s"' % (path(l) or './'))
    if 'shop' not in WHERE: s = re.sub(r'\s*<button class="ib" type="button" id="open-cart".*?</button>', '', s, count=1, flags=re.S)
    # pages chosen for the menu
    links = ''.join('<a href="%s">%s</a>' % (path(l, slug_of(q)), e(fl(q, 'title', l))) for q in LIVE if q.get('show_in_menu') and q is not HOME)
    if STORIES and _STSEC.get('menu', True) is not False: links += '<a href="%s">%s</a>' % (path(l, 'stories'), e(TX[l].get('st_menu') or 'Stories'))
    if links:
        s = s.replace('</nav>\n    <div class="right">', links + '</nav>\n    <div class="right">', 1)
        s = re.sub(r'(<ul class="menu-list">.*?)(\n    </ul>)', lambda m: m.group(1) + ''.join('<li>%s</li>' % a for a in re.findall(r'<a [^>]*>.*?</a>', links)) + m.group(2), s, count=1, flags=re.S)
        s = re.sub(r'(<footer>\s*<nav aria-label="Footer">.*?)(</nav>)', lambda m: m.group(1) + links + m.group(2), s, count=1, flags=re.S)
    s = theme(s)
    s = custom_code(s, p is HOME)
    out = OUT + path(l, slug) + 'index.html'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8').write(s)

if HOME is None:   # safety: without a home page, use the classic layout
    HOME = {'_slug': 'home', 'title_en': 'Home', 'sections': [{'type': t} for t in BLOCK_IDS]}; LIVE.insert(0, HOME)
for l in LANGS:
    for p in LIVE + SPAGES: page(p, l)
for d in STORIES:   # the audio of a story (English) goes live with it
    for ext in ('mp3', 'json'):
        src = R + 'media/stories/%s/en.%s' % (d['_slug'], ext)
        if os.path.exists(src): os.makedirs(OUT + 'media/stories/%s/' % d['_slug'], exist_ok=True); shutil.copy(src, OUT + 'media/stories/%s/en.%s' % (d['_slug'], ext))
# videos chosen for the chat or for a link: copy them
for v in [data['video']] + [i['s'] for k in ('hero', 'chat') for i in data['videos'][k]['items']] + [str(x.get('value') or '') for x in LINKS.values() if x.get('type') == 'video']:
    v = v.lstrip('/')
    if v.startswith(('images/media/', 'media/')) and os.path.exists(R + v) and not os.path.exists(OUT + v):
        os.makedirs(os.path.dirname(OUT + v), exist_ok=True); shutil.copy(R + v, OUT + v)
# every made edit goes live, also the version from the Publish before (a page loaded just before Publish still asks for it)
for v in glob.glob(R + 'media/edits/*.mp4'):
    v = v[len(R):]
    if not os.path.exists(OUT + v): os.makedirs(os.path.dirname(OUT + v), exist_ok=True); shutil.copy(R + v, OUT + v)
# photos placed inside page texts: copy them, made smaller
for p in PAGES:
    for l in LANGS:
        for m in re.findall(r'images/media/[^"\'\s)]+', ''.join(fl(x, 'body', l) for x in p.get('sections') or [])):
            src, dst = R + m, OUT + m
            if os.path.exists(src) and not os.path.exists(dst):
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if Image and m.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                    im = ImageOps.exif_transpose(Image.open(src)); im.thumbnail((1600, 3200)); im.convert('RGB').save(dst, 'JPEG', quality=84) if m.lower().endswith(('.jpg', '.jpeg')) else im.save(dst)
                else: shutil.copy(src, dst)

# the CV as a printable page per language (cvpdf.py turns it into cv/olga-rozin-cv-<lang>.pdf on Publish)
import datetime
_MON = {'en': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
        'he': ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'],
        'ru': ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']}
_CVW = {'en': ('Updated', 'Website'), 'he': ('עודכן', 'אתר'), 'ru': ('Обновлено', 'Сайт')}
CV_CSS = """
@page { size: A4; margin: 15mm 16mm 17mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 9.6pt/1.5 BODY; color: #222; }
header { display: flex; gap: 9mm; align-items: center; padding-bottom: 7mm; margin-bottom: 6mm; border-bottom: 1px solid #e3e3e3; }
header .t { flex: 1; min-width: 0; }
header img { width: 44mm; height: 34mm; object-fit: cover; border-radius: 2px; }
h1 { font: 500 27pt/1.1 HEAD; text-transform: uppercase; letter-spacing: LS; margin: 0; color: #111; }
.art { font: 400 12.5pt/1.3 HEAD; color: ACCENT; letter-spacing: LS; margin: 3px 0 0; }
.art::after { content: ""; display: block; width: 34px; height: 2px; background: ACCENT; margin: 9px 0 10px; }
.ct { color: #555; font-size: 8.8pt; display: flex; flex-wrap: wrap; gap: 2px 14px; }
.ct b { color: #222; font-weight: 600; }
section { margin: 0 0 5mm; }
h2 { font: 500 13pt/1.2 HEAD; text-transform: uppercase; letter-spacing: LS; color: #111; margin: 0 0 1px; break-after: avoid; }
p.s { margin: 0 0 2mm; color: #6b6b6b; font-size: 8.8pt; break-after: avoid; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: grid; grid-template-columns: 21mm 1fr; gap: 4mm; padding: 1.6mm 0; border-top: 1px solid #ececec; break-inside: avoid; }
li b { color: ACCENT; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
footer { margin-top: 7mm; padding-top: 3mm; border-top: 1px solid #e3e3e3; text-align: center; font-size: 7.8pt; color: #999; }
"""
def cv_page(l):
    t = TX[l]; now = datetime.date.today()
    he = l == 'he'
    css = (CV_CSS.replace('HEAD', "'Heebo', Arial, sans-serif" if he else "'%s', Arial, sans-serif" % hf)
                 .replace('BODY', "'Heebo', 'Open Sans', Arial, sans-serif" if he else "'%s', 'Open Sans', Arial, sans-serif" % bf)
                 .replace('LS', '0' if he else '.03em').replace('ACCENT', color(d.get('accent'), '#37718d')))
    c = S.get('contact') or {}
    ig = re.sub(r'^.*instagram\.com/|/+$', '', c.get('instagram') or '')
    contact = ['%s: <b>www.rozinglass.com</b>' % _CVW[l][1]]
    if c.get('phone'): contact.append('WhatsApp: <b dir="ltr">%s</b>' % e(c['phone']))
    if ig: contact.append('Instagram: <b dir="ltr">@%s</b>' % e(ig))
    photo = (d.get('statement_image') or '').lstrip('/')
    img = '<img src="../%s" alt="">' % e(photo) if photo and os.path.exists(OUT + photo) else ''
    secs = ''
    for k, tk in zip(CV_KEYS, ['ex_edu', 'ex_work', 'ex_exh', 'ex_aw']):
        rows = CV.get(k) or []
        if not rows: continue
        sub = '<p class="s">%s</p>' % rich(t[tk + '_s']) if t.get(tk + '_s') else ''
        secs += '<section><h2>%s</h2>%s<ul>%s</ul></section>\n' % (rich(t.get(tk, '')), sub, ''.join('<li><b>%s</b><span>%s</span></li>' % tuple(e(x) for x in cv_row(i, l)) for i in rows))
    name, art = e(plain(t.get('hero_name') or 'Olga Rozin')), e(plain(t.get('hero_title') or 'Art In Glass'))
    return ('<!doctype html><html lang="%s" dir="%s"><head><meta charset="utf-8"><meta name="robots" content="noindex">' % (l, 'rtl' if he else 'ltr') +
            '<title>%s – CV</title><link rel="stylesheet" href="%s"><style>%s</style></head><body>\n' % (name, e(fonts), css) +
            '<header><div class="t"><h1>%s</h1><p class="art">%s</p><div class="ct">%s</div></div>%s</header>\n' % (name, art, ''.join('<span>%s</span>' % x for x in contact), img) +
            secs + '<footer>%s · www.rozinglass.com · %s %s %d</footer>\n</body></html>\n' % (name, _CVW[l][0], _MON[l][now.month - 1], now.year))
os.makedirs(OUT + 'cv-print', exist_ok=True)
for l in LANGS: open(OUT + 'cv-print/%s.html' % l, 'w', encoding='utf8').write(cv_page(l))
# the PDFs are made on Publish and kept with the published site (see cvpdf.py)
for f in glob.glob(R + 'cv/olga-rozin-cv-*.pdf'):
    os.makedirs(OUT + 'cv', exist_ok=True); shutil.copy(f, OUT + 'cv/' + os.path.basename(f))

# the editor (Rozin Glass Editor) lives at /admin; it talks to the small server in functions/api
os.makedirs(OUT + 'admin', exist_ok=True)
# the editor's tab icon: the site's icon in the editor's blue, so the two tabs are easy to tell apart
_fsrc = OUT + 'images/favicon-512.png' if os.path.exists(OUT + 'images/favicon-512.png') else R + 'images/favicon-512.png'
if Image and os.path.exists(_fsrc):
    _im = Image.open(_fsrc).convert('RGBA'); _px = _im.load(); _blue = (58, 131, 230)
    for _y in range(_im.height):
        for _x in range(_im.width):
            _r, _g, _b, _a = _px[_x, _y]; _l = (0.299 * _r + 0.587 * _g + 0.114 * _b) / 255
            _px[_x, _y] = tuple(int(_blue[i] * (1 - _l) + 255 * _l) for i in range(3)) + (_a,)
    for _n in (32, 180, 192):
        _im.resize((_n, _n), Image.LANCZOS).save(OUT + 'admin/icon-%d.png' % _n)
_ed = open(R + 'editor/editor.html', encoding='utf8').read().replace('__DATA__', json.dumps({'live': True}))
# the editor shows the real site: it builds pages in the browser from the same layout (editor/render.js)
for f in ('render.js', 'preview.js'): shutil.copy(R + 'editor/' + f, OUT + 'admin/' + f)
_tpl = json.dumps({'tpl': open(R + 'index.template.html', encoding='utf8').read(), 'chat': open(R + 'chat-markup.html', encoding='utf8').read()}, ensure_ascii=False).replace('</', '<\\/')
_ed = '<script>window.RGE_TPL=%s;</script><script src="/admin/render.js"></script>' % _tpl + _ed
open(OUT + 'admin/index.html', 'w', encoding='utf8').write('<!doctype html><html lang="en" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><link rel="icon" type="image/png" sizes="32x32" href="/admin/icon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="/admin/icon-192.png"><link rel="apple-touch-icon" href="/admin/icon-180.png"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css"><title>Rozin Glass Editor</title></head><body>' + _ed + '</body></html>')

# sitemap with language versions and every gallery photo
imgs = ''.join('<image:image><image:loc>%simages/%s.jpg</image:loc></image:image>' % (SITE, k) for g in gallery for k in g['images'])
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
for slug in [slug_of(p) for p in LIVE + SPAGES]:
    alts = ''.join('<xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (x, url(x, slug)) for x in LANGS) + '<xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % url('en', slug)
    for l in LANGS:
        sm += '<url><loc>%s</loc>%s%s</url>\n' % (url(l, slug), alts, imgs if (l == 'en' and not slug) else '')
open(OUT + 'sitemap.xml', 'w', encoding='utf8').write(sm + '</urlset>\n')
if not LAUNCHED:   # not launched yet: ask every search engine and scraper to stay away
    open(OUT + 'robots.txt', 'w').write('# Not launched yet\nUser-agent: *\nDisallow: /\n')
    os.remove(OUT + 'sitemap.xml')
    open(OUT + '_headers', 'w').write('/*\n  X-Robots-Tag: noindex, nofollow, noarchive, noimageindex\n')
# what the chat assistant knows: everything on the site, as plain text (sent to ElevenLabs at Publish by tools/chat_kb.py)
def _kb():
    T = TX['en']; strip = lambda x: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', plain(str(x or '')))).strip()
    L = ['ROZIN GLASS – what is on the website www.rozinglass.com (updated %s). Use only these facts about pieces, prices and contact details.' % datetime.date.today().isoformat(), '']
    L += ['ABOUT OLGA', ' '.join(strip(T.get(k)) for k in ['st_p1a', 'st_link', 'st_p1b', 'st_p2', 'st_p3'] if T.get(k)), '']
    c2 = SEC.get('contact', {}).get('texts', {})
    L += ['CONTACT', 'Phone: %s · WhatsApp: +%s · Email: %s' % (c['phone'], data['whatsapp'], '@'.join(data['email'])), 'Studio: %s' % strip(T.get('co_studio_t')), 'Hours: %s' % strip(T.get('co_hours_t')),
          'Instagram: %s · Facebook: %s · YouTube: %s' % (c['instagram'], c['facebook'], c['youtube']), '']
    L += ['CUSTOM PIECES', strip(T.get('cu_text')), '']
    L += ['PIECES FOR SALE (shop, section "Order"; visitors add to the cart and pay with PayPal or send the order to Olga on WhatsApp)']
    for pr in products:
        st = {'available': 'available', 'sold': 'sold', 'soon': 'coming soon'}.get(pr.get('status'), pr.get('status'))
        L.append('- %s: %s%s%s' % (pr['title'] or 'New piece', st, (', %s shekels' % pr['price']) if pr.get('price') and st == 'available' else '', (' – ' + strip(pr['desc'][0])) if pr.get('desc') else ''))
    L += ['', 'GALLERY (artworks shown on the site; not for sale unless they are in the shop; ask Olga)']
    L += ['- %s (%s%s)' % (g['title'], {'blown': 'blown glass', 'sculpted': 'hot sculpted'}.get(g['cat'], g['cat']), ', new' if g.get('new') else '') for g in gallery]
    L += ['', 'EDUCATION & EXPERIENCE']
    for k, n in [('education', 'Education'), ('work', 'Teaching & studio work'), ('exhibitions', 'Exhibitions'), ('awards', 'Awards')]:
        if CV.get(k): L += [n + ':'] + ['- %s %s' % (i.get('year') or '', strip(i.get('text'))) for i in CV[k]]
    for p_ in PAGES:
        if p_ is HOME or p_.get('published') is False: continue
        body = ' '.join(strip(fl(b, 'body', 'en')) for b in p_.get('sections') or [])
        if body: L += ['', 'PAGE: %s' % fl(p_, 'title', 'en'), body]
    if reviews: L += ['', 'WHAT CLIENTS SAY (kind words on the site)'] + ['- %s%s: "%s"' % (r['n'], (' (' + r['a'] + ')') if r['a'] else '', r['q']) for r in reviews]
    vd = [('The video in the chat ("%s")' % strip(T.get('ch_vid')), T.get('ch_vid_desc')), ('The banner video on the home page', T.get('hero_vid_desc'))]
    vd = [(a, strip(b)) for a, b in vd if strip(b)]
    if vd: L += ['', 'VIDEOS ON THE SITE'] + ['- %s: %s' % v for v in vd]
    L += ['', 'LANGUAGES: the site is in English, Hebrew and Russian.', 'LEAVE A REVIEW: clients can share their story at www.rozinglass.com/review/']
    return '\n'.join(L) + '\n'
open(OUT + 'chat-knowledge.txt', 'w', encoding='utf8').write(_kb())
# the "share your story" page (QR code on the thank-you card points here): it saves to the editor, emails Olga
os.makedirs(OUT + 'review', exist_ok=True)
_rv = open(R + 'review.html', encoding='utf8').read().replace('<script>\n(function () {', '<script>window.RG_REVIEW=%s;</script>\n<script>\n(function () {' % json.dumps({'email': '@'.join(data['email']), 'cc': 'grigorimagid' + '@' + 'gmail.com'}), 1)
open(OUT + 'review/index.html', 'w', encoding='utf8').write(_rv)
# an old SITE123 service worker still sits in some visitors' browsers and serves stale pages; this one removes it
# Shabbat closing (editor > Settings > Shabbat): the server reads this to know whether to rest the site on Shabbat
# newsletter (Brevo): the list and the confirmation emails the server uses (numbers only, no secrets)
_nl = SEC.get('newsletter', {}) or {}
json.dump({'list_id': _nl.get('list_id'), 'templates': _nl.get('templates') or {}}, open(OUT + 'newsletter.json', 'w'))
_sh = S.get('shabbat') or {}
def _shn(v, d, lo, hi):
    try: return max(lo, min(hi, int(round(float(v)))))
    except (TypeError, ValueError): return d
_shl = re.search(r'--([0-9a-fA-F]{6})\.', str((S.get('design') or {}).get('highlight') or ''))
def _fixed_img(src, dst, w):
    """a picture chosen in the editor, published under a fixed name (pages and emails outside the site point at that name)"""
    src = str(src or '').strip().lstrip('/')
    if not src or not os.path.exists(R + src): return ''
    os.makedirs(os.path.dirname(OUT + dst), exist_ok=True)
    if Image and not src.lower().endswith('.gif'):
        im = ImageOps.exif_transpose(Image.open(R + src)); im.thumbnail((w, w * 2))
        if dst.endswith('.png'): im.save(OUT + dst, 'PNG', optimize=True)
        else: im.convert('RGB').save(OUT + dst, 'JPEG', quality=84, optimize=True, progressive=True)
    else: shutil.copy(R + src, OUT + dst)
    return hashlib.md5(open(OUT + dst, 'rb').read()).hexdigest()[:8]
import hashlib
_th = S.get('theme') or {}
_shp = _fixed_img(_sh.get('photo'), 'visitor/shabbat.jpg', 1000) if _sh.get('look') == 'photo' else ''
json.dump({'hl': '#' + (_shl.group(1) if _shl else 'e8742a'), 'on': _sh.get('on') is True, 'before': _shn(_sh.get('before'), 30, 0, 120), 'after': _shn(_sh.get('after'), 50, 20, 120),
           'look': 'photo' if _shp else 'candles', 'photo': 'visitor/shabbat.jpg' if _shp else '', 'v': _shp,
           'style': _sh.get('candle_style') if _sh.get('candle_style') in ('glass', 'silver', 'simple') else 'glass', 'len': _sh.get('candle_len') if _sh.get('candle_len') in ('short', 'medium', 'tall') else 'medium',
           'theme': {'d': _th.get('default') if _th.get('default') in ('light', 'dark', 'auto') else 'auto', 't': 0 if _th.get('toggle') is False else 1}}, open(OUT + 'shabbat.json', 'w'))
# the newsletter's confirmation emails (kept in Brevo) show these two pictures by fixed address, so changing them here changes the emails
_fixed_img(_nl.get('email_photo') or 'images/media/blue-rose.jpg', 'email/photo.jpg', 1200)
_fixed_img((SEC.get('menu_and_footer', {}) or {}).get('logo') or 'images/media/logo.png', 'email/logo.png', 240)
# previews of those emails for the editor (the same design that is pasted into Brevo; tools/email/make_doi.py)
_md = _ilu.spec_from_file_location('make_doi', R + 'tools/email/make_doi.py'); _mdm = _ilu.module_from_spec(_md); _md.loader.exec_module(_mdm)
for _l in ('en', 'he', 'ru'):
    for _dk in (False, True):
        open(OUT + 'email/confirm-%s%s.html' % (_l, '-dark' if _dk else ''), 'w', encoding='utf8').write(_mdm.html(_l, '', _dk).replace('{{ doubleoptin }}', '#').replace('<head>', '<head><meta name="robots" content="noindex">', 1))
open(OUT + 'sw.js', 'w').write("self.addEventListener('install',()=>self.skipWaiting());\n"
    "self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())await caches.delete(k);"
    "await self.registration.unregister();for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url)})()));\n")

# browsers keep .js and .css for 4 hours; a fingerprint in each link makes them fetch the new file after every publish
import hashlib
VER = {}
for f in ['site.css', 'chat.css', 'site.js', 'chat.js', 'occasions.js', 'i18n.js', 'content.js', 'admin/render.js', 'admin/preview.js']:
    if os.path.exists(OUT + f): VER[f] = hashlib.md5(open(OUT + f, 'rb').read()).hexdigest()[:10]
_asset = re.compile(r'((?:src|href)=\\?")(/?)(%s)(\\?")' % '|'.join(re.escape(f) for f in VER))
for _f in glob.glob(OUT + '**/*.html', recursive=True):
    _s = open(_f, encoding='utf8').read()
    # the editor's page holds the site's layout as text, which the preview fills in by exact matches: only its own scripts get a fingerprint there
    _adm = os.sep + 'admin' + os.sep in _f
    _n = _asset.sub(lambda m: m.group(0) if _adm and not m.group(3).startswith('admin/') else m.group(1) + m.group(2) + m.group(3) + '?v=' + VER[m.group(3)] + m.group(4), _s)
    if _n != _s: open(_f, 'w', encoding='utf8').write(_n)
open(OUT + '.nojekyll', 'w').close()
print('built: %d pages, %d gallery pieces, %d shop items, %d photos' % (len(LIVE), len(gallery), len(products), len(KEYS)))
