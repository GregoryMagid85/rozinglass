"""Builds the finished pages from index.template.html:
   index.html (English), he/index.html (Hebrew), ru/index.html (Russian), sitemap.xml.
   Each language gets its own address so Google can find and rank it."""
import re, json, subprocess, html, os
R = os.path.dirname(os.path.abspath(__file__)) + '/'
SITE = 'https://www.rozinglass.com/'
T = json.loads(subprocess.check_output(['node', '-e', "global.window={};require('./i18n.js');console.log(JSON.stringify({t:window.RG_T,g:window.RG_TITLES}))"], cwd=R))
TX, TITLES = T['t'], T['g']
META = {
  'en': ('Olga Rozin – Art In Glass | Hand-blown glass, Ramat Gan',
         'Hand-blown and hot-sculpted art glass by Olga Rozin, Bezalel-trained glass artist. One-of-a-kind pieces and custom commissions from her studio in Ramat Gan, Israel.', 'en_US'),
  'he': ('אולגה רוזין – אמנות בזכוכית | זכוכית מנופחת בעבודת יד, רמת גן',
         'אמנות זכוכית בניפוח ובפיסול חם מאת אולגה רוזין, בוגרת בצלאל. עבודות יחידות במינן והזמנות אישיות – מתנות, יודאיקה, תאורה – מהסטודיו ברמת גן.', 'he_IL'),
  'ru': ('Ольга Розин – Искусство в стекле | Выдувное стекло ручной работы, Рамат-Ган',
         'Художественное выдувное стекло и горячая скульптура Ольги Розин, выпускницы «Бецалеля». Уникальные работы и изделия на заказ из студии в Рамат-Гане, Израиль.', 'ru_RU'),
}
def url(l): return SITE + ('' if l == 'en' else l + '/')
tpl = open(R + 'index.template.html', encoding='utf8').read().replace('{{CHAT_MARKUP}}', open(R + 'chat-markup.html', encoding='utf8').read())
person = {"@context": "https://schema.org", "@type": "Person", "name": "Olga Rozin", "alternateName": ["אולגה רוזין", "Ольга Розин"],
          "jobTitle": "Glass artist", "url": SITE, "image": SITE + "images/olga.jpg",
          "alumniOf": {"@type": "CollegeOrUniversity", "name": "Bezalel Academy of Arts and Design"},
          "worksFor": {"@type": "LocalBusiness", "name": "Olga Rozin Glass"},
          "sameAs": ["https://www.instagram.com/olga_rozin/", "https://www.facebook.com/olga.rozin.5"]}
for l in ['en', 'he', 'ru']:
    s = tpl
    d = TX[l]
    e = lambda x: html.escape(x, quote=True)
    s = s.replace('<html lang="en">', '<html lang="%s" dir="%s">' % (l, 'rtl' if l == 'he' else 'ltr'), 1)
    title, desc, loc = META[l]
    head = ('<meta name="rg-pages" content="1">\n<script>if(!/(^|\\.)rozinglass\\.com$/.test(location.hostname)){var m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m)}</script>\n' + ('<base href="../">\n' if l != 'en' else '') +
      '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n' % (e(title), e(desc), url(l)) +
      ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (x, url(x)) for x in ['en', 'he', 'ru']) +
      '<link rel="alternate" hreflang="x-default" href="%s">\n' % SITE +
      '<meta property="og:type" content="website">\n<meta property="og:locale" content="%s">\n<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n' % (loc, e(title), e(desc), url(l)))
    s = re.sub(r'<title>.*?<meta property="og:url"[^>]*>\n', lambda m: head, s, count=1, flags=re.S)
    s = s.replace('</head>', '<script type="application/ld+json">%s</script>\n</head>' % json.dumps(person, ensure_ascii=False), 1)
    def tx(m):
        k = m.group(3)
        return '<%s%s data-t="%s"%s>%s</%s>' % (m.group(1), m.group(2), k, m.group(4), e(d.get(k, TX['en'].get(k, m.group(5)))) if k in d else m.group(5), m.group(1))
    s = re.sub(r'<(\w+)([^>]*?) data-t="(\w+)"([^>]*)>([^<]*)</\1>', tx, s)
    s = re.sub(r'data-t-aria="(\w+)"([^>]*?)aria-label="[^"]*"', lambda m: 'data-t-aria="%s"%saria-label="%s"' % (m.group(1), m.group(2), e(d.get(m.group(1), ''))), s)
    s = re.sub(r'data-t-alt="(\w+)"([^>]*?)alt="[^"]*"', lambda m: 'data-t-alt="%s"%salt="%s"' % (m.group(1), m.group(2), e(d.get(m.group(1), ''))), s)
    out = R + ('index.html' if l == 'en' else l + '/index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8').write(s)
# sitemap with language alternates and every gallery photo (for Google Images)
C = json.loads(subprocess.check_output(['node', '-e', "global.window={};require('./content.js');console.log(JSON.stringify(window.RG))"], cwd=R))
imgs = ''.join('<image:image><image:loc>%simages/%s.jpg</image:loc></image:image>' % (SITE, n) for g in C['gallery'] for n in g['images'])
alts = ''.join('<xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (x, url(x)) for x in ['en', 'he', 'ru']) + '<xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % SITE
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
for l in ['en', 'he', 'ru']:
    sm += '<url><loc>%s</loc>%s%s</url>\n' % (url(l), alts, imgs if l == 'en' else '')
open(R + 'sitemap.xml', 'w', encoding='utf8').write(sm + '</urlset>\n')
print('built en, he, ru + sitemap')
