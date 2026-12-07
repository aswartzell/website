// Click a gallery image to view it full screen; click, Esc or × to close, arrow keys to step.
(function () {
  var imgs = [].slice.call(document.querySelectorAll('.lead img, .gallery img'));
  if (!imgs.length) return;
  var box = document.createElement('div');
  box.className = 'lb';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<button type="button" aria-label="Close">&times;</button><img alt=""><p></p>';
  document.body.appendChild(box);
  var big = box.querySelector('img'), cap = box.querySelector('p'), i = 0;
  function show(n) {
    i = (n + imgs.length) % imgs.length;
    big.src = imgs[i].currentSrc || imgs[i].src;
    big.alt = imgs[i].alt;
    var fc = imgs[i].closest('figure').querySelector('figcaption');
    cap.textContent = fc ? fc.textContent : '';
    box.classList.add('open');
  }
  function close() { box.classList.remove('open'); }
  imgs.forEach(function (im, n) { im.addEventListener('click', function () { show(n); }); });
  box.addEventListener('click', close);
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(i + 1);
    if (e.key === 'ArrowLeft') show(i - 1);
  });
})();
