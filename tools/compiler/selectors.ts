/**
 * Selector validation for hiding rules (system design section 4.2, step 7). Only standard
 * CSS that Chrome understands is let through; list extensions such as `:has-text()` or
 * `:-abp-has()` are refused, because they need script (ADR-0004).
 */
import { generate, parse, walk, type CssNode, type Selector } from 'css-tree';

const ALLOWED_PSEUDO_CLASSES = new Set([
  'not',
  'is',
  'where',
  'has',
  'nth-child',
  'nth-last-child',
  'nth-of-type',
  'nth-last-of-type',
  'first-child',
  'last-child',
  'only-child',
  'first-of-type',
  'last-of-type',
  'only-of-type',
  'empty',
  'link',
  'any-link',
  'checked',
  'disabled',
  'enabled',
  'target',
  'lang',
  'dir',
  'root',
]);

const ALLOWED_PSEUDO_ELEMENTS = new Set(['before', 'after']);

export type SelectorCheck = { ok: true; selectors: string[] } | { ok: false; reason: string };

/** True when the rightmost compound of a selector would select the whole page. */
function hidesWholePage(selector: Selector): boolean {
  const parts = selector.children.toArray();
  let start = parts.length;
  while (start > 0 && parts[start - 1]?.type !== 'Combinator') start--;
  const subject = parts.slice(start);
  // A lone `*` hides everything only when it is the whole selector; `.ad > *` is fine.
  const first = parts[0];
  const loneUniversal = parts.length === 1 && first?.type === 'TypeSelector' && first.name === '*';
  return (
    loneUniversal ||
    subject.some(
      (node) =>
        (node.type === 'TypeSelector' && ['html', 'body'].includes(node.name.toLowerCase())) ||
        (node.type === 'PseudoClassSelector' && node.name.toLowerCase() === 'root'),
    )
  );
}

/**
 * Checks one hiding selector (which may be a comma-separated list). On success returns
 * each selector of the list on its own, so each can be written as a separate CSS rule.
 */
export function checkSelector(text: string): SelectorCheck {
  if (text.length === 0 || text.length > 1000) return { ok: false, reason: 'empty or too long' };
  let parseError = false;
  let ast: CssNode;
  try {
    ast = parse(text, {
      context: 'selectorList',
      onParseError: () => {
        parseError = true;
      },
    });
  } catch {
    return { ok: false, reason: 'not valid CSS' };
  }
  if (parseError || ast.type !== 'SelectorList') return { ok: false, reason: 'not valid CSS' };
  let reason: string | null = null;
  walk(ast, (node) => {
    if (reason) return;
    if (
      node.type === 'PseudoClassSelector' &&
      !ALLOWED_PSEUDO_CLASSES.has(node.name.toLowerCase())
    ) {
      reason = `non-standard or unsupported :${node.name}`;
    } else if (
      node.type === 'PseudoElementSelector' &&
      !ALLOWED_PSEUDO_ELEMENTS.has(node.name.toLowerCase())
    ) {
      reason = `unsupported ::${node.name}`;
    } else if (node.type === 'Raw') {
      reason = 'not valid CSS';
    }
  });
  if (reason) return { ok: false, reason };
  const selectors: string[] = [];
  for (const child of ast.children.toArray()) {
    if (child.type !== 'Selector') return { ok: false, reason: 'not valid CSS' };
    if (hidesWholePage(child)) return { ok: false, reason: 'would hide the whole page' };
    selectors.push(generate(child));
  }
  return { ok: true, selectors };
}
