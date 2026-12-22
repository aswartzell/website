// Gallery slideshow: click an image to open it full screen, then swipe (phone or
// trackpad), use the arrows or the arrow keys to move between images.
// Click the background, press Esc or × to close.
(function () {
  var imgs = [].slice.call(document.querySelectorAll('.lead img, .gallery img'));
  if (!imgs.length) return;

  var box = document.createElement('div');
  box.className = 'lb';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Image viewer');
  box.innerHTML =
    '<div class="lb-track"></div>' +
    '<button type="button" class="lb-close" aria-label="Close">&times;</button>' +
    '<button type="button" class="lb-prev" aria-label="Previous image">&larr;</button>' +
    '<button type="button" class="lb-next" aria-label="Next image">&rarr;</button>' +
    '<div class="lb-count" aria-live="polite"></div>';
  document.body.appendChild(box);

  var track = box.querySelector('.lb-track');
  var count = box.querySelector('.lb-count');
  var i = 0;

  imgs.forEach(function (im) {
    var slide = document.createElement('figure');
    slide.className = 'lb-slide';
    var big = document.createElement('img');
    big.src = im.getAttribute('src');
    big.alt = im.alt;
    big.loading = 'lazy';
    big.decoding = 'async';
    slide.appendChild(big);
    var fc = im.closest('figure') && im.closest('figure').querySelector('figcaption');
    if (fc && fc.textContent.trim()) {
      var cap = document.createElement('figcaption');
      cap.textContent = fc.textContent;
      slide.appendChild(cap);
    }
    track.appendChild(slide);
  });
  if (imgs.length < 2) box.classList.add('single');

  function label() { count.textContent = (i + 1) + ' / ' + imgs.length; }
  function go(n, smooth) {
    i = (n + imgs.length) % imgs.length;
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    label();
  }
  function open(n) {
    box.classList.add('open');
    document.documentElement.classList.add('lb-lock');
    go(n, false);
    box.querySelector('.lb-close').focus({ preventScroll: true });
  }
  function close() {
    box.classList.remove('open');
    document.documentElement.classList.remove('lb-lock');
  }

  imgs.forEach(function (im, n) {
    im.addEventListener('click', function () { open(n); });
  });

  // Keep the counter right while swiping.
  var tick = 0;
  track.addEventListener('scroll', function () {
    if (tick) return;
    tick = requestAnimationFrame(function () {
      tick = 0;
      var n = Math.round(track.scrollLeft / track.clientWidth);
      if (n !== i && n >= 0 && n < imgs.length) { i = n; label(); }
    });
  }, { passive: true });

  box.querySelector('.lb-prev').addEventListener('click', function (e) { e.stopPropagation(); go(i - 1, true); });
  box.querySelector('.lb-next').addEventListener('click', function (e) { e.stopPropagation(); go(i + 1, true); });
  box.querySelector('.lb-close').addEventListener('click', function (e) { e.stopPropagation(); close(); });
  track.addEventListener('click', close);

  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1, true); }
  });

  // Stay on the same image if the window is resized or the phone is turned.
  window.addEventListener('resize', function () {
    if (box.classList.contains('open')) go(i, false);
  });
})();
