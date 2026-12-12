document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.getElementById('menu-toggle');
  document.querySelectorAll('.menu-overlay a').forEach(function (a) {
    a.addEventListener('click', function () { if (toggle) toggle.checked = false; });
  });
  // Opening splash: play once per browser session, never replay afterwards.
  var root = document.documentElement, seen = false;
  try { seen = sessionStorage.getItem('ks-splash') === '1'; sessionStorage.setItem('ks-splash', '1'); } catch (e) {}
  if (seen) { root.classList.add('no-splash'); }
  else { setTimeout(function () { root.classList.add('no-splash'); }, 2700); }
});

/* 「コンセプトを見る」「あゆみを見る」: 別ページへ移動せず、その下に内容を開く。
   JavaScriptが動かない場合は、通常のリンクとしてそれぞれのページへ移動する。 */
[].forEach.call(document.querySelectorAll('[data-expand]'), function (btn) {
  var box = document.getElementById(btn.getAttribute('data-expand'));
  if (!box) return;
  var label = btn.innerHTML;
  function set(open) {
    box.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.innerHTML = open ? '閉じる <i>↑</i>' : label;
    btn.style.display = open ? 'none' : '';   // ここの「閉じる」は出さない
    window.dispatchEvent(new Event('resize'));   // 開いた部分の表示アニメーションを動かす
  }
  btn.setAttribute('role', 'button');
  btn.setAttribute('aria-controls', box.id);
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', function (e) {
    e.preventDefault();
    var open = box.hidden;
    set(open);
    if (open) box.scrollIntoView();
  });
  box.querySelector('[data-close]').addEventListener('click', function () {
    set(false);
    btn.scrollIntoView({ block: 'center' });
    btn.focus({ preventScroll: true });
  });
});

/* Scroll motion fallback for browsers without CSS scroll-driven animations
   (iPhone / iPad Safari etc.). Content is visible by default; anything that
   goes wrong simply leaves the page in its normal, fully visible state. */
(function () {
  var root = document.documentElement;
  try {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) return;

    var SEL = '.entry-card, .ig-tile, .campaign, .profile-grid, .sec-head, .split, .flow li, .menu-card, .band > .wrap';
    var fx = [].slice.call(document.querySelectorAll(SEL));
    var cl = [].slice.call(document.querySelectorAll('.cl'));
    if (!fx.length && !cl.length) return;
    var ticking = false;

    function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }

    function update() {
      ticking = false;
      var vh = window.innerHeight || root.clientHeight;
      fx = fx.filter(function (el) {
        if (!visible(el)) return true;                 // on a page that is not shown yet
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.92) {
          el.classList.add('fx-in');
          setTimeout(function () { el.classList.remove('fx', 'fx-in'); }, 1100);
          return false;
        }
        return true;
      });
      cl.forEach(function (el) {
        if (!visible(el)) return;
        var r = el.getBoundingClientRect();
        var p = (vh - r.top) / (vh + r.height);        // 0 entering … 1 leaving
        p = Math.max(0, Math.min(1, p));
        var d = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 30;
        el.style.transform = 'translate3d(0,' + (d * (1 - 2 * p)).toFixed(1) + 'px,0)';
      });
    }
    function req() { if (!ticking) { ticking = true; (window.requestAnimationFrame || setTimeout)(update); } }

    // hide only what is currently below the fold, so the first screen is never blank
    var vh0 = window.innerHeight || root.clientHeight;
    fx.forEach(function (el) {
      if (visible(el) && el.getBoundingClientRect().top < vh0 * 0.92) return;
      el.classList.add('fx');
    });
    fx = fx.filter(function (el) { return el.classList.contains('fx'); });
    root.classList.add('js-fx');

    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    window.addEventListener('load', req);
    window.addEventListener('hashchange', function () { setTimeout(req, 30); });
    req();
  } catch (e) {
    root.classList.remove('js-fx');
    [].forEach.call(document.querySelectorAll('.fx'), function (el) { el.classList.remove('fx'); });
  }
})();

/* ==========================================================================
   Scroll motion for type and photographs (character rise, block fade-up,
   photo wipe). Everything is visible by default; if anything fails or the
   visitor prefers reduced motion, the page simply stays as it is.
   ========================================================================== */
(function () {
  var root = document.documentElement;
  try {
    // Phones often have "reduce motion" / battery-saver switched on. Instead of showing
    // nothing, those devices get a gentle fade-in only (no movement). ?motion=full or
    // ?motion=soft in the address forces a mode, handy for checking on a device.
    var qs = (location.search || '');
    var soft = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (/[?&]motion=full/.test(qs)) soft = false;
    if (/[?&]motion=soft/.test(qs)) soft = true;
    if (soft) root.classList.add('mv-soft');

    var SPLIT = '.sec-en, .page-title, .split-title, .room-cap h2, .tel-lead, .band h2, .campaign h3, .profile-text h3, .prose h2, .reco-head';
    var UP = '.prose > p, .prose > ul, .prose > .ptable, .prose > .fine, .split-body > *, .sec-lede, .campaign-note, .profile-text > p, .profile-text > .profile-role, .profile-text .more, ' +
             '.reco-list li, .timeline li, .quals li, .info > div, .faq details, .page-sub, .room-cap > .room-en, .room-cap > p, .tel-callout > *, .fsitemap > div, .footer-bottom, .cta-pair, .page-nav, .blockquote, blockquote, .center > .btn';
    var IMG = 'main img:not(.room img):not(.splash img), .ig-tile img';
    var HEAD = '.sec-head';

    var JA = /[^\x00-\x7F]/;
    function splitNode(el) {
      var n = 0;
      (function walk(node) {
        [].slice.call(node.childNodes).forEach(function (c) {
          if (c.nodeType === 3) {
            var txt = c.nodeValue; if (!txt.trim()) return;
            var frag = document.createDocumentFragment();
            var re = /[A-Za-z0-9.,'’&+\-]+|\s+|[\s\S]/g, m;
            while ((m = re.exec(txt))) {
              var t = m[0];
              if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); continue; }
              var mk = function (ch) { var s = document.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--d', Math.min(n * 38, 760) + 'ms'); s.textContent = ch; n++; return s; };
              if (t.length > 1 && !JA.test(t)) {
                var w = document.createElement('span'); w.className = 'mv-word';
                t.split('').forEach(function (ch) { w.appendChild(mk(ch)); });
                frag.appendChild(w);
              } else { frag.appendChild(mk(t)); }
            }
            c.parentNode.replaceChild(frag, c);
          } else if (c.nodeType === 1 && c.tagName !== 'BR') { walk(c); }
        });
      })(el);
    }

    var items = [];
    function add(el, kind) {
      if (!el || el.__mv) return; el.__mv = 1;
      if (kind === 'split') {
        if (/^H[1-6]$/.test(el.tagName)) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
        splitNode(el); el.classList.add('mv-split');
      } else if (kind === 'up') {
        var sibs = el.parentNode ? [].slice.call(el.parentNode.children) : [el];
        el.style.setProperty('--d', Math.min(sibs.indexOf(el) % 6, 5) * 70 + 'ms'); el.classList.add('mv-up');
      } else if (kind === 'img') { el.classList.add('mv-img'); }
      else if (kind === 'head') { el.classList.add('mv-head'); }
      el.classList.add('mv-hide'); items.push(el);
    }
    [].forEach.call(document.querySelectorAll(SPLIT), function (e) { if (!e.closest('.vcap,.vbig,.menu-overlay')) add(e, 'split'); });
    [].forEach.call(document.querySelectorAll(UP), function (e) { if (!e.__mv && !e.closest('.menu-overlay,.hero')) add(e, 'up'); });
    [].forEach.call(document.querySelectorAll(IMG), function (e) { if (!e.closest('.hero')) add(e, 'img'); });
    [].forEach.call(document.querySelectorAll(HEAD), function (e) { add(e, 'head'); });
    if (!items.length) return;
    root.classList.add('js-mv');

    function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
    var ticking = false;
    function reveal(el) {
      el.classList.add('mv-in');
      setTimeout(function () { el.classList.remove('mv-hide', 'mv-in', 'mv-img', 'mv-up', 'mv-head'); }, 2600);
    }
    function check() {
      ticking = false;
      var vh = window.innerHeight || root.clientHeight;
      // at the very bottom of the page, anything on screen counts as reached
      var atEnd = (window.pageYOffset || root.scrollTop) + vh >= root.scrollHeight - 4;
      items = items.filter(function (el) {
        if (!visible(el)) return true;
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.93 && r.bottom > 0) { reveal(el); return false; }
        if (atEnd && r.top < vh) { reveal(el); return false; }
        if (r.bottom <= 0) { reveal(el); return false; }  // already scrolled past
        return true;
      });
    }
    function req() { if (!ticking) { ticking = true; (window.requestAnimationFrame || setTimeout)(check); } }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    window.addEventListener('load', req);
    window.addEventListener('hashchange', function () { setTimeout(req, 40); });
    setTimeout(req, 260);                         // first screen: play the intro right after load
    setTimeout(function () { items.forEach(function (el) { if (visible(el) && el.getBoundingClientRect().top < (window.innerHeight || 800)) reveal(el); }); }, 7000);
  } catch (e) {
    root.classList.remove('js-mv', 'mv-soft');
    [].forEach.call(document.querySelectorAll('.mv-hide'), function (el) { el.classList.remove('mv-hide'); });
  }
})();
