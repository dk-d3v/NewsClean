import { describe, expect, it } from 'vitest';
import { checkBudget } from '../tools/checks.ts';
import { checkDownload, listVersion } from '../tools/sources.ts';

describe('checkDownload', () => {
  it('accepts a list with a header and refuses a page that is not a list', () => {
    expect(checkDownload('[Adblock Plus 2.0]\n||a.example^', null)).toBeNull();
    expect(checkDownload('<html>error</html>', null)).toMatch(/header/);
  });

  it('refuses a list that shrank by more than 20%', () => {
    const text = '! Title: x\n' + 'a'.repeat(100);
    expect(checkDownload(text, 200)).toMatch(/shrank/);
    expect(checkDownload(text, 120)).toBeNull();
  });
});

describe('listVersion', () => {
  it('reads the version header', () => {
    expect(listVersion('! Title: EasyList\n! Version: 202612051454\n')).toBe('202612051454');
    expect(listVersion('||a.example^')).toBeNull();
  });
});

describe('checkBudget', () => {
  it('fails above 30,000 rules or 1,000 regex rules', () => {
    const many = Array.from({ length: 30_001 }, (_, i) => ({ id: i + 1 }));
    expect(checkBudget([many]).problems).toHaveLength(1);
    const regex = Array.from({ length: 1_001 }, (_, i) => ({
      id: i + 1,
      condition: { regexFilter: 'a' },
    }));
    expect(checkBudget([regex]).problems).toHaveLength(1);
    expect(checkBudget([[{ id: 1 }]]).summary.headroom).toBe(29_999);
  });
});
