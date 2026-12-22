# aswartzell.net

Personal site and portfolio of Andrew J. Swartzell. Plain static HTML/CSS/JS with no build step and no framework.
Every file in the repo is served as it is.

## Deploying

- Hostinger auto-deploys the `main` branch into `public_html` within about 30 seconds of a push.
  Pushing to `main` publishes the site, so only merge when the owner says to.
- Do the work on a feature branch, show it (screenshots), then merge to `main` when asked.
- Check the live site with `curl "https://aswartzell.net/<path>?t=$RANDOM"` after deploying.
  A check made in the first few seconds may still see the old version.
- `.htaccess` sends `www.` and `/…/index.html` to the bare `https://aswartzell.net/…/` address (one URL per page), and holds the redirects for old WordPress URLs, a 410 for `wp-admin` and friends, the custom 404,
  caching headers, and 404s for `/.git`, `/tools`, `README.md` and `CLAUDE.md`.

## Merging when other sessions have changed `main`

Several sessions may work on this site at once, each on its own branch. Before pushing to `main`:

1. `git fetch origin main`. If `main` has commits your branch lacks, merge `origin/main` into your branch;
   never force-push `main`.
2. Resolve conflicts hunk by hunk. Never take one side of a whole file (`git checkout --ours/--theirs`)
   for a page both sides edited: it silently throws away the other session's work.
   Most conflicts here are only the `?v=` stamps on stylesheet links: take either side, then re-run
   `python3 tools/cachebust.py`.
3. After merging, compare each page against both parents, e.g.
   `git diff <main-before> HEAD -- <page>` and `git diff <your-branch-before> HEAD -- <page>`.
   Every difference should be one you or the other session meant to make. Check in particular that
   figures, videos and sections added on either side are still there (`grep -c` for their file names).
4. Screenshot the pages both sides touched, then push.

This has gone wrong before: a merge replaced `2010/experimental-fabrication/index.html` with an older copy,
and the page lost its lead video and slip-cast photos until they were restored from history.
If something seems to be missing, `git log -p -- <page>` shows where it was added and which commit dropped it.

## Cache busting

Run `python3 tools/cachebust.py` after changing any `.css` or `.js` file, and commit the result.
It stamps `?v=<hash>` on every local stylesheet and script link (it skips `webview/` and `immersive/`).
HTML is served `no-cache`, while CSS and JS are cached for a year, so a link without a fresh stamp shows
stale styles.

## Site structure

```
index.html             Home: portrait, bio and résumé (links to every project page)
assets/style.css       Home page and 404 styles
assets/project.css     Shared styles for project pages
assets/project.js      Lightbox slideshow for project-page images (swipe, arrow buttons and keys, Esc)
assets/favicon.svg     "AJS" with a red bar; also apple-touch-icon.png and /favicon.ico
404.html               Custom not-found page
YEAR/PROJECT/          One folder per project, e.g. 2008/iconic-project/
  index.html           The project page
  img/*.webp           Gallery images
2005/thesis/           Sound Space (undergraduate thesis). Its own inline styles, plus:
  paper/               Flipbook of thesis_book.pdf
  webview/, immersive/ The original 2005 web presentations. Keep as they are (historical).
  model/               3D viewer of the formZ model (model.glb, three.js bundle in viewer.js)
  video/               Final review film (H.264/AAC MP4, +faststart) and poster
2010/telepresence/     Seminar essay: landing page, paper/ flipbook and the PDF
2009/generating-the-image-of-the-city/simulation/
                       The 2009 Processing sketches ported to JS (city.js, runs in a Web Worker),
                       plus processing-source.zip. The project page runs one as its lead.
tools/                 Helper scripts (not served)
api/mentat.php         Showtimes proxy for Mentat (aswartzell.github.io/mentat). Its SerpApi key is in
                       mentat-config.php one folder above public_html, never in the repo; its cache and
                       search budget are in mentat-cache/ next to it. Test with `php -S` and MENTAT_UPSTREAM.
api/mentat-status.php  Mentat plan status (cancelled or not). One JSON file per plan in mentat-cache/plans/,
                       holding only a hash of the organizer's plan key, the status and when it changed.
api/mentat-link.php    Mentat short links: stores an invite's or reply's data under a 12-character ID in
                       mentat-cache/links/ (deleted after 90 days), so texts carry …/mentat/#s/<id>.
robots.txt, sitemap.xml  For search engines; sitemap.xml is written by tools/sitemap.py
assets/og-image.jpg    1200×630 link-preview card for the homepage
```

## URLs

Every piece of work lives at `/YEAR/PROJECT/`, with a lowercase, hyphenated slug.
YEAR is the year the work was done, or the year it started for multi-year work.

## Design decisions

- **Look:** white background; Poppins 300/400/600 from Google Fonts. Colors are `--fg #1d1d1d`, `--muted #7a766f`,
  `--line #e4e2dd` and the accent `--red #b0242e`. Section labels are small uppercase, letter-spaced and muted,
  above a hairline rule. Content is 1080px wide and text columns are 680px.
- **Project page layout:**
  - a top bar holding one link back to the project's line in the résumé (`/#slug`, the `id` on its `<li>` in `index.html`;
    a new project page needs both): `<nav class="top has-eyebrow"><a class="eyebrow-link" href="/#slug">` with a `←` arrow
    at the left and the eyebrow (`Firm or Program · Place · Year`) centred on the page; the title sits about 10px below.
    The arrow's size and place match the `← Project` link on full-screen sub-pages.
  - an uppercase title ending in a red period: `<h1>Title<span>.</span></h1>`
  - a lead image and a few paragraphs of text
  - a facts list (`<dl class="facts">`: Program, Team, Architect of record, Duration, Status…)
  - a captioned gallery and the footer (no previous/next links; the résumé is the index)
- **Homepage:**
  - **Header:** the name heading is small and has no period. LinkedIn is in the top bar; no GitHub link.
  - **Bio:** third person, "more than two decades" of experience. Pickard Chilton is linked in the body text
    with a red underline.
  - **Résumé:** below the bio. Sections are Experience, Education, Credentials and memberships, Honors, Talks, Hackathons, Community,
    and Publications and writing. The name is followed by "AIA, LEED AP" (no comma), small and light but in the text color (`h1 .cred`).
    The AIA and International Living Future Institute memberships show no year on purpose (the owner
    prefers not to give them); don't ask for or add them.
    Talks and hackathons come from the owner's own decks and repos. Hackathon pages link a repo in a "Code" fact
    only when the owner has approved it (so far EZ-EC and GoRhinoGo); the résumé links to the pages, not to repos.
- **Résumé content:** no personal address, phone or email anywhere on the site. Project names in the résumé link to their pages. The Pickard Chilton list also includes the projects named in Andrew's bio on pickardchilton.com; those without a page here link to Pickard Chilton's project page (or are plain text if it has none) until a page is built.
  Academic projects are listed under their school. The Telepresence essay is under "Publications and writing",
  described as an essay, because it was not published. The Sound Space thesis book is listed there too, linking to its flipbook (`/2005/thesis/paper/`).
- **Copyright:** the footer on work done at Pickard Chilton reads `© YEAR Pickard Chilton`.
  Group projects (a Team or "In collaboration with" line in the facts) read `© YEAR Andrew J. Swartzell et al.`
  Everything else reads `© YEAR Andrew J. Swartzell`. The homepage footer shows the current year via script.
- **Image credits:** gallery captions credit their source in parentheses: (AJS) for Andrew's own work,
  (Pickard Chilton), (Payne/Rowlett), (ImageFiction) and so on. Leave out other people's precedent images.
- **Text:** third person and past tense. Describe status as of today, not as of the original portfolio.
  Check uncertain facts (dates, build status, names) with the owner rather than guessing.
- **Breadcrumbs:** full-screen sub-pages (flipbooks, 3D model) show `aswartzell.net / Project` at top left,
  which becomes `← Project` on phones.
- **Images:** WebP, at most 2000px on the long edge, quality around 82, `width`/`height` attributes set, and
  `loading="lazy"` below the fold.

## How to add things

### A new project page
1. Make `YEAR/slug/` and copy the `index.html` of the existing project page closest to it.
   For example, `2007/eighth-avenue-place/` is a professional project and `2010/complex-phenomena/` is academic.
2. Update `<title>`, the meta description, canonical and og tags, the JSON-LD block, the eyebrow, the title, the text, the facts and the footer.
   See "Search and link previews" below.
3. Put images in `img/` as WebP (see Images above). Gallery figures:
   - Landscape images (wider than 1.3:1) get `class="wide"`.
   - Portrait and square images pair up two per row.
   - A leftover single portrait or square image gets `class="solo"`.
   - Use `<h2>` inside the gallery to divide it into sections (see `2009/algorithmic-design-research/`).
4. Link the new page from the résumé in `index.html`.
5. Run `python3 tools/sitemap.py` (also after removing a page) and commit `sitemap.xml`.
6. Run `python3 tools/cachebust.py`, screenshot desktop (1280px) and phone (390px) widths, and check for console errors.

### A paper or book as a flipbook
1. Copy `2010/telepresence/` as a template: a landing page, a `paper/` folder and the PDF.
2. Run `python3 tools/pdf_to_flipbook.py file.pdf YEAR/slug/paper`, then put the printed
   `data-pages`/`data-ratio` on the `<script src="viewer.js">` tag. Update the page count in `max=` and the label.
3. Set the breadcrumb's parent name and the PDF links in `paper/index.html`.

### Files for an existing project
Add images to the project's `img/` folder and a `<figure>` to its gallery. Put downloads (PDF, video) in the
project folder and link them from the page. Encode videos as H.264/AAC MP4 with `-movflags +faststart` and a WebP poster.

## Search and link previews

Every page's `<head>` carries:
- a unique `<title>` and a meta description of at most about 160 characters (longer ones are cut off in results);
- `<link rel="canonical">` with the page's full `https://aswartzell.net/…/` URL;
- `og:title`, `og:description`, `og:image` (absolute URL), `og:url` (= canonical), `og:type`, `og:site_name` and
  `twitter:card` (`summary_large_image`). A page with no image of its own gets a 1200×630 text card in `img/og.jpg`
  (see `2023/xrvz/`);
- a JSON-LD block: a `BreadcrumbList` (aswartzell.net › Project › sub-page), and on project pages a `CreativeWork`
  whose `creator` is the person `https://aswartzell.net/#person` for solo work, or `contributor` for group and
  Pickard Chilton work (which also names Pickard Chilton as `copyrightHolder`). The homepage holds the full `Person`.

Full-screen viewers with no visible title (model, simulation) have a visually hidden `<h1 class="vh">`.
The original 2005 presentations (`webview/`, `immersive/`) send `X-Robots-Tag: noindex` from their own `.htaccess`.
Lead videos carry `style="--ar: W / H; --w: Wpx"` so they take their space before they load (see `.lead video` in `project.css`).

## Testing

No local web server is used. Load pages in Playwright by routing a fake origin to the files on disk
(e.g. `context.route('http://site.test/**', …)`), so that root-relative paths like `/assets/…` work.

## Sources not in the repo

The 2004–2010 project pages came from the PDFs Portfolio_10, Swartzell_Portfolio_08_Print and PDF Portfolio2 in the owner's
Google Drive. They also list about a dozen other Pickard Chilton projects by name only, with no images
(Kingdom Tower, CMA Tower, 801 Marquette, ConocoPhillips…). Those can become pages if the owner supplies material.
