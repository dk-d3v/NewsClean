import { describe, expect, it } from 'vitest';
import { buildRuleFile, parseRuleFile } from '../src/rule-file.ts';

describe('rule file', () => {
  it('round-trips the rules through build and parse', () => {
    const file = buildRuleFile(
      [{ id: '1', pattern: 'ads.example.com', createdAt: '' }],
      new Map([
        ['sozcu.com.tr', [{ id: '2', selector: '.ad', createdAt: '', source: 'picker' as const }]],
      ]),
      '2026-12-05T10:00:00Z',
    );
    expect(file).toEqual({
      format: 'newsclean-rules',
      version: 1,
      exportedAt: '2026-12-05T10:00:00Z',
      blockRules: [{ pattern: 'ads.example.com' }],
      hideRules: [{ site: 'sozcu.com.tr', selector: '.ad' }],
    });
    expect(parseRuleFile(JSON.stringify(file))).toEqual({
      ok: true,
      entries: { blockRules: file.blockRules, hideRules: file.hideRules },
    });
  });

  it('refuses a file that is not JSON, has an unknown format or a newer version', () => {
    expect(parseRuleFile('{oops')).toEqual({ ok: false, code: 'file_not_json' });
    expect(parseRuleFile('{"format":"other","version":1}')).toEqual({
      ok: false,
      code: 'file_unknown_format',
    });
    expect(parseRuleFile('[1,2]')).toEqual({ ok: false, code: 'file_unknown_format' });
    expect(parseRuleFile('{"format":"newsclean-rules","version":2}')).toEqual({
      ok: false,
      code: 'file_newer_version',
    });
  });

  it('keeps entries of a known file for checking one by one, dropping non-objects', () => {
    const text = JSON.stringify({
      format: 'newsclean-rules',
      version: 1,
      blockRules: [{ pattern: 'a.com' }, 'junk', { pattern: 5 }],
      hideRules: [{ site: 'a.com' }],
    });
    expect(parseRuleFile(text)).toEqual({
      ok: true,
      entries: {
        blockRules: [{ pattern: 'a.com' }, { pattern: '5' }],
        hideRules: [{ site: 'a.com', selector: '' }],
      },
    });
  });
});
