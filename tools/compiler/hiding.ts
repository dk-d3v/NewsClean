/**
 * Hiding side of the rule compiler (ADR-0004; system design section 4.2, steps 6 and 7).
 * Reads the `##` and `#@#` rules of a filter list and sorts them into generic rules and
 * rules for the target sites. Rules of any other kind are counted and left out.
 */
import { checkSelector } from './selectors.ts';

export interface HidingInput {
  /** Selectors with no site restriction. */
  generic: Set<string>;
  /** Selectors excepted somewhere (any `#@#` rule). */
  exceptedAnywhere: Set<string>;
  /** Selectors excepted on every site (`#@#` with no site). */
  exceptedEverywhere: Set<string>;
  /** Target site -> selectors for it. */
  site: Map<string, Set<string>>;
  /** Target site -> selectors excepted on it. */
  siteExceptions: Map<string, Set<string>>;
  /** Rules left out, by reason. */
  dropped: Record<string, number>;
}

export function emptyHidingInput(): HidingInput {
  return {
    generic: new Set(),
    exceptedAnywhere: new Set(),
    exceptedEverywhere: new Set(),
    site: new Map(),
    siteExceptions: new Map(),
    dropped: {},
  };
}

function count(record: Record<string, number>, key: string): void {
  record[key] = (record[key] ?? 0) + 1;
}

function add(map: Map<string, Set<string>>, key: string, values: string[]): void {
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  for (const value of values) set.add(value);
}

/** True when `domain` is `site` or one of its subdomains. */
export function belongsTo(domain: string, site: string): boolean {
  return domain === site || domain.endsWith(`.${site}`);
}

const COSMETIC = /^([^#]*?)(#@?[?$%]?#)(.*)$/;

/**
 * Adds the hiding rules of one list to `into`. `targetDomains` maps each target site to
 * the domains that belong to it (from rules/targets.json).
 */
export function collectHiding(
  text: string,
  targetDomains: ReadonlyMap<string, readonly string[]>,
  into: HidingInput,
): void {
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('!') || line.startsWith('[')) continue;
    const match = COSMETIC.exec(line);
    if (!match) continue; // a network rule
    const [, domainPart = '', separator = '', body = ''] = match;
    if (separator !== '##' && separator !== '#@#') {
      count(into.dropped, 'needs script (extended CSS, scriptlet or style injection)');
      continue;
    }
    if (body.includes('{') && body.trimEnd().endsWith('}')) {
      count(into.dropped, 'style injection (changes styles instead of hiding)');
      continue;
    }
    if (body.startsWith('+js') || body.startsWith('^')) {
      count(into.dropped, 'needs script (scriptlet or HTML filtering)');
      continue;
    }
    const check = checkSelector(body);
    if (!check.ok) {
      count(into.dropped, `selector: ${check.reason}`);
      continue;
    }
    const exception = separator === '#@#';
    const domains = domainPart ? domainPart.split(',').map((d) => d.trim().toLowerCase()) : [];
    const included = domains.filter((d) => !d.startsWith('~'));
    const negated = domains.filter((d) => d.startsWith('~')).map((d) => d.slice(1));

    if (exception) for (const selector of check.selectors) into.exceptedAnywhere.add(selector);

    if (domains.length === 0) {
      for (const selector of check.selectors) {
        (exception ? into.exceptedEverywhere : into.generic).add(selector);
      }
      continue;
    }
    if (included.length === 0) {
      count(into.dropped, 'site-restricted by negation only');
      continue;
    }
    let forTarget = false;
    for (const [site, siteDomains] of targetDomains) {
      const applies = included.some((d) => siteDomains.some((s) => belongsTo(d, s)));
      if (!applies) continue;
      forTarget = true;
      // A negated subdomain of this site would need a narrower stylesheet; leave it out.
      if (negated.some((d) => siteDomains.some((s) => belongsTo(d, s)))) {
        count(into.dropped, 'target-site rule with a negated subdomain');
        continue;
      }
      add(exception ? into.siteExceptions : into.site, site, check.selectors);
    }
    if (!forTarget && !exception) count(into.dropped, 'site-specific rule for a non-target site');
  }
}

/** The selectors of `generic.css`: generic rules with no exception anywhere. */
export function genericSelectors(input: HidingInput): string[] {
  return [...input.generic].filter((selector) => !input.exceptedAnywhere.has(selector)).sort();
}

/**
 * The list selectors of one site's stylesheet: rules scoped to the site, plus generic
 * rules held out of `generic.css` because of an exception on some other site, minus the
 * exceptions that apply to this site.
 */
export function siteSelectors(input: HidingInput, site: string): string[] {
  const exceptions = input.siteExceptions.get(site) ?? new Set<string>();
  const out = new Set<string>(input.site.get(site) ?? []);
  for (const selector of input.generic) {
    if (input.exceptedAnywhere.has(selector)) out.add(selector);
  }
  return [...out]
    .filter((selector) => !exceptions.has(selector) && !input.exceptedEverywhere.has(selector))
    .sort();
}

/** One rule per selector, so one bad selector can never disable its neighbours. */
export function toCss(selectors: readonly string[], header: string): string {
  const body = selectors.map((selector) => `${selector} { display: none !important; }`).join('\n');
  return `/* ${header} */\n${body}${body ? '\n' : ''}`;
}
