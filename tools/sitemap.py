#!/usr/bin/env python3
"""Write sitemap.xml at the repo root, listing every page of the site.

Run from the repo root after adding or removing a page:  python3 tools/sitemap.py
Each page's <lastmod> is the date of the last commit that changed its index.html
(today, for a page with uncommitted changes). The original 2005 presentations
(2005/thesis/webview/ and immersive/) are left out: they are marked noindex.
"""
import os
import subprocess
from datetime import date
from xml.sax.saxutils import escape

BASE = "https://aswartzell.net"
SKIP = ("webview", "immersive", ".git", "tools")


def lastmod(path):
    changed = subprocess.run(["git", "status", "--porcelain", "--", path],
                             capture_output=True, text=True).stdout.strip()
    if changed:
        return date.today().isoformat()
    out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", path],
                         capture_output=True, text=True).stdout.strip()
    return out or date.today().isoformat()


def pages():
    for root, dirs, files in os.walk("."):
        dirs[:] = sorted(d for d in dirs if d not in SKIP)
        if "index.html" in files:
            rel = os.path.relpath(root, ".").replace(os.sep, "/")
            yield ("/" if rel == "." else f"/{rel}/"), os.path.join(root, "index.html")


def main():
    entries = sorted(pages(), key=lambda p: (p[0] != "/", p[0]))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url, path in entries:
        lines.append(f"  <url><loc>{escape(BASE + url)}</loc><lastmod>{lastmod(path)}</lastmod></url>")
    lines.append("</urlset>")
    with open("sitemap.xml", "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"sitemap.xml: {len(entries)} pages")


if __name__ == "__main__":
    main()
