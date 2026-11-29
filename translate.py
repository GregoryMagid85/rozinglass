"""Automatic translation, run when "Publish site" is pressed.

English is the main language. For every text:
  - when the English changes, Hebrew and Russian are re-translated from it
    (unless you corrected that language by hand in the same save);
  - a Hebrew or Russian correction on its own is kept exactly as written;
  - empty languages are always filled in.
Hebrew and Russian live in content/translations/ (one file per page, section or piece),
so the main editing pages of the admin panel show English only.
The translations are saved back into the content files, so they can still be corrected in the panel.
Remembers the last published texts in content/.published.json.
"""
import json, glob, os, re, sys, time, html, urllib.parse, urllib.request

R = os.path.dirname(os.path.abspath(__file__)) + '/'
LANGS = ['en', 'he', 'ru']
SNAP = R + 'content/.published.json'
FILES = sorted(f for f in glob.glob('content/**/*.json', root_dir=R, recursive=True) if os.path.basename(f) not in ('settings.json', 'order.json', 'library.json') and not f.startswith('content/translations/'))

def _get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 rozinglass-publish'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode('utf8'))

def translate_plain(text, src, dst):
    if not re.search(r'[^\W\d_]', text): return text
    # keep {placeholders} untouched
    keep = re.findall(r'\{\w+\}', text)
    t = text
    for i, k in enumerate(keep): t = t.replace(k, '⟦%d⟧' % i)
    out = None
    try:
        data = _get('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=%s&tl=%s&q=%s' % (src, 'iw' if dst == 'he' else dst, urllib.parse.quote(t)))
        out = ''.join(seg[0] for seg in data[0] if seg and seg[0])
    except Exception as e:
        print('  google translate failed:', e)
        try:
            data = _get('https://api.mymemory.translated.net/get?langpair=%s|%s&q=%s' % (src, dst, urllib.parse.quote(t[:480])))
            out = html.unescape(data['responseData']['translatedText'])
        except Exception as e2:
            print('  backup translate failed:', e2)
            return None
    time.sleep(0.15)
    for i, k in enumerate(keep): out = re.sub(r'⟦\s*%d\s*⟧' % i, k, out)
    return out

def translate(text, src, dst):
    if not text.strip(): return ''
    if '<' in text and '>' in text:   # page text with formatting: translate block by block, keeping bold/links
        parts = re.split(r'(</?(?:p|li|ul|ol|h[1-6]|div|blockquote|br|hr|img|figure|figcaption|table|tr|td|th)\b[^>]*>)', text)
        res = []
        for p in parts:
            if not p.strip() or re.match(r'^<[^>]+>$', p): res.append(p); continue
            tags = re.findall(r'<[^>]+>', p)
            q = p
            for i, tg in enumerate(tags): q = q.replace(tg, '[%d]' % i, 1)
            t = translate_plain(q, src, dst)
            if t is None: return None
            if all('[%d]' % i in t for i in range(len(tags))):
                for i, tg in enumerate(tags): t = t.replace('[%d]' % i, tg, 1)
            else:   # the formatting got lost in translation: keep the words, drop the formatting
                t = re.sub(r'\[\d+\]', '', t)
            res.append(t)
        return ''.join(res)
    return translate_plain(text, src, dst)

def english(obj, path=''):
    """every English text in a content file: (id, text). Sections keep them under "texts";
    pieces and pages use fields ending in _en (also inside the blocks of a page)."""
    if isinstance(obj, list):
        for i, x in enumerate(obj): yield from english(x, '%s%d/' % (path, i))
        return
    if not isinstance(obj, dict): return
    for k, v in (obj.get('texts') or {}).items():
        if isinstance(v, str): yield path + k, v
    for k, v in obj.items():
        if k.endswith('_en') and isinstance(v, (str, type(None))): yield path + k[:-3], v or ''
        elif k not in ('texts', 'translations') and isinstance(v, (list, dict)): yield from english(v, path + k + '/')

def cvid(text):
    """a line of Education & Experience is known by its English words (same as cvid in build.py)"""
    h = 0x811c9dc5
    for b in ' '.join(str(text or '').split()).encode('utf8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return 'cv:%08x' % h

def cv_lines(f, data):
    """the lines of Education & Experience, each translated on its own"""
    if not f.endswith('sections/education_and_experience.json'): return
    seen = set()
    for k in ('education', 'work', 'exhibitions', 'awards'):
        for row in data.get(k) or []:
            t = ' '.join(str((row or {}).get('text') or '').split())
            if t and cvid(t) not in seen: seen.add(cvid(t)); yield cvid(t), t

def label_of(f, data):
    if data.get('title_en'): return data['title_en']
    return os.path.splitext(os.path.basename(f))[0].replace('_', ' ').capitalize()

def tr_path(f):
    """content/gallery/sculpted/face.json -> content/translations/gallery--sculpted--face.json"""
    return 'content/translations/' + os.path.splitext(f[len('content/'):])[0].replace('/', '--') + '.json'

def sort_gallery():
    """a gallery piece lives in the folder of its category (blown / sculpted), so the panel can show each category"""
    moved = 0
    for f in glob.glob('content/gallery/**/*.json', root_dir=R, recursive=True):
        d = json.load(open(R + f, encoding='utf8'))
        sub = os.path.basename(os.path.dirname(f))
        cat = d.get('category') if d.get('category') in ('blown', 'sculpted') else (sub if sub in ('blown', 'sculpted') else 'blown')
        if d.get('category') != cat:
            d['category'] = cat; open(R + f, 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
        dst = 'content/gallery/%s/%s' % (cat, os.path.basename(f))
        if f != dst:
            os.makedirs(os.path.dirname(R + dst), exist_ok=True)
            if os.path.exists(R + dst): dst = dst.replace('.json', '-%d.json' % int(time.time()))
            os.replace(R + f, R + dst); moved += 1
    return moved

def sync_order():
    """keeps "Order of pieces" complete: adds new pieces at the end, drops deleted ones, refreshes the preview photos"""
    p = R + 'content/order.json'
    order = json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}
    before = json.dumps(order, sort_keys=True)
    for folder in ['gallery', 'shop', 'pages']:
        pieces = {}
        for f in sorted(glob.glob('content/%s/**/*.json' % folder, root_dir=R, recursive=True)):
            d = json.load(open(R + f, encoding='utf8'))
            name = (d.get('title_en') or '').strip()
            if name: pieces[name] = [x for x in d.get('images') or [] if x]
        rows, seen = [], set()
        for row in order.get(folder) or []:
            name = (row.get('piece') if isinstance(row, dict) else row) or ''
            if name in pieces and name not in seen:
                seen.add(name); rows.append({'photos': pieces[name], 'piece': name} if folder != 'pages' else {'piece': name})
        # a renamed piece keeps its place: an old name that is gone, with the same photos, becomes the new name
        new = [n for n in pieces if n not in seen]
        for row in order.get(folder) or []:
            old = (row.get('piece') if isinstance(row, dict) else row) or ''
            if old in pieces or not isinstance(row, dict): continue
            match = [n for n in new if pieces[n] and pieces[n] == [x for x in row.get('photos') or [] if x]]
            if match:
                n = match[0]; new.remove(n); seen.add(n)
                pos = len([r for r in (order.get(folder) or [])[:(order.get(folder) or []).index(row)] if (r.get('piece') if isinstance(r, dict) else r) in seen])
                rows.insert(min(pos, len(rows)), {'photos': pieces[n], 'piece': n})
        for name in pieces:
            if name not in seen: rows.append({'photos': pieces[name], 'piece': name} if folder != 'pages' else {'piece': name})
        order[folder] = rows
    if json.dumps(order, sort_keys=True) != before:
        open(p, 'w', encoding='utf8').write(json.dumps(order, ensure_ascii=False, indent=2) + '\n')
        return True
    return False

def main(dry=False):
    settings = json.load(open(R + 'content/settings.json', encoding='utf8'))
    auto = settings.get('translation', {}).get('automatic', True)
    snap = json.load(open(SNAP, encoding='utf8')) if os.path.exists(SNAP) else {}
    new_snap, n, keep = {}, 0, set()
    for f in FILES:
        data = json.load(open(R + f, encoding='utf8'))
        tp = tr_path(f); keep.add(tp)
        old_tr = json.load(open(R + tp, encoding='utf8')) if os.path.exists(R + tp) else {}
        items = {i.get('id'): i for i in old_tr.get('items') or [] if isinstance(i, dict)}
        rows = []
        for tid, en in list(english(data)) + list(cv_lines(f, data)):
            it = items.get(tid) or {}
            cur = {'en': (en or '').strip(), 'he': (it.get('he') or '').strip(), 'ru': (it.get('ru') or '').strip()}
            old = snap.get(f + '|' + tid)
            if cur['en'] and auto:
                en_changed = old is None or cur['en'] != (old.get('en') or '')
                for l in ('he', 'ru'):
                    hand = old is not None and cur[l] != (old.get(l) or '')
                    if not cur[l] or (en_changed and not hand and old is not None):
                        out = translate(cur['en'], 'en', l)
                        if out is not None:
                            print('  %s %s -> %s: %s' % (f, tid, l, out[:60].replace('\n', ' '))); cur[l] = out; n += 1
            new_snap[f + '|' + tid] = cur
            rows.append({'id': tid, 'en': cur['en'], 'he': cur['he'], 'ru': cur['ru']})
        doc = {'of': label_of(f, data), 'items': rows}
        if rows and doc != old_tr and not dry:
            os.makedirs(os.path.dirname(R + tp), exist_ok=True)
            open(R + tp, 'w', encoding='utf8').write(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
    if not dry:
        for g in glob.glob('content/translations/*.json', root_dir=R):   # translations of deleted pieces
            if g not in keep: os.remove(R + g)
        open(SNAP, 'w', encoding='utf8').write(json.dumps(new_snap, ensure_ascii=False, indent=1, sort_keys=True) + '\n')
    print('translated %d texts' % n)

if __name__ == '__main__':
    print('gallery pieces moved to their category:', sort_gallery())
    FILES[:] = sorted(f for f in glob.glob('content/**/*.json', root_dir=R, recursive=True) if os.path.basename(f) not in ('settings.json', 'order.json', 'library.json') and not f.startswith('content/translations/'))
    main(dry='--dry' in sys.argv)
    print('order list updated:', sync_order())
