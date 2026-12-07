/* Flipbook viewer: pre-rendered page images, CSS 3D page turns, no dependencies. */
(() => {
  const script = document.currentScript;
  const N = +script.dataset.pages;
  const RATIO = +script.dataset.ratio; // page width / height
  const $ = s => document.querySelector(s);
  const book = $('#book'), clip = $('#clip'), stage = $('#stage');
  const prevBtn = $('#prev'), nextBtn = $('#next'), scrub = $('#scrub'), label = $('#label');
  const thumbs = $('#thumbs'), thumbsInner = $('#thumbs-inner'), gridBtn = $('#grid'), fsBtn = $('#fs');
  const src = p => `pages/${String(p).padStart(2, '0')}.webp`;
  const flipMs = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--flip')) * 1000;

  let mode = null;   // 'double' (two-page spreads) or 'single' (one page at a time)
  let leaves = [];   // { el, flipped, token }
  let k = 0;         // number of leaves turned
  let maxK = 0;
  let zTop = 1000;
  let page = pageFromHash() || 1; // page to keep in view across rebuilds

  scrub.max = N;

  function pageFromHash() {
    const m = location.hash.match(/page=(\d+)/);
    return m ? Math.min(N, Math.max(1, +m[1])) : 0;
  }
  const kForPage = p => mode === 'double' ? Math.floor(p / 2) : p - 1;
  const pageForK = kk => mode === 'double' ? Math.max(1, 2 * kk) : kk + 1;

  function face(p, side) {
    const f = document.createElement('div');
    f.className = `face ${side}` + (p ? '' : ' empty');
    if (p) {
      const img = document.createElement('img');
      img.dataset.src = src(p);
      img.alt = `Page ${p}`;
      img.decoding = 'async';
      img.draggable = false;
      f.appendChild(img);
    }
    return f;
  }

  function build(newMode) {
    mode = newMode;
    book.className = 'book ' + mode;
    clip.classList.toggle('single', mode === 'single');
    book.replaceChildren();
    leaves = [];
    const pairs = [];
    if (mode === 'double') for (let i = 0; i < Math.ceil(N / 2); i++) pairs.push([2 * i + 1, 2 * i + 2 <= N ? 2 * i + 2 : null]);
    else for (let p = 1; p <= N; p++) pairs.push([p, null]);
    maxK = mode === 'double' ? Math.floor(N / 2) : N - 1;
    k = Math.min(maxK, Math.max(0, kForPage(page)));

    pairs.forEach(([a, b], i) => {
      const el = document.createElement('div');
      el.className = 'leaf';
      el.style.transition = 'none';
      el.append(face(a, 'front'), face(b, 'back'));
      const leaf = { el, flipped: i < k, token: 0 };
      el.classList.toggle('flipped', leaf.flipped);
      book.appendChild(el);
      leaves.push(leaf);
    });
    leaves.forEach((l, i) => restZ(l, i));
    book.style.transition = 'none';
    void book.offsetWidth; // apply the starting state without animating
    leaves.forEach(l => (l.el.style.transition = ''));
    book.style.transition = '';
    update();
  }

  function restZ(l, i) {
    l.el.style.zIndex = l.flipped ? i + 1 : 2 * leaves.length - i;
  }

  function turn(i, flip) {
    const l = leaves[i];
    const token = ++l.token;
    l.flipped = flip;
    l.el.style.zIndex = ++zTop;
    l.el.classList.remove('turning');
    void l.el.offsetWidth; // restart the shading animation
    l.el.classList.add('turning');
    l.el.classList.toggle('flipped', flip);
    setTimeout(() => {
      if (l.token !== token) return;
      l.el.classList.remove('turning');
      restZ(l, i);
    }, flipMs() + 60);
  }

  function flipTo(target) {
    target = Math.min(maxK, Math.max(0, target));
    if (target === k) return;
    const list = [];
    if (target > k) for (let i = k; i < target; i++) list.push([i, true]);
    else for (let i = k - 1; i >= target; i--) list.push([i, false]);
    const stagger = list.length > 1 ? Math.min(70, 450 / list.length) : 0;
    list.forEach(([i, f], n) => (n ? setTimeout(() => turn(i, f), n * stagger) : turn(i, f)));
    k = target;
    page = pageForK(k);
    update();
  }
  const next = () => flipTo(k + 1);
  const prev = () => flipTo(k - 1);

  function update() {
    let text, closedFront = false, closedBack = false;
    if (mode === 'double') {
      const left = 2 * k, right = 2 * k + 1;
      closedFront = k === 0;
      closedBack = right > N;
      text = closedFront ? `1 / ${N}` : closedBack ? `${N} / ${N}` : `${left}–${right} / ${N}`;
    } else {
      text = `${k + 1} / ${N}`;
    }
    book.classList.toggle('closed-front', closedFront);
    book.classList.toggle('closed-back', closedBack);
    book.style.transform = closedFront ? 'translateX(-25%)' : closedBack ? 'translateX(25%)' : '';
    label.textContent = text;
    prevBtn.disabled = k === 0;
    nextBtn.disabled = k === maxK;
    scrub.value = page;
    history.replaceState(null, '', page > 1 ? `#page=${page}` : location.pathname);
    loadNear();
    thumbsInner.querySelectorAll('button').forEach(b => {
      const p = +b.dataset.page;
      const visible = mode === 'double' ? (k === 0 ? p === 1 : p === 2 * k || p === 2 * k + 1) : p === page;
      b.classList.toggle('current', visible);
    });
  }

  function loadNear() {
    leaves.forEach((l, i) => {
      if (Math.abs(i - k) <= 3) l.el.querySelectorAll('img[data-src]').forEach(load);
    });
  }
  function load(img) { img.src = img.dataset.src; img.removeAttribute('data-src'); }

  function layout() {
    const cs = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const want = w >= 600 && w >= 1.3 * h * RATIO ? 'double' : 'single';
    if (want !== mode) build(want);
    const ph = Math.floor(mode === 'double' ? Math.min(h, w / (2 * RATIO)) : Math.min(h, w / RATIO));
    const bw = Math.floor(ph * RATIO) * (mode === 'double' ? 2 : 1);
    book.style.width = clip.style.width = bw + 'px';
    book.style.height = clip.style.height = ph + 'px';
  }

  // Thumbnails
  for (let p = 1; p <= N; p++) {
    const b = document.createElement('button');
    b.dataset.page = p;
    b.innerHTML = `<img loading="lazy" src="pages/t${String(p).padStart(2, '0')}.webp" alt="">Page ${p}`;
    b.addEventListener('click', () => { goPage(p); toggleThumbs(false); });
    thumbsInner.appendChild(b);
  }
  function toggleThumbs(show = thumbs.hidden) {
    thumbs.hidden = !show;
    if (show) (thumbsInner.querySelector('.current') || thumbsInner.firstChild).focus();
    else book.focus();
  }
  thumbs.addEventListener('click', e => { if (e.target === thumbs) toggleThumbs(false); });
  $('#thumbs-close').addEventListener('click', () => toggleThumbs(false));

  const goPage = p => flipTo(kForPage(p));

  // Input
  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  scrub.addEventListener('input', () => goPage(+scrub.value));
  gridBtn.addEventListener('click', () => toggleThumbs());
  if (document.documentElement.requestFullscreen) {
    fsBtn.addEventListener('click', () =>
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  } else fsBtn.hidden = true;

  let downX = null, swiped = false;
  book.addEventListener('pointerdown', e => { downX = e.clientX; swiped = false; });
  book.addEventListener('pointerup', e => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) > 40) { swiped = true; dx < 0 ? next() : prev(); }
  });
  book.addEventListener('click', e => {
    if (swiped) return;
    const r = book.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (mode === 'double') {
      if (book.classList.contains('closed-front')) return next();
      if (book.classList.contains('closed-back')) return prev();
      x < .5 ? prev() : next();
    } else x < .33 ? prev() : next();
  });

  document.addEventListener('keydown', e => {
    if (e.target === scrub || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!thumbs.hidden) { if (e.key === 'Escape') toggleThumbs(false); return; }
    const act = { ArrowRight: next, ArrowDown: next, PageDown: next, ' ': next,
      ArrowLeft: prev, ArrowUp: prev, PageUp: prev,
      Home: () => flipTo(0), End: () => flipTo(maxK) }[e.key];
    if (act && !(e.key === ' ' && e.target.tagName === 'BUTTON')) { e.preventDefault(); act(); }
  });

  window.addEventListener('hashchange', () => { const p = pageFromHash(); if (p && p !== page) goPage(p); });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });

  layout();
  // Fetch the remaining pages once the first spread is showing.
  window.addEventListener('load', () => setTimeout(() => document.querySelectorAll('img[data-src]').forEach(load), 800));
})();
