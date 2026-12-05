import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkRuleset, findNetworkCalls } from '../tools/checks.ts';
import { lintRules } from '../tools/compiler/lint.ts';

const block = (extra: object = {}) => ({
  id: 1,
  priority: 1,
  action: { type: 'block' },
  condition: { requestDomains: ['ads.example'], excludedResourceTypes: ['main_frame'] },
  ...extra,
});

describe('findNetworkCalls', () => {
  it('finds each kind of network call', () => {
    expect(findNetworkCalls('await fetch (url)')).toHaveLength(1);
    expect(findNetworkCalls('new XMLHttpRequest()')).toHaveLength(1);
    expect(findNetworkCalls('new WebSocket(u)')).toHaveLength(1);
    expect(findNetworkCalls('navigator.sendBeacon(u)')).toHaveLength(1);
  });

  it('passes code with no network calls', () => {
    expect(findNetworkCalls('chrome.scripting.registerContentScripts([])')).toEqual([]);
  });
});

describe('checkRuleset', () => {
  it('passes a safe block rule', () => {
    expect(checkRuleset([block()])).toEqual([]);
  });

  it('rejects redirect rules, high priorities, duplicate ids and main_frame', () => {
    expect(checkRuleset([block({ action: { type: 'redirect' } })])).toHaveLength(1);
    expect(checkRuleset([block({ priority: 900_000 })])).toHaveLength(1);
    expect(checkRuleset([block(), block()])).toHaveLength(1);
    expect(checkRuleset([block({ condition: { requestDomains: ['a.example'] } })])).toHaveLength(1);
    expect(
      checkRuleset([block({ condition: { resourceTypes: ['main_frame', 'script'] } })]),
    ).toHaveLength(1);
  });
});

describe("the project's own rule files", () => {
  it('pass the lint', () => {
    const targets = JSON.parse(readFileSync('rules/targets.json', 'utf8')) as {
      site: string;
      domains: string[];
    }[];
    const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
    expect(lintRules(read('rules/ad-networks.txt'), null)).toEqual([]);
    for (const target of targets) {
      expect(lintRules(read(`rules/sites/${target.site}.txt`), target.domains)).toEqual([]);
    }
  });
});
