// Keep the slider's own transforms and the original accessible heading intact.
(function () {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  if (!motion.matches || !window.IntersectionObserver || !Element.prototype.animate) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const carousel = entry.target;
      observer.unobserve(carousel);
      if (!motion.matches || carousel.matches(':focus-within')) continue;
      const learn = carousel.id.endsWith('__learn_with_ona');
      const story = carousel.matches('.story-video__intro');
      const heading = carousel.querySelector('.story-video__heading, .collection-carousel__heading, h1, h2, h3, h4');
      const animations = [];
      const ease = 'cubic-bezier(.2,.75,.25,1)';
      if (heading && !heading.querySelector('a') && heading.textContent.length <= 80) {
        const original = document.createElement('span');
        original.className = 'visually-hidden';
        original.append(...heading.childNodes);
        const visual = original.cloneNode(true);
        visual.removeAttribute('class');
        visual.setAttribute('aria-hidden', 'true');
        const walker = document.createTreeWalker(visual, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        let index = 0;
        for (const node of nodes) {
          const fragment = document.createDocumentFragment();
          for (const token of node.data.split(/(\s+)/u)) {
            if (!token.trim()) {
              fragment.append(token);
              continue;
            }
            const word = document.createElement('span');
            word.style.whiteSpace = 'nowrap';
            for (const char of token) {
              const letter = document.createElement('span');
              letter.style.display = 'inline-block';
              letter.textContent = char;
              word.append(letter);
              animations.push(letter.animate([
                { opacity: 0, transform: 'translateY(.6em)' },
                { opacity: 1, transform: 'none' }
              ], { duration: 650, delay: Math.min(index++ * 24, 540), easing: ease, fill: 'backwards' }));
            }
            fragment.append(word);
          }
          node.replaceWith(fragment);
        }
        heading.append(original, visual);
        Promise.allSettled(animations.map(a => a.finished)).then(() => heading.replaceChildren(...original.childNodes));
      }
      const cards = story
        ? '.story-video__logo, .story-video__body, .story-video__button'
        : learn
        ? '.group-block > .group-block-content > .group-block'
        : '.collection-carousel__item, .resource-list__item';
      carousel.querySelectorAll(cards).forEach((card, i) => {
        animations.push(card.animate([
          { opacity: 0, transform: 'translateY(44px) scale(.94)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 850, delay: story ? (card.matches('.story-video__logo') ? 0 : 390 + i * 110) : 160 + Math.min(i, 5) * 95, easing: ease, fill: 'backwards' }));
      });
      const finish = () => animations.forEach(a => a.finish());
      carousel.addEventListener('focusin', finish);
      motion.addEventListener('change', finish);
      Promise.allSettled(animations.map(a => a.finished)).then(() => {
        carousel.removeEventListener('focusin', finish);
        motion.removeEventListener('change', finish);
      });
    }
  });
  document.querySelectorAll(
    '[data-ona-story] .story-video__intro, [data-ona-discover], #MainContent > [id$="__learn_with_ona"], #MainContent > [id$="__coffee_spotlight"]'
  ).forEach(el => observer.observe(el));
})();

// Measure the stationary player wrapper, so scaling the video never changes
// the next frame's progress. Only run frames while the scale is settling.
(function () {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  document.querySelectorAll('#MainContent [data-ona-story] .story-video__media').forEach(media => {
    let frame = 0;
    let scale;
    let lastTime;
    function update(time) {
      frame = 0;
      if (!motion.matches || media.matches(':focus-within')) {
        media.style.removeProperty('--story-zoom');
        scale = undefined;
        return;
      }
      const player = [...media.children].find(child => child.offsetHeight);
      if (!player) return;
      const rect = player.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
      const target = 0.72 + 0.28 * progress * progress * (3 - 2 * progress);
      const elapsed = Math.min(32, time - lastTime || 16);
      lastTime = time;
      if (scale === undefined || progress === 0) scale = target;
      const smoothing = 85 * Math.min(1, (1 - progress) * 4);
      scale = smoothing ? scale + (target - scale) * (1 - Math.exp(-elapsed / smoothing)) : target;
      if (Math.abs(target - scale) < 0.0005) scale = target;
      if (scale === 1) media.style.removeProperty('--story-zoom');
      else media.style.setProperty('--story-zoom', scale.toFixed(5));
      if (scale !== target) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    media.addEventListener('focusin', schedule);
    media.addEventListener('focusout', schedule);
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(media);
    schedule();
  });
})();

// Let the next panel cover the departing one only while scrolling.
// Measure the untransformed wrapper height and undo the current translation.
(function () {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const panels = [...document.querySelectorAll(
    '#MainContent > .hero-wrapper, #MainContent > .shopify-section:has(> .media-with-content, > .product-highlight, > .slideshow-section)'
  )].filter(panel => panel.nextElementSibling);
  if (!panels.length) return;
  for (const panel of panels) {
    let next = panel.nextElementSibling;
    while (next && (!next.offsetHeight || next.querySelector('.floating-badge'))) next = next.nextElementSibling;
    if (next) next.classList.add('ona-cover-panel');
  }

  let frame = 0;
  let idle;
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const panel of panels) panel.style.removeProperty('--ona-overlap');
  }

  function update() {
    frame = 0;
    const height = window.innerHeight;
    const offsets = panels.map(panel => {
      const rect = panel.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > 120 || panel.matches(':focus-within')) return 0;
      const shift = parseFloat(getComputedStyle(panel).translate.split(' ')[1]) || 0;
      const bottom = rect.bottom - shift;
      const span = Math.min(rect.height, height);
      if (!span || bottom <= 0 || bottom >= span) return 0;
      return Math.min(112, span * 0.15) * Math.sin(Math.PI * bottom / span) ** 2;
    });
    panels.forEach((panel, i) => {
      if (offsets[i]) panel.style.setProperty('--ona-overlap', '0px ' + offsets[i].toFixed(2) + 'px');
      else panel.style.removeProperty('--ona-overlap');
    });
  }

  window.addEventListener('scroll', () => {
    if (!motion.matches) return;
    if (!frame) frame = requestAnimationFrame(update);
    clearTimeout(idle);
    idle = setTimeout(reset, 130);
  }, { passive: true });
  window.addEventListener('resize', reset);
  motion.addEventListener('change', reset);
})();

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
    var hero = document.querySelector('#MainContent .hero');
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
      window.setTimeout(reveal, 380);
      window.setTimeout(teardown, 1500);
      clearFailsafe();
    }, 740);
  } catch (error) {
    // Anything unexpected: show everything, lift the loader, stand down.
    reveal();
    teardown();
    clearFailsafe();
  }
})();
