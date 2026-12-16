(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const selector = [
    '[data-story-zoom] .story-video__desktop-player',
    '[data-story-zoom] .story-video__mobile-player',
    '[id$="__slideshow_nBcaMx"] .slideshow-section > slideshow-component',
  ].join(',');
  let frames = [];
  let raf = 0;
  let previous = 0;
  const resize = new ResizeObserver(schedule);

  function schedule() {
    if (!raf) raf = requestAnimationFrame(update);
  }

  function update(now) {
    raf = 0;
    const elapsed = Math.min(32, now - previous);
    previous = now;
    const targets = frames.map(el => {
      if (!motion.matches || !el.offsetHeight || el.matches(':focus-within')) return 1;
      // Top origin keeps this edge stationary. offsetHeight ignores the scale.
      const top = el.getBoundingClientRect().top;
      const t = Math.max(0, Math.min(1, (innerHeight - top) / el.offsetHeight));
      return 0.68 + 0.32 * t * t * (3 - 2 * t);
    });
    frames.forEach((el, i) => {
      const target = targets[i];
      const current = Number(el.style.scale || 1);
      const next = target === 1 || target === 0.68 ? target :
        target + (current - target) * Math.exp(-elapsed / 75);
      const value = Math.abs(next - target) < 0.0005 ? target : next;
      el.style.transformOrigin = value === 1 ? '' : 'center top';
      el.style.scale = value === 1 ? '' : String(value);
      if (value !== target) schedule();
    });
  }

  function collect() {
    resize.disconnect();
    frames = [...document.querySelectorAll(selector)];
    frames.forEach(el => resize.observe(el));
    schedule();
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('shopify:section:load', collect);
  document.addEventListener('shopify:section:reorder', collect);
  collect();
})();
