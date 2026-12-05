import { describe, expect, it } from 'vitest';
import {
  belongsTo,
  collectHiding,
  emptyHidingInput,
  genericSelectors,
  siteSelectors,
  toCss,
} from '../tools/compiler/hiding.ts';
import { checkSelector } from '../tools/compiler/selectors.ts';

const targets = new Map([
  ['haberler.com', ['haberler.com']],
  ['sozcu.com.tr', ['sozcu.com.tr']],
]);

function collect(lines: string[]) {
  const input = emptyHidingInput();
  collectHiding(lines.join('\n'), targets, input);
  return input;
}

describe('checkSelector', () => {
  it('accepts standard selectors and splits selector lists', () => {
    expect(checkSelector('.ad, #banner > div:has(> iframe)')).toEqual({
      ok: true,
      selectors: ['.ad', '#banner>div:has(>iframe)'],
    });
    expect(checkSelector('.banner > *').ok).toBe(true);
  });

  it('refuses list extensions, invalid CSS and whole-page selectors', () => {
    expect(checkSelector('.ad:has-text(Reklam)').ok).toBe(false);
    expect(checkSelector('div:-abp-has(.ad)').ok).toBe(false);
    expect(checkSelector('.ad[').ok).toBe(false);
    for (const page of ['body', 'html', ':root', '*', 'body.ad-open', 'div, html']) {
      expect(checkSelector(page)).toMatchObject({ ok: false, reason: 'would hide the whole page' });
    }
  });
});

describe('belongsTo', () => {
  it('matches a site and its subdomains only', () => {
    expect(belongsTo('www.haberler.com', 'haberler.com')).toBe(true);
    expect(belongsTo('haberler.com', 'haberler.com')).toBe(true);
    expect(belongsTo('nothaberler.com', 'haberler.com')).toBe(false);
  });
});

describe('collectHiding', () => {
  it('puts generic rules in generic.css unless they are excepted anywhere', () => {
    const input = collect(['##.ad-top', '##.ad-side', 'haberler.com#@#.ad-side']);
    expect(genericSelectors(input)).toEqual(['.ad-top']);
    // Held out of generic.css, but still applied on target sites that do not except it
    expect(siteSelectors(input, 'sozcu.com.tr')).toEqual(['.ad-side']);
    expect(siteSelectors(input, 'haberler.com')).toEqual([]);
  });

  it('keeps site rules only for target sites, including subdomains', () => {
    const input = collect([
      'www.haberler.com##.promo',
      'example.org##.promo2',
      'sozcu.com.tr,haberler.com##.both',
    ]);
    expect(siteSelectors(input, 'haberler.com')).toEqual(['.both', '.promo']);
    expect(siteSelectors(input, 'sozcu.com.tr')).toEqual(['.both']);
    expect(input.dropped['site-specific rule for a non-target site']).toBe(1);
  });

  it('drops rules that need script or restrict sites by negation only', () => {
    const input = collect([
      'haberler.com#?#.ad:has-text(x)',
      'haberler.com##+js(set, a, 1)',
      '~haberler.com##.x',
      'haberler.com,~m.haberler.com##.y',
      'haberler.com##.z {top: 0 !important}',
    ]);
    expect(siteSelectors(input, 'haberler.com')).toEqual([]);
    expect(Object.values(input.dropped).reduce((a, b) => a + b, 0)).toBe(5);
  });

  it('applies exceptions that have no site everywhere', () => {
    const input = collect(['##.gone', '#@#.gone']);
    expect(genericSelectors(input)).toEqual([]);
    expect(siteSelectors(input, 'haberler.com')).toEqual([]);
  });
});

describe('toCss', () => {
  it('writes one rule per selector', () => {
    expect(toCss(['.a', '.b'], 'x')).toBe(
      '/* x */\n.a { display: none !important; }\n.b { display: none !important; }\n',
    );
  });
});
