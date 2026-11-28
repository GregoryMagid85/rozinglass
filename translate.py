"""Automatic translation, run when "Publish site" is pressed.

For every text that exists in English, Hebrew and Russian:
  - if only ONE language changed since the last publish, the other two are re-translated from it;
  - if a language is empty, it is filled from one that has text;
  - if two or three languages changed together, they are left as written (manual translation).
The translations are saved back into the content files, so they can still be corrected in the panel.
Remembers the last published texts in content/.published.json.
"""
import json, glob, os, re, sys, time, html, urllib.parse, urllib.request

R = os.path.dirname(os.path.abspath(__file__)) + '/'
LANGS = ['en', 'he', 'ru']
SNAP = R + 'content/.published.json'
FILES = sorted(f for f in glob.glob('content/**/*.json', root_dir=R, recursive=True) if os.path.basename(f) not in ('settings.json', 'order.json'))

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

def groups(obj, path=''):
    """yield (path, getter, setter) for every en/he/ru trio in a JSON structure"""
    if isinstance(obj, dict):
        if set(LANGS) <= set(obj) and all(isinstance(obj[l], (str, type(None))) for l in LANGS):
            yield path, (lambda l, o=obj: o.get(l) or ''), (lambda l, v, o=obj: o.__setitem__(l, v))
            return
        bases = {k[:-3] for k in obj if re.search(r'_(en|he|ru)$', k)}
        for b in sorted(bases):
            if all(isinstance(obj.get('%s_%s' % (b, l), ''), (str, type(None))) for l in LANGS):
                yield path + '/' + b, (lambda l, o=obj, b=b: o.get('%s_%s' % (b, l)) or ''), (lambda l, v, o=obj, b=b: o.__setitem__('%s_%s' % (b, l), v))
        for k, v in obj.items():
            if isinstance(v, (dict, list)): yield from groups(v, path + '/' + k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj): yield from groups(v, '%s/%d' % (path, i))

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
            if name: pieces[name] = ([x for x in d.get('images') or [] if x] or [''])[0]
        rows, seen = [], set()
        for row in order.get(folder) or []:
            name = (row.get('piece') if isinstance(row, dict) else row) or ''
            if name in pieces and name not in seen:
                seen.add(name); rows.append({'photo': pieces[name], 'piece': name} if folder != 'pages' else {'piece': name})
        for name in pieces:
            if name not in seen: rows.append({'photo': pieces[name], 'piece': name} if folder != 'pages' else {'piece': name})
        order[folder] = rows
    if json.dumps(order, sort_keys=True) != before:
        open(p, 'w', encoding='utf8').write(json.dumps(order, ensure_ascii=False, indent=2) + '\n')
        return True
    return False

def main(dry=False):
    settings = json.load(open(R + 'content/settings.json', encoding='utf8'))
    if not settings.get('translation', {}).get('automatic', True):
        print('automatic translation is off'); return
    snap = json.load(open(SNAP, encoding='utf8')) if os.path.exists(SNAP) else {}
    new_snap, changed_files, n = {}, [], 0
    for f in FILES:
        data = json.load(open(R + f, encoding='utf8'))
        dirty = False
        for path, get, put in groups(data):
            key = f + path
            cur = {l: get(l).strip() for l in LANGS}
            old = snap.get(key)
            filled = [l for l in LANGS if cur[l]]
            if not filled: new_snap[key] = cur; continue
            if old is None:
                edited = [l for l in LANGS if cur[l]] if len(filled) < 3 else []
            else:
                edited = [l for l in LANGS if cur[l] != (old.get(l) or '')]
            src = None
            if len(edited) == 1 and cur[edited[0]]:
                src, targets = edited[0], [l for l in LANGS if l != edited[0]]
            else:
                targets = [l for l in LANGS if not cur[l]]
                if targets: src = next(l for l in LANGS if cur[l])
            for t in targets if src else []:
                out = translate(cur[src], src, t)
                if out is None: continue
                print('  %s  %s -> %s: %s' % (key, src, t, out[:70].replace('\n', ' ')))
                put(t, out); cur[t] = out; dirty = True; n += 1
            new_snap[key] = cur
        if dirty and not dry:
            open(R + f, 'w', encoding='utf8').write(json.dumps(data, ensure_ascii=False, indent=2) + '\n'); changed_files.append(f)
    if not dry:
        open(SNAP, 'w', encoding='utf8').write(json.dumps(new_snap, ensure_ascii=False, indent=1, sort_keys=True) + '\n')
    print('translated %d texts in %d files' % (n, len(changed_files)))

if __name__ == '__main__':
    print('gallery pieces moved to their category:', sort_gallery())
    FILES[:] = sorted(f for f in glob.glob('content/**/*.json', root_dir=R, recursive=True) if os.path.basename(f) not in ('settings.json', 'order.json'))
    main(dry='--dry' in sys.argv)
    print('order list updated:', sync_order())
