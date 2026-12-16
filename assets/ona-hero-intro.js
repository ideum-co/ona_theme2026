/**
 * Hero intro sequence (homepage only). The inline script in snippets/ona-hero-intro
 * .liquid has already decided WHETHER to play -- it shows the overlay and adds
 * `ona-intro-active` to <html> only when motion is allowed and the intro has not
 * run this session, arming a 4s failsafe that lifts the overlay if this module
 * never checks in. This module runs the sequence:
 *
 *   1. Split the hero title into words (hidden start state via .ona-word in CSS).
 *   2. Suppress the theme's own hero load animation on the title/subtitle/buttons,
 *      so our sequence owns the entrance instead of doubling it.
 *   3. Lift the loader, then settle the title in word by word, subtitle + buttons
 *      just after.
 *
 * It is purely additive: the hidden states only exist once this splits the title,
 * so if the module is blocked or throws, the title shows plainly and the overlay is
 * lifted (here or by the failsafe). Never leaves content hidden behind motion.
 */
(function () {
  'use strict';

  var html = document.documentElement;
  var overlay = document.getElementById('ona-hero-intro');

  // Only proceed if the inline script armed the intro (motion allowed, once/session).
  if (!overlay || !html.classList.contains('ona-intro-active')) return;

  function clearFailsafe() {
    try {
      window.clearTimeout(window.__onaIntroFailsafe);
    } catch (e) {}
  }

  function reveal() {
    document
      .querySelectorAll('.ona-word, .ona-reveal-blk')
      .forEach(function (el) {
        el.classList.add('is-in');
      });
  }

  function teardown() {
    if (overlay && overlay.parentNode) overlay.remove();
    html.classList.remove('ona-intro-active');
    try {
      sessionStorage.setItem('ona-intro-shown', '1');
    } catch (e) {}
  }

  try {
    var hero = document.querySelector('.hero--animate-content, .hero, [class*="hero"]');
    var wrap = hero && (hero.querySelector('.hero__content-wrapper') || hero);

    var title = null;
    var para = null;
    var buttons = [];

    if (wrap) {
      var heads = wrap.querySelectorAll(
        '.text-block.h0, .text-block.h1, .text-block.h2, .text-block.h3, .text-block:first-child, h1, h2'
      );
      title = heads[0] || null;
      para =
        [].slice
          .call(wrap.querySelectorAll('.text-block.paragraph, .text-block.rte, p'))
          .filter(function (el) {
            return el !== title && el.textContent.trim().length > 30;
          })[0] || null;
      buttons = [].slice.call(wrap.querySelectorAll('.button, a[class*="button"]')).slice(0, 3);
    }

    // No hero to animate: lift the loader at once rather than sit on an empty page.
    if (!title) {
      overlay.classList.add('is-out');
      window.setTimeout(teardown, 1100);
      clearFailsafe();
      return;
    }

    // Our sequence owns the entrance -- stop the theme's own hero load animation on
    // just these elements so the two do not stack.
    [title, para].concat(buttons).forEach(function (el) {
      if (el) el.style.animation = 'none';
    });

    // Split the title into words across its text nodes (keeps any inner styling spans).
    var idx = 0;
    var walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      if (!text.trim()) return;
      var frag = document.createDocumentFragment();
      text.split(/(\s+)/).forEach(function (token) {
        if (token === '') return;
        if (/^\s+$/.test(token)) {
          frag.appendChild(document.createTextNode(token));
          return;
        }
        var word = document.createElement('span');
        word.className = 'ona-word';
        word.style.setProperty('--i', idx++);
        word.textContent = token;
        frag.appendChild(word);
      });
      node.parentNode.replaceChild(frag, node);
    });
    title.style.opacity = '1';

    if (para) {
      para.classList.add('ona-reveal-blk');
      para.style.setProperty('--base', idx * 95 + 300 + 'ms');
    }
    buttons.forEach(function (b, i) {
      b.classList.add('ona-reveal-blk');
      b.style.setProperty('--base', idx * 95 + 440 + i * 90 + 'ms');
    });

    // Hold the mark, then lift the loader and settle the content in behind it.
    window.setTimeout(function () {
      overlay.classList.add('is-out');
      // Remove as soon as the lift finishes; a timed fallback covers a browser
      // that never fires transitionend (or throttles it in a background tab).
      overlay.addEventListener('transitionend', teardown, { once: true });
      window.setTimeout(reveal, 180);
      window.setTimeout(teardown, 1500);
      clearFailsafe();
    }, 1150);
  } catch (error) {
    // Anything unexpected: show everything, lift the loader, stand down.
    reveal();
    teardown();
    clearFailsafe();
  }
})();
