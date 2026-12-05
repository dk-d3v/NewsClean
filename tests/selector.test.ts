// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { generateSelector, isStableName } from '../src/selector.ts';

function page(html: string): void {
  document.body.innerHTML = html;
}

function el(selector: string): Element {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`fixture: ${selector} missing`);
  return found;
}

beforeEach(() => page(''));

describe('isStableName', () => {
  it('accepts names written by people, including ad sizes', () => {
    for (const name of ['ana_masthead_1056x250', 'ad-left-160', 'sidebar', 'reklam']) {
      expect(isStableName(name)).toBe(true);
    }
  });

  it('refuses generated names', () => {
    for (const name of [
      'google_ads_iframe_/1007216/Haberler',
      'css-1x2y3z',
      'a1b2c3d4e5f6',
      'x'.repeat(41),
    ]) {
      expect(isStableName(name)).toBe(false);
    }
  });
});

describe('generateSelector', () => {
  it('uses a stable id first', () => {
    page('<div id="ana_masthead_1056x250"><iframe></iframe></div>');
    expect(generateSelector(el('#ana_masthead_1056x250'))).toEqual({
      selector: '#ana_masthead_1056x250',
      count: 1,
    });
  });

  it('falls back to tag and stable classes, leaving out state classes', () => {
    page('<aside class="ad-right-160 is-sticky active"></aside><p class="text"></p>');
    expect(generateSelector(el('aside'))).toEqual({ selector: 'aside.ad-right-160', count: 1 });
  });

  it('accepts up to four other matches and reports the count', () => {
    page('<div class="promo"></div>'.repeat(5));
    expect(generateSelector(el('.promo'))).toEqual({ selector: 'div.promo', count: 5 });
  });

  it('narrows with an ancestor when the classes match too many elements', () => {
    page(
      '<section id="sidebar"><div class="card"></div></section>' +
        '<div class="card"></div>'.repeat(6),
    );
    expect(generateSelector(el('#sidebar .card'))).toEqual({
      selector: '#sidebar div.card',
      count: 1,
    });
  });

  it('uses a short structural path when nothing else is usable', () => {
    page('<main id="content"><div><span></span><span></span></div></main>');
    const target = el('#content span:nth-of-type(2)');
    expect(generateSelector(target)).toEqual({
      selector: '#content > div > span:nth-of-type(2)',
      count: 1,
    });
  });

  it('ignores a generated id and refuses html and body', () => {
    page('<div id="google_ads_iframe_/1007216/x_0" class="slot"></div>');
    expect(generateSelector(el('.slot'))?.selector).toBe('div.slot');
    expect(generateSelector(document.body)).toBeNull();
    expect(generateSelector(document.documentElement)).toBeNull();
  });
});
