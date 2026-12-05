import { describe, expect, it } from 'vitest';
import { lintRules } from '../tools/compiler/lint.ts';

const site = ['haberler.com'];
const lint = (lines: string[], domains: string[] | null = site) =>
  lintRules(lines.join('\n'), domains).map((p) => `${p.line}: ${p.message}`);

describe('lintRules for a site file', () => {
  it('accepts every form of the subset with comments', () => {
    expect(
      lint([
        '! Masthead slot',
        'haberler.com##.ad-top',
        '! Undo a list rule that hides the columnists',
        'haberler.com#@#.reklam-card',
        '! Local ad server',
        '||ads.example.com.tr^$domain=haberler.com,third-party,script',
        '! A list blocks the video player',
        '@@||player.example.com/embed$domain=www.haberler.com',
      ]),
    ).toEqual([]);
  });

  it('requires a comment above each rule; a blank line ends the comment', () => {
    expect(lint(['! c', 'haberler.com##.a', '', 'haberler.com##.b'])).toEqual([
      '4: no comment above this rule saying what it removes',
    ]);
  });

  it('refuses rules for another site or no site', () => {
    expect(lint(['! c', 'sozcu.com.tr##.a'])).toHaveLength(1);
    expect(lint(['! c', '##.a'])).toHaveLength(1);
    expect(lint(['! c', 'haberler.com,~m.haberler.com##.a'])).toHaveLength(1);
    expect(lint(['! c', '||ads.example^'])).toHaveLength(1);
    expect(lint(['! c', '||ads.example^$domain=sozcu.com.tr'])).toHaveLength(1);
  });

  it('refuses syntax outside the subset', () => {
    expect(lint(['! c', 'haberler.com#?#.a:has-text(x)'])).toHaveLength(1);
    expect(lint(['! c', 'haberler.com##.a:has-text(x)'])).toHaveLength(1);
    expect(lint(['! c', '/banner/*/ad.js$domain=haberler.com'])).toHaveLength(1);
    expect(lint(['! c', '||ads.example^$domain=haberler.com,redirect=noop.js'])).toHaveLength(1);
    expect(lint(['! c', 'haberler.com##body'])).toHaveLength(1);
  });
});

describe('lintRules for ad-networks.txt', () => {
  it('accepts plain block rules and refuses hiding and allow rules', () => {
    expect(lint(['! Local network', '||ads.example.com.tr^$third-party'], null)).toEqual([]);
    expect(lint(['! c', 'haberler.com##.a'], null)).toHaveLength(1);
    expect(lint(['! c', '@@||ads.example^'], null)).toHaveLength(1);
  });
});
