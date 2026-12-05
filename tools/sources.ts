import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** One public list, as described in `lists/sources.json`. */
export interface ListSource {
  id: string;
  name: string;
  url: string;
  file: string;
  licence: string;
  licenceUrl: string;
  authors: string;
  homepage: string;
}

/** One entry of `lists/vendor/manifest.json`. */
export interface SnapshotRecord {
  file: string;
  url: string;
  downloadedAt: string;
  sha256: string;
  bytes: number;
  version: string | null;
}

export function readSources(root: string): ListSource[] {
  return JSON.parse(readFileSync(join(root, 'lists/sources.json'), 'utf8')) as ListSource[];
}

/** Reads the "! Version:" header line of a filter list, if it has one. */
export function listVersion(text: string): string | null {
  const match = /^! Version:\s*(.+)$/m.exec(text.slice(0, 4000));
  return match?.[1]?.trim() ?? null;
}

/** A refreshed list that shrank by more than this share is treated as a failed download. */
export const MAX_SHRINK = 0.2;

/** Returns a reason to reject a downloaded list, or null if it looks sound. */
export function checkDownload(text: string, previousBytes: number | null): string | null {
  if (!text.trimStart().startsWith('[') && !text.trimStart().startsWith('!')) {
    return 'does not look like a filter list (no header)';
  }
  const bytes = Buffer.byteLength(text, 'utf8');
  if (previousBytes !== null && bytes < previousBytes * (1 - MAX_SHRINK)) {
    return `shrank from ${previousBytes} to ${bytes} bytes (more than ${MAX_SHRINK * 100}%)`;
  }
  return null;
}
