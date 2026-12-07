#!/usr/bin/env python3
"""Render a PDF into page images for the flipbook viewer (see 2010/telepresence/paper/).

    python3 tools/pdf_to_flipbook.py path/to/file.pdf YEAR/PROJECT/paper

Writes pages/01.webp ... (1400px wide) and pages/t01.webp ... (thumbnails) into the target folder,
and prints the data-pages and data-ratio values for the <script> tag in its index.html.
Needs poppler-utils (pdftoppm) and Pillow.
"""
import pathlib, subprocess, sys, tempfile
from PIL import Image

pdf, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
WIDTH = 1400
(out / 'pages').mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['pdftoppm', '-r', '220', '-png', str(pdf), f'{tmp}/p'], check=True)
    files = sorted(pathlib.Path(tmp).glob('p-*.png'))
    for n, f in enumerate(files, 1):
        im = Image.open(f).convert('RGB')
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
        im.save(out / 'pages' / f'{n:02d}.webp', 'WEBP', quality=84, method=6)
        im.thumbnail((150, 300))
        im.save(out / 'pages' / f't{n:02d}.webp', 'WEBP', quality=80)
        if n == 1:
            ratio = WIDTH / Image.open(out / 'pages' / '01.webp').height
print(f'data-pages="{len(files)}" data-ratio="{ratio:.4f}"')
