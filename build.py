"""Builds the finished website into the _site folder from:
     index.template.html + chat-markup.html  (layout)
     content/*.json                          (everything the admin panel edits)
   Output: English at /, Hebrew at /he/, Russian at /ru/, extra pages at /<page>/,
   optimized photos, sitemap.xml. Run:  python3 build.py
"""
import re, json, html, os, shutil, glob, colorsys
R = os.path.dirname(os.path.abspath(__file__)) + '/'
OUT = R + '_site/'
SITE = 'https://www.rozinglass.com/'
LANGS = ['en', 'he', 'ru']

def load(p): return json.load(open(R + p, encoding='utf8'))
S = load('content/settings.json')
# each section of the site has its own file in content/sections (same order as the admin panel)
SEC = {os.path.splitext(os.path.basename(f))[0]: json.load(open(f, encoding='utf8')) for f in sorted(glob.glob(R + 'content/sections/*.json'))}
TEXTS = {k: v.get('texts') or {} for k, v in SEC.items()}
ed = SEC.get('education_and_experience', {})
CV = {k: ed.get(k) or [] for k in ['education', 'exhibitions', 'awards']}
show = lambda k: SEC.get(k, {}).get('show', True) is not False
S['contact'] = SEC.get('contact', {}).get('details') or {}
S['design'].update(hero_image=SEC.get('top_banner', {}).get('photo'), hero_video=SEC.get('top_banner', {}).get('video'), statement_image=SEC.get('artist_statement', {}).get('photo'))
S['sections'] = {'statement': show('artist_statement'), 'gallery': show('gallery'), 'shop': show('shop'), 'custom': show('custom_pieces'), 'experience': show('education_and_experience'), 'contact': show('contact')}
S['gallery'] = {'first_count': SEC.get('gallery', {}).get('first_count'), 'carousel_seconds': SEC.get('gallery', {}).get('carousel_seconds')}
def coll(folder):
    items = []
    for f in sorted(glob.glob(R + 'content/%s/**/*.json' % folder, recursive=True)):
        d = json.load(open(f, encoding='utf8')); d['_slug'] = os.path.splitext(os.path.basename(f))[0]
        sub = os.path.basename(os.path.dirname(f))
        if folder == 'gallery' and not d.get('category') and sub in ('blown', 'sculpted'): d['category'] = sub
        if not d.get('hidden'): items.append(d)
    return sorted(items, key=lambda d: (d.get('order') if isinstance(d.get('order'), (int, float)) else 999, d['_slug']))
def fl(d, name, l):
    v = d.get('%s_%s' % (name, l)) or (d.get('translations') or {}).get('%s_%s' % (name, l)) or d.get('%s_en' % name) or ''
    return v.strip()
ORDER = load('content/order.json') if os.path.exists(R + 'content/order.json') else {}
def arrange(items, folder):
    """the drag-and-drop order from the panel; pieces not in that list go at the end"""
    lst = [re.sub(r'^/', '', (p.get('piece') or '') if isinstance(p, dict) else (p or '')) for p in ORDER.get(folder) or []]
    pos = {}
    for i, p in enumerate(lst):   # entries are piece names (or file paths)
        pos.setdefault(p.strip().lower(), i); pos.setdefault(os.path.splitext(os.path.basename(p))[0], i)
    return sorted(items, key=lambda d: (pos.get(fl(d, 'title', 'en').lower(), pos.get(d['_slug'], 10000)), d.get('order') if isinstance(d.get('order'), (int, float)) else 999))
GALLERY, SHOP, PAGES = arrange(coll('gallery'), 'gallery'), arrange(coll('shop'), 'shop'), arrange(coll('pages'), 'pages')
TX = {l: {} for l in LANGS}
for name, sec in SEC.items():
    for k, en in (sec.get('texts') or {}).items():
        en = en.get('en', '') if isinstance(en, dict) else (en or '')
        TX['en'][k] = en
        for l in ('he', 'ru'): TX[l][k] = ((sec.get('translations') or {}).get(l) or {}).get(k) or en
def tl(obj, l):
    obj = obj or {}
    return (obj.get(l) or obj.get('en') or '').strip()

# ---------- output folder ----------
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT + 'images')
for f in ['site.css', 'chat.css', 'site.js', 'chat.js', 'favicon.ico', 'robots.txt']:
    shutil.copy(R + f, OUT + f)
for f in glob.glob(R + 'images/*'):
    if os.path.isfile(f): shutil.copy(f, OUT + 'images/')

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

# ---------- data for the page scripts ----------
gallery = [{'title': fl(g, 'title', 'en'), 'cat': g.get('category', 'blown'), 'images': [photo(p) for p in g.get('images') or [] if p], 'featured': bool(g.get('featured'))} for g in GALLERY]
gallery = [g for g in gallery if g['images']]
products = []
for p in SHOP:
    imgs = [photo(x) for x in p.get('images') or [] if x]
    price = p.get('price')
    products.append({'id': p['_slug'], 'title': fl(p, 'title', 'en'), 'price': price if isinstance(price, (int, float)) and price > 0 else None,
                     'image': imgs[0] if imgs else '', 'paypal': (p.get('paypal') or '').strip(), 'status': p.get('status') or 'soon',
                     'desc': [fl(p, 'description', l) for l in LANGS] if fl(p, 'description', 'en') else None})
titles = {}
for g in GALLERY + SHOP:
    if fl(g, 'title', 'en'): titles[fl(g, 'title', 'en')] = [fl(g, 'title', 'he'), fl(g, 'title', 'ru')]
c = S['contact']
data = {'phone': c['phone'], 'whatsapp': re.sub(r'\D', '', c['whatsapp']), 'email': c['email'].split('@'),
        'instagram': c['instagram'], 'facebook': c['facebook'], 'youtube': c['youtube'],
        'first_count': int(S['gallery'].get('first_count') or 8), 'carousel_seconds': float(S['gallery'].get('carousel_seconds') or 4.2),
        'gallery': gallery, 'products': products}
open(OUT + 'content.js', 'w', encoding='utf8').write('window.RG = ' + json.dumps(data, ensure_ascii=False) + ';\n')
open(OUT + 'i18n.js', 'w', encoding='utf8').write('window.RG_T = ' + json.dumps(TX, ensure_ascii=False) + ';\nwindow.RG_TITLES = ' + json.dumps(titles, ensure_ascii=False) + ';\n')

# ---------- layout ----------
e = lambda x: html.escape(x or '', quote=True)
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
for p in [hero_img, d.get('hero_video'), d.get('statement_image')]:
    if p and os.path.exists(R + p.lstrip('/')):
        dst = OUT + p.lstrip('/'); os.makedirs(os.path.dirname(dst), exist_ok=True)
        if Image and dst.lower().endswith(('.jpg', '.jpeg')):
            im = ImageOps.exif_transpose(Image.open(R + p.lstrip('/'))).convert('RGB'); im.thumbnail((2000, 2000)); im.save(dst, 'JPEG', quality=82, optimize=True, progressive=True)
        else: shutil.copy(R + p.lstrip('/'), dst)
# education & experience
def cvlist(items): return '<ul>' + ''.join('<li><b>%s</b><span>%s</span></li>' % (e(str(i.get('year', ''))), e(i.get('text', ''))) for i in items or []) + '</ul>'
parts = iter([cvlist(CV.get('education')), cvlist(CV.get('exhibitions')), cvlist(CV.get('awards'))])
tpl = re.sub(r'(<div class="acc-body" dir="ltr">)<ul>.*?</ul>', lambda m: m.group(1) + next(parts), tpl, flags=re.S)
# design: colors, fonts, hidden sections
def darker(hx, f=.8):
    hx = hx.lstrip('#'); r, g, b = (int(hx[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, li, s = colorsys.rgb_to_hls(r, g, b); r, g, b = colorsys.hls_to_rgb(h, li * f, s)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))
def color(v, dflt): return v if re.match(r'^#[0-9a-fA-F]{6}$', v or '') else dflt
accent, hl = color(d.get('accent'), '#37718d'), color(d.get('highlight'), '#e8742a')
FONTS = {'Oswald': 'Oswald:wght@400;500;600', 'Playfair Display': 'Playfair+Display:wght@400;600', 'Cormorant Garamond': 'Cormorant+Garamond:wght@400;600',
         'Montserrat': 'Montserrat:wght@400;500;600', 'Raleway': 'Raleway:wght@400;500;600', 'Josefin Sans': 'Josefin+Sans:wght@400;600',
         'Open Sans': 'Open+Sans:wght@400;600;700', 'Lato': 'Lato:wght@400;700', 'Nunito Sans': 'Nunito+Sans:wght@400;600;700', 'Lora': 'Lora:wght@400;600', 'Source Sans 3': 'Source+Sans+3:wght@400;600;700'}
hf, bf = d.get('heading_font') if d.get('heading_font') in FONTS else 'Oswald', d.get('body_font') if d.get('body_font') in FONTS else 'Open Sans'
fonts = 'https://fonts.googleapis.com/css2?family=%s&family=%s&family=Heebo:wght@400;500;700&display=swap' % (FONTS[hf], FONTS[bf])
tpl = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/css2\?[^"]*">', '<link rel="stylesheet" href="%s">' % fonts, tpl, count=1)
style = ':root{--teal:%s;--teal-dark:%s;--hl:%s;--head:"%s","Arial Narrow",Arial,sans-serif;--body:"%s",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' % (accent, darker(accent), hl, hf, bf)
hidden = [k for k, v in S['sections'].items() if not v]
sel = {'statement': '#statement', 'gallery': '#gallery', 'shop': '#shop', 'custom': '.commission', 'experience': '#experience', 'contact': '#contact'}
anchors = {'statement': 'statement', 'gallery': 'gallery', 'shop': 'shop', 'experience': 'experience', 'contact': 'contact'}
if hidden:
    style += ','.join([sel[k] for k in hidden] + ['a[href$="#%s"]' % anchors[k] for k in hidden if k in anchors]) + '{display:none!important}'
tpl = tpl.replace('<link rel="stylesheet" href="chat.css">', '<link rel="stylesheet" href="chat.css">\n<style id="rg-design">%s</style>' % style, 1)
if 'shop' in hidden: tpl = re.sub(r'\s*<button class="ib" type="button" id="open-cart".*?</button>', '', tpl, count=1, flags=re.S)

META = {
  'en': ('Olga Rozin – Art In Glass | Hand-blown glass, Ramat Gan', 'Hand-blown and hot-sculpted art glass by Olga Rozin, Bezalel-trained glass artist. One-of-a-kind pieces and custom commissions from her studio in Ramat Gan, Israel.', 'en_US'),
  'he': ('אולגה רוזין – אמנות בזכוכית | זכוכית מנופחת בעבודת יד, רמת גן', 'אמנות זכוכית בניפוח ובפיסול חם מאת אולגה רוזין, בוגרת בצלאל. עבודות יחידות במינן והזמנות אישיות – מתנות, יודאיקה, תאורה – מהסטודיו ברמת גן.', 'he_IL'),
  'ru': ('Ольга Розин – Искусство в стекле | Выдувное стекло ручной работы, Рамат-Ган', 'Художественное выдувное стекло и горячая скульптура Ольги Розин, выпускницы «Бецалеля». Уникальные работы и изделия на заказ из студии в Рамат-Гане, Израиль.', 'ru_RU'),
}
def path(l, slug=''): return ('' if l == 'en' else l + '/') + (slug + '/' if slug else '')
def url(l, slug=''): return SITE + path(l, slug)
person = {"@context": "https://schema.org", "@type": "Person", "name": "Olga Rozin", "alternateName": ["אולגה רוזין", "Ольга Розин"], "jobTitle": "Glass artist", "url": SITE,
          "image": SITE + "images/olga.jpg", "alumniOf": {"@type": "CollegeOrUniversity", "name": "Bezalel Academy of Arts and Design"},
          "worksFor": {"@type": "LocalBusiness", "name": "Olga Rozin Glass"}, "sameAs": [c['instagram'], c['facebook']]}
NOINDEX = '<script>if(!/(^|\\.)rozinglass\\.com$/.test(location.hostname)){var m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m)}</script>\n'

def page(l, slug='', title=None, desc=None, main=None):
    s, dt = tpl, TX[l]
    depth = (0 if l == 'en' else 1) + (1 if slug else 0)
    title = title or META[l][0]; desc = desc or META[l][1]
    s = s.replace('<html lang="en">', '<html lang="%s" dir="%s">' % (l, 'rtl' if l == 'he' else 'ltr'), 1)
    head = ('<meta name="rg-pages" content="1">\n' + ('<meta name="rg-slug" content="%s">\n' % slug if slug else '') + NOINDEX +
            ('<base href="%s">\n' % ('../' * depth) if depth else '') +
            '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n' % (e(title), e(desc), url(l, slug)) +
            ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (x, url(x, slug)) for x in LANGS) +
            '<link rel="alternate" hreflang="x-default" href="%s">\n' % url('en', slug) +
            '<meta property="og:type" content="website">\n<meta property="og:locale" content="%s">\n<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n' % (META[l][2], e(title), e(desc), url(l, slug)))
    s = re.sub(r'<title>.*?<meta property="og:url"[^>]*>\n', lambda m: head, s, count=1, flags=re.S)
    s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(person, ensure_ascii=False), 1)
    s = re.sub(r'<(\w+)([^>]*?) data-t="(\w+)"([^>]*)>([^<]*)</\1>', lambda m: '<%s%s data-t="%s"%s>%s</%s>' % (m.group(1), m.group(2), m.group(3), m.group(4), e(dt.get(m.group(3), m.group(5))), m.group(1)), s)
    s = re.sub(r'data-t-aria="(\w+)"([^>]*?)aria-label="[^"]*"', lambda m: 'data-t-aria="%s"%saria-label="%s"' % (m.group(1), m.group(2), e(dt.get(m.group(1), ''))), s)
    s = re.sub(r'data-t-alt="(\w+)"([^>]*?)alt="[^"]*"', lambda m: 'data-t-alt="%s"%salt="%s"' % (m.group(1), m.group(2), e(dt.get(m.group(1), ''))), s)
    # extra pages in the menus
    links = ''.join('<a href="%s">%s</a>' % (path(l, p['_slug']), e(fl(p, 'title', l))) for p in PAGES if p.get('show_in_menu'))
    if links:
        s = s.replace('</nav>\n    <div class="right">', links + '</nav>\n    <div class="right">', 1)
        s = re.sub(r'(<ul class="menu-list">.*?)(\n    </ul>)', lambda m: m.group(1) + ''.join('<li>%s</li>' % a for a in re.findall(r'<a [^>]*>.*?</a>', links)) + m.group(2), s, count=1, flags=re.S)
        s = re.sub(r'(<footer>\s*<nav aria-label="Footer">.*?)(</nav>)', lambda m: m.group(1) + links + m.group(2), s, count=1, flags=re.S)
    if slug:
        # on a sub-page, section links go back to that language's home page
        s = re.sub(r'href="#(top|statement|gallery|shop|experience|contact)"', lambda m: 'href="%s#%s"' % (path(l) or './', m.group(1)), s)
        s = re.sub(r'<main id="top">.*?</main>', lambda m: main, s, count=1, flags=re.S)
    out = OUT + path(l, slug) + 'index.html'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8').write(s)

for l in LANGS:
    page(l)
    for p in PAGES:
        t = fl(p, 'title', l)
        body = fl(p, 'body', l)
        body = re.sub(r'(src|href)="/', r'\1="', body)
        stubs = '<div hidden id="rg-stubs"><div class="hero"><div class="t"></div></div><div id="grid"></div><div><button id="grid-more"></button></div><div id="viewport"><div id="track"></div></div><div id="dots"></div><button id="car-prev"></button><button id="car-next"></button><div id="products"></div></div>'
        main = '<main id="top" class="subpage"><section class="sec"><div class="wrap"><div class="title rv"><h2 class="kin">%s</h2></div><div class="prose rv">%s</div></div></section>%s</main>' % (e(t), body, stubs)
        page(l, p['_slug'], title=t + ' – Olga Rozin', desc=re.sub(r'<[^>]+>', ' ', body)[:155].strip(), main=main)
# photos placed inside page texts: copy them, made smaller
for p in PAGES:
    for l in LANGS:
        for m in re.findall(r'images/media/[^"\'\s)]+', fl(p, 'body', l)):
            src, dst = R + m, OUT + m
            if os.path.exists(src) and not os.path.exists(dst):
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if Image and m.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                    im = ImageOps.exif_transpose(Image.open(src)); im.thumbnail((1600, 3200)); im.convert('RGB').save(dst, 'JPEG', quality=84) if m.lower().endswith(('.jpg', '.jpeg')) else im.save(dst)
                else: shutil.copy(src, dst)

# admin shortcut: www.rozinglass.com/admin opens the editing panel
os.makedirs(OUT + 'admin', exist_ok=True)
open(OUT + 'admin/index.html', 'w').write('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Admin</title><meta http-equiv="refresh" content="0;url=https://app.pagescms.org/gregorymagid85/rozinglass/main"><a href="https://app.pagescms.org/gregorymagid85/rozinglass/main">Open the admin panel</a>')

# sitemap with language versions and every gallery photo
imgs = ''.join('<image:image><image:loc>%simages/%s.jpg</image:loc></image:image>' % (SITE, k) for g in gallery for k in g['images'])
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
for slug in [''] + [p['_slug'] for p in PAGES]:
    alts = ''.join('<xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (x, url(x, slug)) for x in LANGS) + '<xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % url('en', slug)
    for l in LANGS:
        sm += '<url><loc>%s</loc>%s%s</url>\n' % (url(l, slug), alts, imgs if (l == 'en' and not slug) else '')
open(OUT + 'sitemap.xml', 'w', encoding='utf8').write(sm + '</urlset>\n')
open(OUT + '.nojekyll', 'w').close()
print('built: %d gallery pieces, %d shop items, %d extra pages, %d photos' % (len(gallery), len(products), len(PAGES), len(KEYS)))
