/**
 * The one validator for the user's rules (ADR-0007; system design section 6.2), used by
 * the picker, the settings page, the file import and the service worker. Every refusal
 * has a code that maps to a Turkish and an English message (`error_<code>`).
 *
 * The service worker has no DOM, so whether the browser can parse a selector is checked
 * by the pages that have one, through the `parses` argument. The service worker checks
 * everything else, and `user-hide.js` applies each rule on its own, so an unparsable
 * selector that reached storage would have no effect.
 */
import { normaliseSite, type Site } from './state.ts';

export type RuleErrorCode =
  | 'block_empty'
  | 'block_invalid_host'
  | 'block_bad_characters'
  | 'block_too_long'
  | 'hide_invalid_site'
  | 'hide_empty'
  | 'hide_too_long'
  | 'hide_invalid_selector'
  | 'hide_whole_page';

export type Checked<T> = ({ ok: true } & T) | { ok: false; code: RuleErrorCode };

export const MAX_BLOCK_RULES = 1_000;
export const MAX_HIDE_RULES = 2_000;
export const MAX_SELECTOR_LENGTH = 1_000;
export const MAX_PATTERN_LENGTH = 500;

/** Characters of the filter syntax that a block rule may not contain (ADR-0007). */
const FILTER_CHARACTERS = /[*^|$\s"'<>\\]/;

/**
 * A block rule pattern: a host name with an optional path prefix, such as
 * `ads.example.com` or `example.com/banners/`. A pasted full address is reduced to that
 * form: the scheme, query and fragment are dropped.
 */
export function checkBlockPattern(raw: string): Checked<{ pattern: string }> {
  let text = raw.trim();
  if (text === '') return { ok: false, code: 'block_empty' };
  if (text.length > MAX_PATTERN_LENGTH) return { ok: false, code: 'block_too_long' };
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/[?#].*$/, '');
  if (FILTER_CHARACTERS.test(text)) return { ok: false, code: 'block_bad_characters' };
  const slash = text.indexOf('/');
  const hostPart = slash === -1 ? text : text.slice(0, slash);
  const path = slash === -1 ? '' : text.slice(slash);
  const host = normaliseSite(hostPart.replace(/:\d+$/, ''));
  if (!host) return { ok: false, code: 'block_invalid_host' };
  return { ok: true, pattern: path === '/' || path === '' ? host : host + path };
}

/**
 * Walks a selector and returns the positions of the characters for which `stop` holds
 * outside brackets, parentheses and quotes. Pure string work, so it runs in the service
 * worker too.
 */
function topLevel(text: string, stop: (c: string) => boolean): number[] {
  const found: number[] = [];
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && stop(c)) found.push(i);
  }
  return found;
}

/** The selectors of a selector list, split at its top-level commas. */
export function selectorParts(selector: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const comma of topLevel(selector, (c) => c === ',')) {
    parts.push(selector.slice(start, comma).trim());
    start = comma + 1;
  }
  parts.push(selector.slice(start).trim());
  return parts;
}

/**
 * The last compound selector of each selector in a list: the element the rule would
 * hide, which follows the last top-level combinator (space, >, +, ~).
 */
export function subjects(selector: string): string[] {
  return selectorParts(selector).map((part) => {
    const combinators = topLevel(part, (c) => c === ' ' || c === '>' || c === '+' || c === '~');
    const cut = combinators.length > 0 ? (combinators[combinators.length - 1] ?? -1) + 1 : 0;
    return part.slice(cut).trim();
  });
}

/** True when a selector would hide the whole page (system design section 6.2). */
export function hidesWholePage(selector: string): boolean {
  // A lone `*` hides everything only when it is a whole selector; `.ad > *` is fine
  if (selectorParts(selector).some((part) => part === '*')) return true;
  return subjects(selector).some((subject) => {
    const s = subject.toLowerCase();
    return /^(html|body)(?![\w-])/.test(s) || s.startsWith(':root');
  });
}

/**
 * A hide rule: a site plus a CSS selector.
 * @param parses Whether the browser can parse the selector; pages pass a DOM check.
 */
export function checkHideRule(
  rawSite: string,
  rawSelector: string,
  parses?: (selector: string) => boolean,
): Checked<{ site: Site; selector: string }> {
  const site = normaliseSite(
    rawSite
      .trim()
      .replace(/^[a-z]+:\/\//i, '')
      .replace(/[/?#].*$/, ''),
  );
  if (!site) return { ok: false, code: 'hide_invalid_site' };
  const selector = rawSelector.trim();
  if (selector === '') return { ok: false, code: 'hide_empty' };
  if (selector.length > MAX_SELECTOR_LENGTH) return { ok: false, code: 'hide_too_long' };
  if (/[{}]/.test(selector) || (parses && !parses(selector))) {
    return { ok: false, code: 'hide_invalid_selector' };
  }
  if (hidesWholePage(selector)) return { ok: false, code: 'hide_whole_page' };
  return { ok: true, site, selector };
}

/** The DOM check pages pass to `checkHideRule`: the browser itself parses the selector. */
export function domParses(selector: string): boolean {
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
}
