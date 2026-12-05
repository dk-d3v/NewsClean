import { describe, expect, it } from 'vitest';
import {
  compact,
  compileNetwork,
  postProcess,
  withoutMainFrame,
} from '../tools/compiler/network.ts';

type Rule = chrome.declarativeNetRequest.Rule;

const rule = (
  id: number,
  urlFilter: string,
  extra: Partial<Rule['condition']> = {},
  priority = 1,
): Rule => ({ id, priority, action: { type: 'block' }, condition: { urlFilter, ...extra } });

describe('withoutMainFrame', () => {
  it('excludes main_frame from a rule with no resource types', () => {
    expect(withoutMainFrame(rule(1, '||a.example^'))?.condition.excludedResourceTypes).toEqual([
      'main_frame',
    ]);
  });

  it('removes main_frame from a list of resource types', () => {
    const out = withoutMainFrame(
      rule(1, '||a.example^', { resourceTypes: ['main_frame', 'script'] } as never),
    );
    expect(out?.condition.resourceTypes).toEqual(['script']);
  });

  it('returns null for a rule that only applies to top-level documents', () => {
    expect(
      withoutMainFrame(rule(1, '||a.example^', { resourceTypes: ['main_frame'] } as never)),
    ).toBeNull();
  });
});

describe('compact', () => {
  it('merges plain domain rules with the same other conditions', () => {
    const out = compact([
      rule(1, '||b.example^'),
      rule(2, '||a.example^'),
      rule(3, '/ads/banner.'),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]?.condition).toEqual({ requestDomains: ['a.example', 'b.example'] });
    expect(out[1]?.condition.urlFilter).toBe('/ads/banner.');
  });

  it('keeps rules apart when other conditions or priorities differ', () => {
    const out = compact([
      rule(1, '||a.example^'),
      rule(2, '||b.example^', { domainType: 'thirdParty' } as never),
      rule(3, '||c.example^', {}, 2),
    ]);
    expect(out).toHaveLength(3);
  });

  it('does not merge a domain pattern without the ^ separator, which is a prefix match', () => {
    expect(compact([rule(1, '||a.example'), rule(2, '||b.example')])).toHaveLength(2);
  });
});

describe('postProcess', () => {
  it('keeps only block and allow, clamps priorities and renumbers from 1', () => {
    const redirect = { id: 9, action: { type: 'redirect' }, condition: { urlFilter: 'x' } } as Rule;
    const result = postProcess([redirect, rule(40, '/ad.js', {}, 1_000_100), rule(41, '/b.js')]);
    expect(result.dropped).toEqual({ 'action redirect': 1 });
    expect(result.priorityClamped).toBe(1);
    expect(result.rules.map((r) => r.id)).toEqual([1, 2]);
    expect(result.rules[0]?.priority).toBe(899_999);
    for (const r of result.rules) expect(r.condition.excludedResourceTypes).toContain('main_frame');
  });
});

describe('compileNetwork', () => {
  it('converts a small list end to end', async () => {
    const result = await compileNetwork(
      [
        '! comment',
        '||ads.example^',
        '||track.example^',
        '@@||ads.example/ok.js',
        'example.com##.ad',
      ].join('\n'),
    );
    const block = result.rules.find((r) => r.action.type === 'block');
    expect(block?.condition.requestDomains).toEqual(['ads.example', 'track.example']);
    expect(result.rules.some((r) => r.action.type === 'allow')).toBe(true);
    expect(
      result.rules.every(
        (r) =>
          r.condition.excludedResourceTypes?.includes('main_frame') || r.condition.resourceTypes,
      ),
    ).toBe(true);
  });
});
