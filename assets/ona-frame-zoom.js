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

    const start = innerWidth < 750 ? 0.86 : 0.74;
    const targets = frames.map(el => {
      if (!motion.matches || !el.offsetHeight || el.matches(':focus-within')) return 1;
      // Top origin keeps this edge stationary. offsetHeight ignores the scale.
      const top = el.getBoundingClientRect().top;
      // Tall media must settle before its top leaves a short viewport.
      const distance = Math.min(innerHeight * 0.9, el.offsetHeight);
      const t = Math.max(0, Math.min(1, (innerHeight - top + 1) / distance));
      return start + (1 - start) * t * t * (3 - 2 * t);
    });
    frames.forEach((el, i) => {
      const target = targets[i];
      const current = Number(el.style.scale || 1);
      const next = !motion.matches || el.matches(':focus-within') || !previous || target === start ? target :
        target + (current - target) * Math.exp(-elapsed / 45);
      const value = Math.abs(next - target) < 0.0005 ? target : next;
      if (value === current) return;
      el.style.transformOrigin = value === 1 ? '' : 'center top';
      el.style.scale = value === 1 ? '' : String(value);
      if (value !== target) schedule();
    });
    previous = now;
  }

  function collect() {
    resize.disconnect();
    frames = [...document.querySelectorAll(selector)];
    frames.forEach(el => resize.observe(el));
    schedule();
  }
  // Desktop scrolls the wrapper, mobile scrolls the document.
  document.querySelector('.page-wrapper')?.addEventListener('scroll', schedule, { passive: true });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  document.addEventListener('shopify:section:load', collect);
  document.addEventListener('shopify:section:reorder', collect);
  collect();

  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  const benefits = new IntersectionObserver(entries => {
    let index = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      benefits.unobserve(item);
      if (!motion.matches || item.matches(':focus-within')) continue;
      const animation = item.animate([
        { opacity: 0, translate: '0 30px', scale: 0.96 },
        { opacity: 1, translate: '0 0', scale: 1 },
      ], { duration: 750, delay: index++ * 110, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' });
      const finish = () => animation.finish();
      item.addEventListener('focusin', finish);
      motion.addEventListener('change', finish);
      animation.onfinish = animation.oncancel = () => {
        item.removeEventListener('focusin', finish);
        motion.removeEventListener('change', finish);
      };
    }
  });
  document.querySelectorAll(
    '.club-benefits__inner :is(.club-benefits__benefit, .club-benefits__button, .club-benefits__carousel)'
  ).forEach(item => benefits.observe(item));
})();
