# aswartzell.net

A static one-page personal site. No build step: `index.html`, `assets/` and `.htaccess` are served as they are.

## Deploy (Hostinger)

hPanel → Websites → aswartzell.net → Advanced → **Git**:
- Repository: `https://github.com/aswartzell/website` (the repo is private, so add Hostinger's deploy key to GitHub under Settings → Deploy keys)
- Branch: `main`, Directory: leave blank (deploys into `public_html`)
- Turn on **Auto Deployment** and add its webhook URL to GitHub (Settings → Webhooks) so each push to `main` goes live.

Hostinger's Git deploy needs `public_html` to be empty. Back up the old WordPress install before you clear it.
