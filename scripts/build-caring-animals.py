"""Build the standalone Cloudflare copy of caring-animals/ into the folder given as the first argument.

Differences from the Batrovci copy: no analytics, and links point to full addresses.
"""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "caring-animals"
OUT = Path(sys.argv[1])
BATROVCI = "https://ulazimo.github.io/batrovci/"
SITE = "https://caring-animals.pages.dev/"

if OUT.exists():
    sys.exit(f"{OUT} already exists; choose a new folder")
shutil.copytree(GAME, OUT, ignore=shutil.ignore_patterns("CREDITS.md"))
shutil.copy(GAME / "CREDITS.md", OUT / "CREDITS.txt")
shutil.copy(ROOT / "favicon.svg", OUT)
(OUT / "404.html").write_text('<!DOCTYPE html><title>Not found</title><p>Not found. <a href="/">Play Caring Animals</a></p>\n')

html = (GAME / "index.html").read_text(encoding="utf-8")
html = html.replace(BATROVCI + "caring-animals/", SITE)
html = re.sub(r"<!-- GA4 -->.*?<!-- /GA4 -->\n", '<link rel="icon" href="favicon.svg">\n', html, flags=re.S)
html = re.sub(r"<!-- FIREBASE TRACKING -->.*?(?=</body>)", "", html, flags=re.S)
html = html.replace('href="../index.html"', f'href="{BATROVCI}"').replace("CREDITS.md", "CREDITS.txt")
for leftover in ("../", "gtag", "initTracking"):
    if leftover in html:
        sys.exit(f"index.html still contains {leftover!r}; update this script")
(OUT / "index.html").write_text(html, encoding="utf-8")
