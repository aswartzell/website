// Stalker slideshow: 270 slides from the walk, with the twenty stops as chapters.
(function () {
  var TOTAL = 270, DELAY = 3500;
  var STOPS = [
    ['on/ libetta', '10:33', 1], ['biondo tevere', '10:36', 6], ['bank one', '10:44', 14], ['bank two', '10:53', 21],
    ['bridge', '11:04', 31], ['tiber ranch climb', '11:14', 55], ['santa passera', '11:57', 72], ['over rail', '12:03', 81],
    ['before overpass', '12:09', 91], ['overpass', '12:11', 100], ['cushy-door field', '12:12', 112], ['picnic hill', '13:09', 135],
    ['newton valley', '13:48', 151], ['cucco school', '13:58', 171], ['dog field', '14:10', 184], ['coffee break', '14:51', 207],
    ['horse field', '15:06', 211], ['modern house', '15:36', 221], ['goats', '15:53', 232], ['corviale', '16:03', 237]
  ];
  var $ = function (id) { return document.getElementById(id); };
  var img = $('slide'), scrub = $('scrub'), label = $('label'), sel = $('stops'), play = $('play');
  var n = 1, timer = null, cache = {};

  function src(k) { return '../img/s' + ('00' + k).slice(-3) + '.webp'; }
  function stopIndex(k) { var i = 0; while (i + 1 < STOPS.length && STOPS[i + 1][2] <= k) i++; return i; }
  function preload(k) { if (k >= 1 && k <= TOTAL && !cache[k]) { cache[k] = new Image(); cache[k].src = src(k); } }

  STOPS.forEach(function (s, i) {
    var o = document.createElement('option');
    o.value = i;
    o.textContent = (i + 1) + '. ' + s[0] + ' · ' + s[1];
    sel.appendChild(o);
  });

  function go(k, fromHash) {
    k = Math.max(1, Math.min(TOTAL, k | 0));
    n = k;
    var s = STOPS[stopIndex(n)];
    img.src = src(n);
    img.alt = 'Slide ' + n + ': ' + s[0] + ', ' + s[1];
    scrub.value = n;
    label.textContent = n + ' / ' + TOTAL + ' · ' + s[0] + ' ' + s[1];
    sel.value = stopIndex(n);
    $('prev').disabled = n === 1;
    $('next').disabled = n === TOTAL;
    if (!fromHash) history.replaceState(null, '', n === 1 ? location.pathname : '#' + n);
    preload(n + 1); preload(n + 2); preload(n - 1);
    if (n === TOTAL) stop();
  }
  function step(d) { go(n + d); if (timer) restart(); }

  function start() {
    if (n === TOTAL) go(1);
    play.innerHTML = '&#10074;&#10074;'; play.setAttribute('aria-label', 'Pause'); play.title = 'Pause';
    restart();
  }
  function restart() { clearInterval(timer); timer = setInterval(function () { go(n + 1); }, DELAY); }
  function stop() {
    clearInterval(timer); timer = null;
    play.innerHTML = '&#9654;'; play.setAttribute('aria-label', 'Play'); play.title = 'Play';
  }

  $('prev').onclick = $('hit-prev').onclick = function () { step(-1); };
  $('next').onclick = $('hit-next').onclick = function () { step(1); };
  play.onclick = function () { timer ? stop() : start(); };
  scrub.oninput = function () { go(+scrub.value); };
  sel.onchange = function () { go(STOPS[+sel.value][2]); sel.blur(); };
  $('fs').onclick = function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  };

  document.addEventListener('keydown', function (e) {
    if (e.target === sel || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { step(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { step(-1); e.preventDefault(); }
    else if (e.key === 'Home') go(1);
    else if (e.key === 'End') go(TOTAL);
    else if (e.key === ' ' && e.target === document.body) { timer ? stop() : start(); e.preventDefault(); }
  });

  var x0 = null;
  $('stage').addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  $('stage').addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    x0 = null;
  });

  window.addEventListener('hashchange', function () { go(parseInt(location.hash.slice(1), 10) || 1, true); });
  go(parseInt(location.hash.slice(1), 10) || 1, true);
})();
