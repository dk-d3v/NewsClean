// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  checkBlockPattern,
  checkHideRule,
  domParses,
  hidesWholePage,
  subjects,
} from '../src/validate.ts';

describe('checkBlockPattern', () => {
  it('accepts a host or a host with a path prefix', () => {
    expect(checkBlockPattern('ads.example.com')).toEqual({ ok: true, pattern: 'ads.example.com' });
    expect(checkBlockPattern('example.com/banners/')).toEqual({
      ok: true,
      pattern: 'example.com/banners/',
    });
  });

  it('reduces a pasted address to host and path', () => {
    expect(checkBlockPattern('https://WWW.Ads.Example.com/x/y.js?a=1#f')).toEqual({
      ok: true,
      pattern: 'ads.example.com/x/y.js',
    });
    expect(checkBlockPattern('https://ads.example.com/')).toEqual({
      ok: true,
      pattern: 'ads.example.com',
    });
  });

  it('refuses each kind of mistake with its own code', () => {
    expect(checkBlockPattern('  ')).toEqual({ ok: false, code: 'block_empty' });
    expect(checkBlockPattern('localhost')).toEqual({ ok: false, code: 'block_invalid_host' });
    expect(checkBlockPattern('not a host')).toEqual({ ok: false, code: 'block_bad_characters' });
    expect(checkBlockPattern('ads.*.com')).toEqual({ ok: false, code: 'block_bad_characters' });
    expect(checkBlockPattern('||ads.example^')).toEqual({
      ok: false,
      code: 'block_bad_characters',
    });
    expect(checkBlockPattern(`a.com/${'x'.repeat(600)}`)).toEqual({
      ok: false,
      code: 'block_too_long',
    });
  });
});

describe('subjects and hidesWholePage', () => {
  it('finds the subject of each selector in a list', () => {
    expect(subjects('div.a > p, .b span:not(.c, .d), [data-x="a, b"]')).toEqual([
      'p',
      'span:not(.c, .d)',
      '[data-x="a, b"]',
    ]);
  });

  it('flags selectors that would hide the whole page', () => {
    for (const s of ['body', 'html', ':root', '*', 'body.ad-open', '.x, html', 'div > body']) {
      expect(hidesWholePage(s)).toBe(true);
    }
    for (const s of ['.banner > *', 'body .ad', 'html .ad', '.bodywrap', '#body-ad']) {
      expect(hidesWholePage(s)).toBe(false);
    }
  });
});

describe('checkHideRule', () => {
  it('accepts a site and a selector, normalising the site', () => {
    expect(checkHideRule('https://www.Sozcu.com.tr/x', ' div.ad ', domParses)).toEqual({
      ok: true,
      site: 'sozcu.com.tr',
      selector: 'div.ad',
    });
  });

  it('refuses each kind of mistake with its own code', () => {
    expect(checkHideRule('not a site', '.ad')).toMatchObject({ code: 'hide_invalid_site' });
    expect(checkHideRule('a.com', ' ')).toMatchObject({ code: 'hide_empty' });
    expect(checkHideRule('a.com', `.${'a'.repeat(1001)}`)).toMatchObject({
      code: 'hide_too_long',
    });
    expect(checkHideRule('a.com', '.ad[', domParses)).toMatchObject({
      code: 'hide_invalid_selector',
    });
    expect(checkHideRule('a.com', '.ad { color: red }')).toMatchObject({
      code: 'hide_invalid_selector',
    });
    expect(checkHideRule('a.com', 'body', domParses)).toMatchObject({ code: 'hide_whole_page' });
  });

  it('without a DOM check, still refuses what it can judge', () => {
    expect(checkHideRule('a.com', 'html')).toMatchObject({ code: 'hide_whole_page' });
    expect(checkHideRule('a.com', '.ad[')).toMatchObject({ ok: true });
  });
});
