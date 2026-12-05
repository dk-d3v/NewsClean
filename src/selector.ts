/**
 * Selector generation for the element picker (ADR-0010). Pure functions of the DOM, so
 * they can be tested on HTML fixtures. Ids and classes are preferred over structure, so
 * a rule survives small layout changes; a selector is accepted only when it matches the
 * chosen element and at most four others.
 */
import { hidesWholePage } from './validate.ts';

/** At most this many other elements may match (ADR-0010). */
export const MAX_OTHER_MATCHES = 4;

/** Class names that describe a passing state rather than the element itself. */
const STATE_CLASS =
  /^(is-|has-)|^(active|selected|open|show|shown|hide|hidden|visible|hover|focus|focused|lazy|lazyload|lazyloaded|loaded|b-loaded|b-lazy|init|ready|sticky|fixed|current)$/i;

/** True when an id or class name looks written by a person rather than generated. */
export function isStableName(name: string): boolean {
  if (name.length === 0 || name.length > 40) return false;
  if (/\d{6,}/.test(name)) return false; // long digit runs: counters, timestamps
  if (/^(css|sc|jsx|emotion|svelte)-/i.test(name)) return false; // CSS-in-JS hashes
  // Hash-like tokens mixing letters and digits, such as a1b2c3d4e5
  if (
    /^[a-z0-9_-]{10,}$/i.test(name) &&
    /\d/.test(name) &&
    /[a-z]/i.test(name) &&
    !/[_-]/.test(name)
  ) {
    return false;
  }
  return true;
}

export function escapeName(name: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(name);
  return name.replace(/^(\d)/, '\\3$1 ').replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
}

function stableClasses(el: Element): string[] {
  return [...el.classList].filter((c) => isStableName(c) && !STATE_CLASS.test(c)).slice(0, 3);
}

/** `#id` if the element has a stable id. */
function idSelector(el: Element): string | null {
  return el.id && isStableName(el.id) ? `#${escapeName(el.id)}` : null;
}

/** `tag.class1.class2` if the element has stable classes. */
function classSelector(el: Element): string | null {
  const classes = stableClasses(el);
  if (classes.length === 0) return null;
  return el.tagName.toLowerCase() + classes.map((c) => `.${escapeName(c)}`).join('');
}

function nthOfType(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const parent = el.parentElement;
  if (!parent) return tag;
  const same = [...parent.children].filter((c) => c.tagName === el.tagName);
  return same.length === 1 ? tag : `${tag}:nth-of-type(${same.indexOf(el) + 1})`;
}

export interface Generated {
  selector: string;
  /** How many elements the selector matches on the page, the chosen one included. */
  count: number;
}

/** Counts matches, or returns null when the selector does not match `el` itself. */
function accept(selector: string, el: Element, root: ParentNode): Generated | null {
  if (hidesWholePage(selector)) return null;
  let matches: Element[];
  try {
    matches = [...root.querySelectorAll(selector)];
  } catch {
    return null;
  }
  if (!matches.includes(el) || matches.length > 1 + MAX_OTHER_MATCHES) return null;
  return { selector, count: matches.length };
}

/**
 * Turns a chosen element into a selector, trying in order: its id; its tag and classes;
 * either prefixed by the nearest ancestor with a usable id or class; a short structural
 * path. Returns null when none is acceptable.
 */
export function generateSelector(
  el: Element,
  root: ParentNode = el.ownerDocument,
): Generated | null {
  const tag = el.tagName.toLowerCase();
  if (tag === 'html' || tag === 'body') return null;

  const own = [idSelector(el), classSelector(el)].filter((s): s is string => s !== null);
  for (const candidate of own) {
    const found = accept(candidate, el, root);
    if (found) return found;
  }

  // Either of the above, prefixed by the nearest ancestor with a usable id or class.
  // An element with neither goes straight to the structural path, which names it alone.
  for (
    let anc = el.parentElement;
    anc && anc.tagName !== 'BODY' && anc.tagName !== 'HTML';
    anc = anc.parentElement
  ) {
    const prefix = idSelector(anc) ?? classSelector(anc);
    if (!prefix) continue;
    for (const candidate of own) {
      const found = accept(`${prefix} ${candidate}`, el, root);
      if (found) return found;
    }
    break;
  }

  // A short structural path, anchored on an ancestor id when one is near
  const steps: string[] = [];
  let node: Element | null = el;
  for (let level = 0; node && level < 4; level++) {
    if (node.tagName === 'BODY' || node.tagName === 'HTML') break;
    const anchor = level > 0 ? idSelector(node) : null;
    if (anchor) {
      steps.unshift(anchor);
      break;
    }
    steps.unshift(nthOfType(node));
    node = node.parentElement;
  }
  return accept(steps.join(' > '), el, root);
}
