/**
 * Builds the extension into dist/ (system design sections 4 and 5).
 *   node tools/build.ts         release build
 *   node tools/build.ts --dev   adds declarativeNetRequestFeedback (ADR-0001)
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBudget, checkRuleset, findNetworkCalls } from './checks.ts';
import {
  collectHiding,
  emptyHidingInput,
  genericSelectors,
  siteSelectors,
  toCss,
} from './compiler/hiding.ts';
import { compileNetwork } from './compiler/network.ts';
import { readSources, type SnapshotRecord } from './sources.ts';
import type { Target } from '../src/targets.ts';

type Rule = chrome.declarativeNetRequest.Rule;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const dev = process.argv.includes('--dev');
const problems: string[] = [];

function read(path: string): string {
  return readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');
}
function readJson<T>(path: string): T {
  return JSON.parse(read(path)) as T;
}
function write(path: string, content: string): void {
  writeFileSync(join(dist, path), content);
}

rmSync(dist, { recursive: true, force: true });
for (const dir of ['rulesets', 'css', 'reports']) mkdirSync(join(dist, dir), { recursive: true });

const targets = readJson<Target[]>('rules/targets.json');
const targetDomains = new Map(targets.map((t) => [t.site, t.domains]));
const snapshots = readJson<SnapshotRecord[]>('lists/vendor/manifest.json');

// Network rulesets: the project's own (hand-written until phase 3), then one per list
const rulesets: { id: string; rules: Rule[] }[] = [];
const report: Record<string, unknown> = { builtAt: new Date().toISOString(), rulesets: {} };
const rulesetReport = report.rulesets as Record<string, unknown>;

const ownRules = readJson<Rule[]>('rules/handwritten/newsclean.json');
rulesets.push({ id: 'newsclean', rules: ownRules });
rulesetReport.newsclean = { rules: ownRules.length, source: 'rules/handwritten/newsclean.json' };

const hiding = emptyHidingInput();
for (const source of readSources(root)) {
  const text = read(`lists/vendor/${source.file}`);
  const network = await compileNetwork(text);
  collectHiding(text, targetDomains, hiding);
  rulesets.push({ id: source.id, rules: network.rules });
  rulesetReport[source.id] = {
    listVersion: snapshots.find((s) => s.file === source.file)?.version ?? null,
    rules: network.rules.length,
    beforeCompaction: network.beforeCompaction,
    regexRules: network.regexRules,
    priorityClamped: network.priorityClamped,
    dropped: network.dropped,
    converterErrors: network.converterErrors,
  };
}
// The project's exceptions come last, so they can undo a list rule (ADR-0004)
collectHiding(read('rules/handwritten/hiding-exceptions.txt'), targetDomains, hiding);

for (const { id, rules } of rulesets) {
  problems.push(...checkRuleset(rules).map((p) => `${id} ruleset: ${p}`));
  write(`rulesets/${id}.json`, JSON.stringify(rules, null, 1) + '\n');
}
const budget = checkBudget(rulesets.map((r) => r.rules));
problems.push(...budget.problems);
report.budget = budget.summary;

// Hiding stylesheets
const generic = genericSelectors(hiding);
write('css/generic.css', toCss(generic, 'Generic hiding rules from the public lists.'));
const siteReport: Record<string, unknown> = {};
for (const target of targets) {
  const selectors = siteSelectors(hiding, target.site);
  const ownPath = `rules/handwritten/site-${target.site}.css`;
  const own = existsSync(join(root, ownPath)) ? read(ownPath) : '';
  write(
    `css/site-${target.site}.css`,
    toCss(selectors, `List hiding rules for ${target.site}.`) +
      (own ? `\n/* Project rules for ${target.site} (${ownPath}) */\n${own}` : ''),
  );
  siteReport[target.site] = { listSelectors: selectors.length, ownRules: own ? ownPath : null };
}
report.hiding = { genericSelectors: generic.length, sites: siteReport, dropped: hiding.dropped };

// Service worker
await build({
  entryPoints: [join(root, 'src/service-worker.ts')],
  outfile: join(dist, 'service-worker.js'),
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  minify: false,
  logLevel: 'warning',
});
const networkCalls = findNetworkCalls(readFileSync(join(dist, 'service-worker.js'), 'utf8'));
if (networkCalls.length > 0)
  problems.push(`network code in service-worker.js: ${networkCalls.join(', ')}`);

// Manifest
const pkg = readJson<{ version: string }>('package.json');
const manifest = readJson<Record<string, unknown> & { permissions: string[] }>('src/manifest.json');
manifest.version = pkg.version;
if (dev) manifest.permissions = [...manifest.permissions, 'declarativeNetRequestFeedback'];
write('manifest.json', JSON.stringify(manifest, null, 2) + '\n');

write('reports/rules-report.json', JSON.stringify(report, null, 2) + '\n');
if (problems.length > 0) {
  for (const problem of problems) console.error(`build: ${problem}`);
  process.exit(1);
}
const s = budget.summary;
console.log(
  `build: ${dev ? 'development' : 'release'} build of ${pkg.version} in dist/\n` +
    `  network rules: ${s.rules} of ${s.ruleLimit} (${rulesets.map((r) => `${r.id} ${r.rules.length}`).join(', ')}), ` +
    `regex ${s.regexRules} of ${s.regexLimit}\n` +
    `  hiding: generic.css ${generic.length} selectors; ` +
    targets
      .map((t) => `${t.site} ${(siteReport[t.site] as { listSelectors: number }).listSelectors}`)
      .join(', ') +
    `\n  full report: dist/reports/rules-report.json`,
);
