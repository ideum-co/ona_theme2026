(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const subscribeSelector = '[id$="__slideshow_nBcaMx"] .slideshow-section > slideshow-component';
  const selector = [
    '[data-story-zoom] .story-video__desktop-player',
    '[data-story-zoom] .story-video__mobile-player',
    subscribeSelector,
  ].join(',');
  let frames = [];
  let windows = [];
  let raf = 0;
  const resize = new ResizeObserver(schedule);

  function schedule() {
    if (!raf) raf = requestAnimationFrame(update);
  }

  function update() {
    raf = 0;

    const start = innerWidth < 750 ? 0.86 : 0.74;
    const targets = frames.map(el => {
      if (!motion.matches || !el.offsetHeight || el.matches(':focus-within')) return 1;
      // Top origin keeps this edge stationary. offsetHeight ignores the scale.
      const top = el.getBoundingClientRect().top;
      // Tall media must settle before its top leaves a short viewport.
      const distance = Math.min(innerHeight * 0.9, el.offsetHeight);
      const t = Math.max(0, Math.min(1, (innerHeight - top + 1) / distance));
      return start + (1 - start) * t;
    });
    // Measure stationary frames before writing transforms to their cropped media.
    const positions = windows.map(({ frame }) => frame.getBoundingClientRect().top);
    windows.forEach(({ frame, media, speed }, i) => {
      const height = frame.offsetHeight;
      const travel = (innerHeight + height) / 2;
      const distance = Math.max(-travel, Math.min(travel, travel - height - positions[i]));
      const active = motion.matches && height > 0;
      const offset = active ? `0 ${(distance * speed).toFixed(2)}px` : '';
      const scale = active ? String(1 + 2 * (travel * speed + 1) / height) : '';
      for (const image of media) {
        if (image.style.translate !== offset) image.style.translate = offset;
        if (image.style.scale !== scale) image.style.scale = scale;
      }
    });
    frames.forEach((el, i) => {
      // Use the same scroll sample as the background, without a trailing animation.
      const value = targets[i];
      if (value === Number(el.style.scale || 1)) return;
      el.style.transformOrigin = value === 1 ? '' : 'center top';
      el.style.scale = value === 1 ? '' : String(value);
    });
  }

  function collect() {
    resize.disconnect();
    frames = [...document.querySelectorAll(selector)];
    windows = [];
    const subscribe = document.querySelector(subscribeSelector);
    if (subscribe) {
      windows.push({
        frame: subscribe,
        media: subscribe.querySelectorAll('.slide__image-container > :is(.slide__image, .slide__video, .slide__video-poster)'),
        speed: 0.1,
      });
    }
    const find = document.querySelector('[id$="__find_ona"] .media-with-content > .media-block:not(.media-block--contain)');
    const photo = find?.querySelector(':scope > img.media-block__media');
    if (photo) {
      windows.push({ frame: find, media: [photo], speed: 0.05 });
      resize.observe(find);
      // Lazy content above Find ONA can shift its position without scrolling.
      const main = find.closest("main");
      if (main) resize.observe(main);
    }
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
