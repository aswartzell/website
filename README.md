# aswartzell.net

A static personal site and portfolio. No build step: every file is served as it is.
See `CLAUDE.md` for the site structure, design decisions and how to add work.

## Deploy (Hostinger)

hPanel → Websites → aswartzell.net → Advanced → **Git**:
- Repository: `https://github.com/aswartzell/website` (the repo is private, so add Hostinger's deploy key to GitHub under Settings → Deploy keys)
- Branch: `main`, Directory: leave blank (deploys into `public_html`)
- Turn on **Auto Deployment** and add its webhook URL to GitHub (Settings → Webhooks) so each push to `main` goes live.

Hostinger's Git deploy needs `public_html` to be empty. Back up the old WordPress install before you clear it.

## Cache busting

After editing any `.css` or `.js` file, run `python3 tools/cachebust.py` from the repo root and
commit the result. It adds `?v=<hash>` to each stylesheet and script link, so browsers fetch the new
file. HTML is served with `Cache-Control: no-cache` (see `.htaccess`), so pages are re-checked on
every visit.
