/**
 * Downloads every list in lists/sources.json into lists/vendor/ and records the date,
 * size, version and SHA-256 in lists/vendor/manifest.json (ADR-0002). Run before a
 * release, review the diff and the build's rules report, then commit.
 * This is the only part of the project that uses the network; it is never shipped.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDownload, listVersion, readSources, type SnapshotRecord } from './sources.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'lists/vendor/manifest.json');
const previous: SnapshotRecord[] = existsSync(manifestPath)
  ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as SnapshotRecord[])
  : [];

const records: SnapshotRecord[] = [];
let failed = false;
for (const source of readSources(root)) {
  const response = await fetch(source.url);
  if (!response.ok) {
    console.error(`lists:update: ${source.id}: HTTP ${response.status}`);
    failed = true;
    continue;
  }
  const text = (await response.text()).replace(/\r\n/g, '\n');
  const before = previous.find((record) => record.file === source.file);
  const problem = checkDownload(text, before?.bytes ?? null);
  if (problem) {
    console.error(`lists:update: ${source.id}: ${problem}; snapshot left unchanged`);
    failed = true;
    if (before) records.push(before);
    continue;
  }
  writeFileSync(join(root, 'lists/vendor', source.file), text);
  const record: SnapshotRecord = {
    file: source.file,
    url: source.url,
    downloadedAt: new Date().toISOString(),
    sha256: createHash('sha256').update(text).digest('hex'),
    bytes: Buffer.byteLength(text, 'utf8'),
    version: listVersion(text),
  };
  records.push(record);
  console.log(
    `lists:update: ${source.id}: version ${record.version ?? '?'}, ${record.bytes} bytes` +
      (before ? ` (was ${before.bytes})` : ''),
  );
}
writeFileSync(manifestPath, JSON.stringify(records, null, 2) + '\n');
if (failed) process.exit(1);
