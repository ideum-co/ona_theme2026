import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');

/*
 * A merge to `main` is a deploy: the branch is wired to the published theme
 * through the Shopify GitHub integration. A JSON file that does not parse
 * takes its page or its translations down, and the other tests in this suite
 * each parse only the one or two files they care about -- a small share of the
 * 96 the theme ships.
 *
 * This walks every one of them and asserts it parses, so a stray comma or
 * quote is caught before the deploy rather than by a customer.
 *
 * Two kinds of comment have to come out first, and neither is valid JSON:
 *   - editor-owned files (templates, section groups, settings_data) carry a
 *     leading auto-generated block comment;
 *   - the locale files additionally use `//` line comments.
 * Stripping those with a regex is wrong: `//` occurs inside ordinary strings
 * (every `https://` URL in the locales). The scanner below tracks string state
 * so it only removes comments that are really comments. The suite's usual
 * one-line stripComments helper misses this and reported both English locales
 * as broken when they are fine.
 */
const stripJsonComments = (source) => {
  let out = '';
  let inString = false;
  let escaped = false;
  let inLine = false;
  let inBlock = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];

    if (inLine) {
      if (char === '\n') {
        inLine = false;
        out += char;
      }
      continue;
    }
    if (inBlock) {
      if (char === '*' && next === '/') {
        inBlock = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === '/' && next === '/') {
      inLine = true;
      i += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      inBlock = true;
      i += 1;
      continue;
    }
    out += char;
  }

  return out;
};

const DIRS = ['templates', 'sections', 'config', 'locales', 'blocks', 'assets'];

const walk = (dir) => {
  const out = [];
  let entries;
  try {
    entries = readdirSync(resolve(root, dir));
  } catch {
    return out;
  }
  for (const name of entries) {
    const rel = join(dir, name);
    if (statSync(resolve(root, rel)).isDirectory()) out.push(...walk(rel));
    else if (name.endsWith('.json')) out.push(rel);
  }
  return out;
};

const files = DIRS.flatMap(walk).sort();

test('the theme ships JSON files to check', () => {
  assert.ok(files.length > 50, `expected the theme's JSON files, found ${files.length}`);
});

for (const rel of files) {
  test(`${rel} is parseable JSON`, () => {
    const raw = readFileSync(resolve(root, rel), 'utf8');
    try {
      JSON.parse(stripJsonComments(raw));
    } catch (error) {
      assert.fail(`${rel} does not parse: ${error.message}`);
    }
  });
}
