/**
 * Writes build/page-checks/hidden-<site>.js for each target site: a function to run in a
 * page (with the Chrome DevTools MCP plugin's evaluate_script) that lists the elements
 * our stylesheets select but that are still displayed, because a page rule with
 * `!important` and higher specificity wins (see docs/rule-authoring.md).
 * Run after a build: node tools/page-checks/make-hidden-check.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Target } from '../../src/targets.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dist = join(root, 'dist');
const out = join(root, 'build', 'page-checks');
const targets = JSON.parse(readFileSync(join(root, 'rules/targets.json'), 'utf8')) as Target[];

function selectors(file: string): string[] {
  const found: string[] = [];
  for (const line of readFileSync(join(dist, 'css', file), 'utf8').split('\n')) {
    const match = /^(.*) \{ display: none !important; \}$/.exec(line);
    if (match?.[1]) found.push(match[1]);
  }
  return found;
}

mkdirSync(out, { recursive: true });
for (const target of targets) {
  const list = [...selectors('generic.css'), ...selectors(`site-${target.site}.css`)];
  const script = `() => {
  const selectors = ${JSON.stringify(list)};
  let matched = 0;
  const notHidden = [];
  for (const selector of selectors) {
    let elements;
    try { elements = document.querySelectorAll(selector); } catch { continue; }
    for (const el of elements) {
      matched++;
      const display = getComputedStyle(el).display;
      if (display !== 'none') notHidden.push(selector + ' -> ' + el.tagName + '.' + String(el.className).slice(0, 60) + ' display:' + display);
    }
  }
  return { matched, notHiddenCount: notHidden.length, notHidden: notHidden.slice(0, 20) };
}
`;
  writeFileSync(join(out, `hidden-${target.site}.js`), script);
  console.log(`page-checks: build/page-checks/hidden-${target.site}.js (${list.length} selectors)`);
}
