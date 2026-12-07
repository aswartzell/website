#!/usr/bin/env python3
"""Stamp local CSS/JS references in the site's HTML with ?v=<content hash>.

Run from the repo root after editing any .css or .js file:
    python3 tools/cachebust.py
A changed file gets a new URL, so browsers fetch it instead of using a cached copy.
The original 2005 pages (webview/, immersive/) are left alone.
"""
import hashlib, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = ('/webview/', '/immersive/', '/.git/', '/tools/')
REF = re.compile(r'((?:href|src)=")([^":?#]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')

def stamp(html_path):
    text = html_path.read_text(encoding='utf-8')
    def sub(m):
        ref = m.group(2)
        target = (ROOT / ref.lstrip('/')) if ref.startswith('/') else (html_path.parent / ref)
        if not target.is_file():
            return m.group(0)
        v = hashlib.md5(target.read_bytes()).hexdigest()[:8]
        return f'{m.group(1)}{ref}?v={v}{m.group(3)}'
    new = REF.sub(sub, text)
    if new != text:
        html_path.write_text(new, encoding='utf-8')
        print('updated', html_path.relative_to(ROOT))

for p in sorted(ROOT.rglob('*.html')):
    if not any(s in str(p) for s in SKIP):
        stamp(p)
