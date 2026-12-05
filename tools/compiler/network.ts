/**
 * Network side of the rule compiler (system design section 4.2, steps 2 to 5):
 * convert filter text with AdGuard's converter, keep only what the design allows,
 * make every rule safe for top-level documents, compact, and renumber.
 */
import { Filter, FilterConverter } from '@adguard/dnr-converter';
import { STATIC_PRIORITY_CEILING } from '../checks.ts';

type Rule = chrome.declarativeNetRequest.Rule;
type ResourceType = `${chrome.declarativeNetRequest.ResourceType}`;

export interface NetworkResult {
  rules: Rule[];
  regexRules: number;
  /** Converted rules left out, by reason. */
  dropped: Record<string, number>;
  /** Source lines the converter could not convert, by error type. */
  converterErrors: Record<string, number>;
  /** Rules whose priority was lowered below the reserved range. */
  priorityClamped: number;
  /** Rules before and after compaction. */
  beforeCompaction: number;
}

function count(record: Record<string, number>, key: string, by = 1): void {
  record[key] = (record[key] ?? 0) + by;
}

/**
 * Keeps a rule away from top-level documents (system design section 2.2, "Safety").
 * Returns null when the rule only ever applied to top-level documents.
 */
export function withoutMainFrame(rule: Rule): Rule | null {
  const condition = { ...rule.condition };
  if (condition.resourceTypes) {
    const types = condition.resourceTypes.filter((type) => type !== 'main_frame');
    if (types.length === 0) return null;
    condition.resourceTypes = types;
  } else {
    const excluded = new Set<ResourceType>(condition.excludedResourceTypes ?? []);
    excluded.add('main_frame');
    condition.excludedResourceTypes = [...excluded] as Rule['condition']['excludedResourceTypes'];
  }
  return { ...rule, condition };
}

/** `||host^` with nothing else: a rule that names one domain and all its subdomains. */
const PLAIN_DOMAIN = /^\|\|([a-z0-9-]+(?:\.[a-z0-9-]+)+)\^$/;

/**
 * Merges rules that differ only in a plain domain pattern into one rule with a list of
 * request domains (ADR-0003). `||host^` and `requestDomains: [host]` match the same
 * requests: the host and its subdomains.
 */
export function compact(rules: Rule[]): Rule[] {
  const merged = new Map<string, Rule>();
  const out: Rule[] = [];
  for (const rule of rules) {
    const match = rule.condition.urlFilter ? PLAIN_DOMAIN.exec(rule.condition.urlFilter) : null;
    const host = match?.[1];
    if (!host || rule.condition.requestDomains) {
      out.push(rule);
      continue;
    }
    const rest = { ...rule.condition };
    delete rest.urlFilter;
    const key = JSON.stringify([rule.action, rule.priority ?? 1, rest]);
    const existing = merged.get(key);
    if (existing) {
      existing.condition.requestDomains!.push(host);
    } else {
      const fresh: Rule = { ...rule, condition: { ...rest, requestDomains: [host] } };
      merged.set(key, fresh);
      out.push(fresh);
    }
  }
  for (const rule of merged.values()) {
    rule.condition.requestDomains = [...new Set(rule.condition.requestDomains)].sort();
  }
  return out;
}

/** Applies the design's limits to converted rules. Pure, so it can be tested on fixtures. */
export function postProcess(converted: Rule[]): Omit<NetworkResult, 'converterErrors'> {
  const dropped: Record<string, number> = {};
  let priorityClamped = 0;
  const kept: Rule[] = [];
  for (const original of converted) {
    const type = original.action.type;
    if (type !== 'block' && type !== 'allow') {
      count(dropped, `action ${type}`);
      continue;
    }
    const rule = withoutMainFrame(original);
    if (!rule) {
      count(dropped, 'applies only to top-level documents');
      continue;
    }
    if ((rule.priority ?? 1) >= STATIC_PRIORITY_CEILING) {
      rule.priority = STATIC_PRIORITY_CEILING - 1;
      priorityClamped++;
    }
    kept.push(rule);
  }
  const compacted = compact(kept);
  const rules = compacted.map((rule, index) => ({ ...rule, id: index + 1 }));
  return {
    rules,
    regexRules: rules.filter((rule) => rule.condition.regexFilter !== undefined).length,
    dropped,
    priorityClamped,
    beforeCompaction: kept.length,
  };
}

/** Converts one filter list into a ruleset that meets the design's limits. */
export async function compileNetwork(text: string): Promise<NetworkResult> {
  const [result] = await new FilterConverter().convert([new Filter(1, text)], {});
  if (!result) throw new Error('converter returned no result');
  const converterErrors: Record<string, number> = {};
  for (const error of result.errors) count(converterErrors, error.constructor.name);
  const converted = result.ruleset.getDeclarativeRules() as unknown as Rule[];
  return { ...postProcess(converted), converterErrors };
}
