/**
 * Builds the extension into dist/.
 *   node tools/build.ts         release build
 *   node tools/build.ts --dev   adds declarativeNetRequestFeedback (ADR-0001)
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRuleset, findNetworkCalls } from './checks.ts';
import type { Target } from '../src/targets.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const dev = process.argv.includes('--dev');

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(join(root, path), 'utf8')) as T;
}

function fail(messages: string[]): never {
  for (const message of messages) console.error(`build: ${message}`);
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'rulesets'), { recursive: true });
mkdirSync(join(dist, 'css'), { recursive: true });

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

// Manifest
const pkg = readJson<{ version: string }>('package.json');
const manifest = readJson<Record<string, unknown> & { permissions: string[] }>('src/manifest.json');
manifest.version = pkg.version;
if (dev) manifest.permissions = [...manifest.permissions, 'declarativeNetRequestFeedback'];
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

// Ruleset (hand-written in phase 1, compiled from phase 2 on)
const ruleset: unknown = readJson('rules/handwritten/newsclean.json');
const rulesetProblems = checkRuleset(ruleset);
if (rulesetProblems.length > 0) fail(rulesetProblems.map((p) => `newsclean ruleset: ${p}`));
copyFileSync(join(root, 'rules/handwritten/newsclean.json'), join(dist, 'rulesets/newsclean.json'));

// One stylesheet per target site; empty until rules are written for it
const targets = readJson<Target[]>('rules/targets.json');
for (const target of targets) {
  const source = join(root, `rules/handwritten/site-${target.site}.css`);
  const out = join(dist, `css/site-${target.site}.css`);
  if (existsSync(source)) copyFileSync(source, out);
  else writeFileSync(out, `/* No rules for ${target.site} yet. */\n`);
}

// No network code in the package
const networkCalls = findNetworkCalls(readFileSync(join(dist, 'service-worker.js'), 'utf8'));
if (networkCalls.length > 0)
  fail([`network code in service-worker.js: ${networkCalls.join(', ')}`]);

console.log(
  `build: ${dev ? 'development' : 'release'} build of ${pkg.version} in dist/ ` +
    `(${(ruleset as unknown[]).length} network rules, ${targets.length} site stylesheets)`,
);
