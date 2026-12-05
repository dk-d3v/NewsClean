/**
 * The rule file (system design section 6.3; ADR-0007): versioned JSON holding the user's
 * block and hide rules. The list of switched-off sites is not part of it.
 */
import type { ImportEntries } from './messages.ts';
import type { BlockRule, HideRule } from './state.ts';

export const FILE_FORMAT = 'newsclean-rules';
export const FILE_VERSION = 1;

export interface RuleFile extends ImportEntries {
  format: typeof FILE_FORMAT;
  version: number;
  exportedAt: string;
}

export function buildRuleFile(
  blockRules: readonly BlockRule[],
  hide: ReadonlyMap<string, readonly HideRule[]>,
  exportedAt: string,
): RuleFile {
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt,
    blockRules: blockRules.map((r) => ({ pattern: r.pattern })),
    hideRules: [...hide].flatMap(([site, rules]) =>
      rules.map((r) => ({ site, selector: r.selector })),
    ),
  };
}

/** A field's text: strings and numbers as they are, anything else as empty. */
function fieldText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export type FileErrorCode = 'file_not_json' | 'file_unknown_format' | 'file_newer_version';

/**
 * Reads a rule file's text. A file with an unknown format or a newer version is refused
 * as a whole; its entries are then checked one by one by the import.
 */
export function parseRuleFile(
  text: string,
): { ok: true; entries: ImportEntries } | { ok: false; code: FileErrorCode } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, code: 'file_not_json' };
  }
  if (typeof data !== 'object' || data === null) return { ok: false, code: 'file_unknown_format' };
  const file = data as Partial<Record<keyof RuleFile, unknown>>;
  if (file.format !== FILE_FORMAT || typeof file.version !== 'number') {
    return { ok: false, code: 'file_unknown_format' };
  }
  if (file.version > FILE_VERSION) return { ok: false, code: 'file_newer_version' };
  const list = (value: unknown): Record<string, unknown>[] =>
    Array.isArray(value)
      ? value.filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
      : [];
  return {
    ok: true,
    entries: {
      blockRules: list(file.blockRules).map((r) => ({ pattern: fieldText(r.pattern) })),
      hideRules: list(file.hideRules).map((r) => ({
        site: fieldText(r.site),
        selector: fieldText(r.selector),
      })),
    },
  };
}
