/**
 * Builds the extension into dist/ (system design sections 4 and 5).
 *   node tools/build.ts         release build
 *   node tools/build.ts --dev   adds declarativeNetRequestFeedback (ADR-0001)
 */
import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
import { lintRules } from './compiler/lint.ts';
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

// The project's own rules (ADR-0005): lint first, so a faulty rule stops the build
const ownFiles = [
  {
    path: 'rules/ad-networks.txt',
    domains: null as readonly string[] | null,
    site: null as string | null,
  },
  ...targets.map((t) => ({ path: `rules/sites/${t.site}.txt`, domains: t.domains, site: t.site })),
];
const ownTexts: string[] = [];
const ownHidingCount: Record<string, number> = {};
for (const file of ownFiles) {
  if (!existsSync(join(root, file.path))) {
    problems.push(`${file.path}: missing`);
    continue;
  }
  const text = read(file.path);
  for (const p of lintRules(text, file.domains))
    problems.push(`${file.path}:${p.line}: ${p.message}`);
  ownTexts.push(text);
  if (file.site) {
    ownHidingCount[file.site] = text.split('\n').filter((l) => /^[^!#]*#@?#/.test(l.trim())).length;
  }
}

// Network rulesets: the project's own, then one per list
const rulesets: { id: string; rules: Rule[] }[] = [];
const report: Record<string, unknown> = { builtAt: new Date().toISOString(), rulesets: {} };
const rulesetReport = report.rulesets as Record<string, unknown>;

const own = await compileNetwork(ownTexts.join('\n'));
rulesets.push({ id: 'newsclean', rules: own.rules });
rulesetReport.newsclean = {
  rules: own.rules.length,
  dropped: own.dropped,
  converterErrors: own.converterErrors,
};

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
// The project's hiding rules come last, so their exceptions can undo a list rule (ADR-0004)
for (const text of ownTexts) collectHiding(text, targetDomains, hiding);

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
  write(
    `css/site-${target.site}.css`,
    toCss(
      selectors,
      `Hiding rules for ${target.site}: the lists' and rules/sites/${target.site}.txt.`,
    ),
  );
  siteReport[target.site] = {
    selectors: selectors.length,
    ownRules: ownHidingCount[target.site] ?? 0,
  };
}
report.hiding = { genericSelectors: generic.length, sites: siteReport, dropped: hiding.dropped };

// Scripts: one bundle per entry point (ADR-0011)
const entries = {
  'service-worker.js': 'src/service-worker.ts',
  'popup/popup.js': 'src/popup/popup.ts',
  'options/options.js': 'src/options/options.ts',
  'picker.js': 'src/picker.ts',
  'user-hide.js': 'src/user-hide.ts',
};
// Scripts that run inside web pages are classic scripts, not modules
const pageScripts = new Set(['picker.js', 'user-hide.js']);
for (const [out, entry] of Object.entries(entries)) {
  await build({
    entryPoints: [join(root, entry)],
    outfile: join(dist, out),
    bundle: true,
    format: pageScripts.has(out) ? 'iife' : 'esm',
    // Code labelled DEV: is kept only in development builds
    dropLabels: dev ? [] : ['DEV'],
    target: 'chrome120',
    minify: false,
    logLevel: 'warning',
  });
  const networkCalls = findNetworkCalls(readFileSync(join(dist, out), 'utf8'));
  if (networkCalls.length > 0) problems.push(`network code in ${out}: ${networkCalls.join(', ')}`);
}

// Pages, stylesheets and messages, copied as they are
for (const path of [
  'popup/popup.html',
  'popup/popup.css',
  'options/options.html',
  'options/options.css',
  'ui/tokens.css',
]) {
  mkdirSync(dirname(join(dist, path)), { recursive: true });
  cpSync(join(root, 'src', path), join(dist, path));
}
cpSync(join(root, 'src/_locales'), join(dist, '_locales'), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  mkdirSync(join(dist, 'icons'), { recursive: true });
  cpSync(join(root, `src/icons/icon-${size}.png`), join(dist, `icons/icon-${size}.png`));
}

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
      .map((t) => `${t.site} ${(siteReport[t.site] as { selectors: number }).selectors}`)
      .join(', ') +
    `\n  full report: dist/reports/rules-report.json`,
);
