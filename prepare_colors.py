"""Run on Publish. Makes small color pictures so the admin panel shows each chosen color, not only its #code."""
import json, os, re
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.abspath(__file__)) + '/'
OUTD = 'images/media/swatches/'
os.makedirs(R + OUTD, exist_ok=True)
def font(size):
    for f in ['DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, size)
        except Exception: pass
    return ImageFont.load_default()
def ink(hx):
    r, g, b = (int(hx[i:i + 2], 16) for i in (1, 3, 5))
    return '#000000' if (r * 299 + g * 587 + b * 114) / 1000 > 150 else '#ffffff'
def swatch(hx, name=''):
    p = OUTD + '%s.png' % hx.lstrip('#').lower()
    if not os.path.exists(R + p):
        im = Image.new('RGB', (240, 240), hx); d = ImageDraw.Draw(im)
        d.text((16, 200), hx.lower(), fill=ink(hx), font=font(20))
        im.save(R + p)
    return p
# color ideas that suit glass art (shown in the panel as one picture)
IDEAS = [('Glass teal', '#37718d'), ('Deep sea', '#1f4e5f'), ('Ink blue', '#2b3a67'), ('Amber', '#c8771e'), ('Molten orange', '#e8742a'),
         ('Ruby', '#9e2b3b'), ('Wine', '#6d2440'), ('Olive glass', '#6b7b3a'), ('Sea green', '#2f7d6d'), ('Smoke grey', '#5b6670'),
         ('Charcoal', '#2b2b2b'), ('Gold', '#b08d3c'), ('Cobalt', '#2456a6'), ('Rose glass', '#c2607a'), ('Violet', '#5e4a8b'), ('Sand', '#a88f6a')]
pal = 'images/media/swatches/color-ideas.png'
W, H, cols = 200, 200, 4
im = Image.new('RGB', (W * cols, H * ((len(IDEAS) + cols - 1) // cols)), '#ffffff'); d = ImageDraw.Draw(im)
for i, (n, hx) in enumerate(IDEAS):
    x, y = (i % cols) * W, (i // cols) * H
    d.rectangle([x, y, x + W - 2, y + H - 2], fill=hx); d.text((x + 12, y + 130), n, fill=ink(hx), font=font(19)); d.text((x + 12, y + 160), hx, fill=ink(hx), font=font(18))
im.save(R + pal)
P = R + 'content/settings.json'
s = json.load(open(P, encoding='utf8')); before = json.dumps(s, sort_keys=True)
dz = s.setdefault('design', {})
for k, label in [('accent', 'Main color'), ('highlight', 'Highlight color')]:
    hx = (dz.get(k) or '').strip()
    if re.match(r'^#?[0-9a-fA-F]{6}$', hx):
        hx = '#' + hx.lstrip('#'); dz[k] = hx; dz[k + '_preview'] = swatch(hx, label)
    else:
        dz[k + '_preview'] = ''
dz['color_ideas'] = pal
if json.dumps(s, sort_keys=True) != before:
    open(P, 'w', encoding='utf8').write(json.dumps(s, ensure_ascii=False, indent=2) + '\n')
print('color previews ready')
