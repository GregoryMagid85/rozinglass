"""Makes the CV PDFs, run on Publish right after build.py.

build.py writes the CV as a printable page per language (_site/cv-print/<lang>.html,
from the same Education & Experience lines and translations as the site).
This prints each one to a PDF:  _site/cv/olga-rozin-cv-<lang>.pdf
and keeps a copy in cv/ so a build on Cloudflare can include it too.
Uses Chrome (always on GitHub's machines), or Playwright when it is installed.
If neither works, the site simply hides the download button.
"""
import os, glob, shutil, subprocess, sys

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


def main():
    os.makedirs(OUT + 'cv', exist_ok=True)
    jobs = [(OUT + 'cv-print/%s.html' % l, OUT + 'cv/olga-rozin-cv-%s.pdf' % l) for l in LANGS if os.path.exists(OUT + 'cv-print/%s.html' % l)]
    for f in glob.glob(OUT + 'cv/*.pdf'): os.remove(f)
    done = False
    for how in (with_chrome, with_playwright) if '--playwright' not in sys.argv else (with_playwright,):
        try:
            how(jobs); done = True; print('CV PDFs made with', how.__name__.replace('with_', '')); break
        except Exception as err:
            print('  could not make the CV PDFs with', how.__name__.replace('with_', '') + ':', err)
    shutil.rmtree(R + 'cv', ignore_errors=True)
    if done:
        os.makedirs(R + 'cv', exist_ok=True)
        for _, dst in jobs: shutil.copy(dst, R + 'cv/' + os.path.basename(dst))
    shutil.rmtree(OUT + 'cv-print', ignore_errors=True)   # only the PDFs go online


if __name__ == '__main__':
    main()
