import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../assets/ona-hero-intro.js', import.meta.url), 'utf8');
const overlap = script.slice(script.indexOf('// Keep the departing panel'), script.indexOf('/**\n * Hero intro sequence'));

for (const width of [390, 1440]) {
  test(`panel stays covered until fully offscreen at ${width}px`, () => {
    let bottom = 800;
    let shift = 0;
    let update;
    const panel = {
      nextElementSibling: { offsetHeight: 800, querySelector() {}, classList: { add() {} } },
      matches: () => false,
      getBoundingClientRect: () => ({ bottom: bottom + shift, height: 800 }),
      style: {
        setProperty: (_, value) => { shift = parseFloat(value.split(' ')[1]); },
        removeProperty: () => { shift = 0; },
      },
    };
    const events = { addEventListener() {} };
    runInNewContext(overlap, {
      window: { ...events, innerHeight: 800 }, innerWidth: width,
      document: { ...events, querySelectorAll: () => [panel], querySelector: () => null },
      matchMedia: () => ({ ...events, matches: true }),
      getComputedStyle: () => ({ translate: `0px ${shift}px` }),
      requestAnimationFrame: callback => { update = callback; return 1; },
    });
    const samples = [];
    for (; bottom >= -20; bottom -= 5) {
      const previous = shift;
      update();
      assert.ok(shift >= previous && shift - previous < 5);
      samples.push(shift);
    }
    assert.ok(shift > 20);
    for (bottom = -20; bottom <= 800; bottom += 5) {
      update();
      assert.equal(shift, samples.pop());
    }
    bottom = -100;
    update();
    assert.equal(shift, 0);
  });
}
