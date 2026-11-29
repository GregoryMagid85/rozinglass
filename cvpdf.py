"""Makes the CV PDFs, run on Publish right after build.py.

build.py writes the CV as a printable page per language (_site/cv-print/<lang>.html,
from the same Education & Experience lines and translations as the site).
This prints each one to a PDF:  _site/cv/olga-rozin-cv-<lang>.pdf
and keeps a copy in cv/ (saved with the site's content), with a fingerprint of what went into it.
When nothing in the CV changed since the last Publish, the saved PDF is used again and Chrome is not started,
so an ordinary Publish takes no longer than before.
Uses Chrome (always on GitHub's machines), or Playwright when it is installed.
If neither works, the site simply hides the download button.
"""
import os, glob, shutil, subprocess, sys, re, hashlib

R = os.path.dirname(os.path.abspath(__file__)) + '/'
OUT = R + '_site/'
LANGS = ['en', 'he', 'ru']


def with_playwright(jobs):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        for src, dst in jobs:
            pg.goto('file://' + src, wait_until='networkidle', timeout=30000)
            pg.evaluate('document.fonts.ready')
            pg.pdf(path=dst, prefer_css_page_size=True, print_background=True)
        b.close()


def with_chrome(jobs):
    exe = next((shutil.which(x) for x in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome') if shutil.which(x)), None)
    if not exe: raise RuntimeError('no Chrome found')
    for src, dst in jobs:
        subprocess.run([exe, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-pdf-header-footer', '--allow-file-access-from-files',
                        '--virtual-time-budget=15000', '--run-all-compositor-stages-before-draw', '--print-to-pdf=' + dst, 'file://' + src],
                       check=True, timeout=120, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if not os.path.exists(dst) or os.path.getsize(dst) < 2000: raise RuntimeError('Chrome made no PDF for ' + src)


def fingerprint(html):
    """what a PDF is made of: the CV page (without the "Updated" date in its footer) and the photo in it"""
    src = open(html, encoding='utf8').read()
    h = hashlib.sha1(re.sub(r'<footer>.*?</footer>', '', src, flags=re.S).encode('utf8'))
    for img in re.findall(r'<img src="\.\./([^"]+)"', src):
        if os.path.exists(OUT + img): h.update(open(OUT + img, 'rb').read())
    return h.hexdigest()


def main():
    os.makedirs(OUT + 'cv', exist_ok=True); os.makedirs(R + 'cv', exist_ok=True)
    jobs, keys = [], {}
    for l in LANGS:
        html, pdf = OUT + 'cv-print/%s.html' % l, 'olga-rozin-cv-%s.pdf' % l
        if not os.path.exists(html): continue
        keys[l] = fingerprint(html)
        kf = R + 'cv/' + pdf.replace('.pdf', '.key')
        if os.path.exists(R + 'cv/' + pdf) and os.path.exists(kf) and open(kf).read().strip() == keys[l]:
            shutil.copy(R + 'cv/' + pdf, OUT + 'cv/' + pdf); print('CV PDF unchanged, using the saved one:', l)
        else: jobs.append((l, html, OUT + 'cv/' + pdf))
    if jobs:
        done = False
        for how in (with_chrome, with_playwright) if '--playwright' not in sys.argv else (with_playwright,):
            try:
                how([(a, b) for _, a, b in jobs]); done = True; print('CV PDFs made with', how.__name__.replace('with_', '') + ':', ', '.join(l for l, _, _ in jobs)); break
            except Exception as err:
                print('  could not make the CV PDFs with', how.__name__.replace('with_', '') + ':', err)
        for l, _, dst in jobs:
            if done and os.path.exists(dst):
                shutil.copy(dst, R + 'cv/' + os.path.basename(dst))
                open(R + 'cv/' + os.path.basename(dst).replace('.pdf', '.key'), 'w').write(keys[l] + '\n')
    shutil.rmtree(OUT + 'cv-print', ignore_errors=True)   # only the PDFs go online


if __name__ == '__main__':
    main()
