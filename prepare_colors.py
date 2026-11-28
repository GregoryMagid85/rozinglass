"""Makes the color palette for the admin panel: one square picture per color in images/media/swatches/palette.
In "Design and settings" you choose a color by picking its picture. Run once after changing the list below."""
import os
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.abspath(__file__)) + '/'
D = R + 'images/media/swatches/palette/'
COLORS = [('Glass teal', '#37718d'), ('Deep sea', '#1f4e5f'), ('Ink blue', '#2b3a67'), ('Cobalt', '#2456a6'),
          ('Sea green', '#2f7d6d'), ('Olive glass', '#6b7b3a'), ('Amber', '#c8771e'), ('Molten orange', '#e8742a'),
          ('Gold', '#b08d3c'), ('Sand', '#a88f6a'), ('Ruby', '#9e2b3b'), ('Rose glass', '#c2607a'),
          ('Wine', '#6d2440'), ('Violet', '#5e4a8b'), ('Smoke grey', '#5b6670'), ('Charcoal', '#2b2b2b')]
def font(size):
    for f in ['DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        try: return ImageFont.truetype(f, size)
        except Exception: pass
    return ImageFont.load_default()
def ink(hx):
    r, g, b = (int(hx[i:i + 2], 16) for i in (1, 3, 5))
    return '#000000' if (r * 299 + g * 587 + b * 114) / 1000 > 150 else '#ffffff'
os.makedirs(D, exist_ok=True)
for name, hx in COLORS:
    fn = '%s--%s.png' % (name.lower().replace(' ', '-'), hx.lstrip('#'))
    im = Image.new('RGB', (300, 300), hx); dr = ImageDraw.Draw(im)
    dr.text((20, 220), name, fill=ink(hx), font=font(26)); dr.text((20, 256), hx, fill=ink(hx), font=font(20))
    im.save(D + fn)
print('palette:', len(COLORS), 'colors')
