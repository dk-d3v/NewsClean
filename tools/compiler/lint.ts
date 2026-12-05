/**
 * Lint for the project's own rule files (ADR-0005). Enforces the subset of the filter
 * syntax, the site restriction of `rules/sites/<site>.txt`, and a comment above every
 * rule, so a contributor cannot write a rule the build would silently drop.
 */
import { belongsTo } from './hiding.ts';
import { checkSelector } from './selectors.ts';

export interface LintProblem {
  line: number;
  message: string;
}

/** Request options the subset allows, besides `domain=`. */
const RESOURCE_TYPES = new Set([
  'script',
  'image',
  'stylesheet',
  'xmlhttprequest',
  'subdocument',
  'media',
  'font',
  'ping',
  'websocket',
  'object',
  'other',
]);
const PLAIN_OPTIONS = new Set(['third-party', ...RESOURCE_TYPES]);

/** `||host` followed by an optional `^` or an optional path, with no wildcards. */
const NETWORK_PATTERN = /^\|\|[a-z0-9-]+(\.[a-z0-9-]+)+(\^|\/[^\s$*|^]*)?$/;

/**
 * Checks one rule file.
 * @param siteDomains The domains of the file's target site, or null for
 *   `rules/ad-networks.txt`, whose rules apply on all sites.
 */
export function lintRules(text: string, siteDomains: readonly string[] | null): LintProblem[] {
  const problems: LintProblem[] = [];
  const onSite = (domain: string) => siteDomains?.some((d) => belongsTo(domain, d)) ?? false;
  let commented = false;

  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    const report = (message: string) => {
      problems.push({ line: index + 1, message });
    };
    if (line === '') {
      commented = false;
      return;
    }
    if (line.startsWith('!')) {
      commented = true;
      return;
    }
    if (!commented) report('no comment above this rule saying what it removes');

    const cosmetic = /^([^#]*?)(#@?[?$%]?#)(.*)$/.exec(line);
    if (cosmetic) {
      const [, domainPart = '', separator = '', selector = ''] = cosmetic;
      if (siteDomains === null) {
        report('hiding rules belong in rules/sites/<site>.txt');
        return;
      }
      if (separator !== '##' && separator !== '#@#') {
        report(`"${separator}" is not in the subset; use ## or #@#`);
        return;
      }
      const domains = domainPart.split(',').map((d) => d.trim().toLowerCase());
      if (domainPart === '' || domains.some((d) => d.startsWith('~') || !onSite(d))) {
        report("a hiding rule must name this file's site (and only it) before ##");
        return;
      }
      const check = checkSelector(selector);
      if (!check.ok) report(`selector: ${check.reason}`);
      return;
    }

    const allow = line.startsWith('@@');
    const body = allow ? line.slice(2) : line;
    const dollar = body.indexOf('$');
    const pattern = dollar === -1 ? body : body.slice(0, dollar);
    const options = dollar === -1 ? [] : body.slice(dollar + 1).split(',');
    if (!NETWORK_PATTERN.test(pattern)) {
      report('a network rule must be ||domain^ or ||domain/path, with no wildcards');
      return;
    }
    if (allow && siteDomains === null) {
      report('allow rules belong in rules/sites/<site>.txt');
      return;
    }
    let domainOption: string[] | null = null;
    for (const option of options) {
      if (option.startsWith('domain=')) {
        domainOption = option.slice('domain='.length).split('|');
      } else if (!PLAIN_OPTIONS.has(option)) {
        report(`option "${option}" is not in the subset`);
      }
    }
    if (siteDomains !== null) {
      if (!domainOption || domainOption.some((d) => d.startsWith('~') || !onSite(d))) {
        report("a network rule in a site file needs domain= with this file's site only");
      }
    }
  });
  return problems;
}
