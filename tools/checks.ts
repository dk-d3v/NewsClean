/** Build checks shared by the build script and the unit tests. */

/** Calls that would let the shipped code talk to the network (system design section 2.2). */
const NETWORK_PATTERNS: readonly RegExp[] = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bsendBeacon\b/,
];

/** Returns the network patterns found in a piece of shipped code. */
export function findNetworkCalls(code: string): string[] {
  return NETWORK_PATTERNS.filter((pattern) => pattern.test(code)).map((p) => p.source);
}

/** The site switch and user rules sit at 900,000 and above (system design section 5.3). */
export const STATIC_PRIORITY_CEILING = 900_000;

interface RuleLike {
  id?: unknown;
  priority?: unknown;
  action?: { type?: unknown };
  condition?: { resourceTypes?: unknown; excludedResourceTypes?: unknown; regexFilter?: unknown };
}

/**
 * Checks a static ruleset against the safety rules of the design: only "block" and
 * "allow", never on top-level documents, priority below the ceiling, unique ids.
 * Returns one message per problem; an empty list means the ruleset passes.
 */
export function checkRuleset(rules: unknown): string[] {
  if (!Array.isArray(rules)) {
    return ['ruleset is not a JSON array'];
  }
  const problems: string[] = [];
  const ids = new Set<unknown>();
  for (const rule of rules as RuleLike[]) {
    const label = `rule ${String(rule.id)}`;
    if (typeof rule.id !== 'number' || !Number.isInteger(rule.id) || rule.id < 1) {
      problems.push(`${label}: id must be a positive integer`);
    } else if (ids.has(rule.id)) {
      problems.push(`${label}: duplicate id`);
    }
    ids.add(rule.id);
    const type = rule.action?.type;
    if (type !== 'block' && type !== 'allow') {
      problems.push(`${label}: action "${String(type)}" is not allowed`);
    }
    const priority = rule.priority ?? 1;
    if (typeof priority !== 'number' || priority >= STATIC_PRIORITY_CEILING) {
      problems.push(`${label}: priority must be below ${STATIC_PRIORITY_CEILING}`);
    }
    const included = rule.condition?.resourceTypes;
    const excluded = rule.condition?.excludedResourceTypes;
    const coversMainFrame = Array.isArray(included)
      ? included.includes('main_frame')
      : !(Array.isArray(excluded) && excluded.includes('main_frame'));
    if (coversMainFrame) {
      problems.push(`${label}: must not apply to top-level documents (main_frame)`);
    }
  }
  return problems;
}

/** Chrome's guaranteed static rule count, and its limit on regex rules (ADR-0003). */
export const RULE_BUDGET = 30_000;
export const REGEX_BUDGET = 1_000;

export interface BudgetSummary {
  rules: number;
  ruleLimit: number;
  regexRules: number;
  regexLimit: number;
  headroom: number;
}

/** Checks the rulesets together against the static rule budget (ADR-0003). */
export function checkBudget(rulesets: readonly (readonly RuleLike[])[]): {
  summary: BudgetSummary;
  problems: string[];
} {
  const rules = rulesets.reduce((sum, set) => sum + set.length, 0);
  const regexRules = rulesets
    .flat()
    .filter(
      (rule) => (rule.condition as { regexFilter?: unknown } | undefined)?.regexFilter,
    ).length;
  const problems: string[] = [];
  if (rules > RULE_BUDGET)
    problems.push(`${rules} static rules exceed the budget of ${RULE_BUDGET}`);
  if (regexRules > REGEX_BUDGET) {
    problems.push(`${regexRules} regex rules exceed the budget of ${REGEX_BUDGET}`);
  }
  return {
    summary: {
      rules,
      ruleLimit: RULE_BUDGET,
      regexRules,
      regexLimit: REGEX_BUDGET,
      headroom: RULE_BUDGET - rules,
    },
    problems,
  };
}
