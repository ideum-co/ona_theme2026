/**
 * ONA smooth scroll + parallax — the "Lightship" feel, adapted for Shopify.
 *
 * Two things the theme's reveal engine (reveal-on-scroll.js) does not do:
 *   1. Momentum smooth scroll, via Lenis (assets/lenis.min.js, loaded first).
 *      Lenis keeps the NATIVE scrollbar and scroll position and only eases the
 *      wheel/touch delta, so `position: sticky`/`fixed`, the header and the
 *      cart/menu drawers keep working -- unlike Locomotive, which transforms the
 *      scroll container and breaks them. That is why we use Lenis, not the stack
 *      the reference site (lightshiprv.com) happens to ship.
 *   2. A light parallax on `[data-parallax]` media.
 *
 * Hard guards -- we never fight the platform:
 *   - prefers-reduced-motion: reduce  -> do nothing; native scroll, no parallax.
 *   - Shopify.designMode (theme editor) -> do nothing; the editor needs the real
 *     scrollbar to place and scroll-into-view sections.
 *   - no Lenis global (asset blocked / failed) -> bail; native scroll stays.
 *
 * Exposes window.OnaMotion = { lenis, start(), stop() } so drawers/modals can
 * pause momentum while they are open.
 */
(function () {
  'use strict';

  var reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inEditor = !!(window.Shopify && window.Shopify.designMode);

  if (reduceMotion || inEditor || typeof window.Lenis === 'undefined') return;

  // Expo-out: arrives almost at once, then settles -- the reference site's curve.
  function expoOut(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  var lenis = new window.Lenis({
    duration: 1.1,
    easing: expoOut,
    smoothWheel: true,
    // Leave touch to the OS: hijacked momentum on phones feels worse than native.
    smoothTouch: false,
    touchMultiplier: 1.6,
    wheelMultiplier: 1,
  });

  var rafId;
  function raf(time) {
    lenis.raf(time);
    rafId = window.requestAnimationFrame(raf);
  }
  rafId = window.requestAnimationFrame(raf);

  // --- Let overlays scroll natively ----------------------------------------
  // Mark known scrollable overlays with data-lenis-prevent so Lenis never eats
  // their scroll. We DELIBERATELY do not stop Lenis globally when a "modal" is
  // open: that mechanism froze the whole page twice, because ONA keeps a custom
  // `.coffee-quiz__modal[aria-modal="true"]` permanently in the DOM (and native
  // drawers can be left [open]). Any element that must own scroll carries
  // data-lenis-prevent; the theme's own drawers lock body scroll themselves.
  // There is no longer any code path that can leave scroll locked.
  var OVERLAY_SCROLLERS = [
    '.cart-drawer',
    '.menu-drawer',
    '.drawer__inner',
    'dialog [data-overflow]',
    '.predictive-search',
    '.predictive-search__results',
    '.coffee-quiz__modal',
  ];
  function markOverlays(root) {
    var scope = root && root.querySelectorAll ? root : document;
    OVERLAY_SCROLLERS.forEach(function (sel) {
      scope.querySelectorAll(sel).forEach(function (el) {
        el.setAttribute('data-lenis-prevent', '');
      });
    });
  }
  markOverlays(document);

  // Kept only so other code (OnaMotion.stop/start) can still pause momentum
  // explicitly, e.g. a bespoke overlay. Nothing pauses it automatically.
  var paused = false;

  // --- Smooth same-page anchor jumps ---------------------------------------
  function headerOffset() {
    var h = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--header-height')
    );
    return isNaN(h) ? 0 : h;
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-no-smooth')) return;
    var id = link.getAttribute('href');
    if (!id || id === '#') return;
    var target;
    try {
      target = document.querySelector(id);
    } catch (err) {
      return;
    }
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: -headerOffset() - 8 });
  });

  // --- Light parallax on [data-parallax] -----------------------------------
  // translateY proportional to the element's distance from the viewport centre,
  // so it reads 0 when centred and drifts gently at the edges. Pair with a small
  // scale in CSS so a cover image never exposes an edge gap.
  // The hero's cover media gets the signature slow drift. We tag it here rather
  // than thread data-parallax through hero.liquid's dozen media variants; it is
  // object-fit:cover inside an overflow:hidden wrapper, so the CSS scale buffer
  // keeps the drift from ever exposing an edge. Both the desktop and mobile copy
  // are in the DOM (CSS hides one) -- tagging both is harmless.
  function tagHeroMedia(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('.hero__media').forEach(function (el) {
      if (!el.hasAttribute('data-parallax')) {
        el.setAttribute('data-parallax', '');
        el.setAttribute('data-parallax-speed', '0.04');
      }
    });
  }
  tagHeroMedia(document);

  var parallax = [];
  function collectParallax(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('[data-parallax]').forEach(function (el) {
      if (parallax.indexOf(el) === -1) parallax.push(el);
    });
  }
  collectParallax(document);

  function applyParallax() {
    if (!parallax.length) return;
    var mid = window.innerHeight / 2;
    for (var i = 0; i < parallax.length; i++) {
      var el = parallax[i];
      // Let a section's reveal entrance finish before parallax takes over its
      // transform -- otherwise the two fight over the same property on arrival.
      if (el.closest('[data-reveal]:not(.is-revealed)')) continue;
      var rect = el.getBoundingClientRect();
      // Skip work when far off-screen.
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) continue;
      var speed = parseFloat(el.getAttribute('data-parallax-speed')) || 0.08;
      var elMid = rect.top + rect.height / 2;
      var shift = (mid - elMid) * speed;
      el.style.transform = 'translate3d(0, ' + shift.toFixed(2) + 'px, 0)';
    }
  }
  lenis.on('scroll', applyParallax);
  applyParallax();

  // Re-arm overlays + parallax when a section re-renders (theme editor / AJAX).
  document.addEventListener('shopify:section:load', function (e) {
    markOverlays(e.target);
    tagHeroMedia(e.target);
    collectParallax(e.target);
  });

  window.OnaMotion = {
    lenis: lenis,
    stop: function () {
      lenis.stop();
      paused = true;
    },
    start: function () {
      lenis.start();
      paused = false;
    },
  };
})();
