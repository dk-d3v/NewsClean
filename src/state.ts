/**
 * Stored state (system design section 6.1; ADR-0008). `chrome.storage.local` holds the
 * truth; only the service worker writes it.
 */

/** A site is a host name in lower case, without a leading `www.` (assumption A-3). */
export type Site = string;

export interface BlockRule {
  id: string;
  pattern: string;
  createdAt: string;
}

export interface HideRule {
  id: string;
  selector: string;
  createdAt: string;
  source: 'picker' | 'manual' | 'import';
}

export interface StoredState {
  schemaVersion: 1;
  /** Sites where blocking is switched off, at most MAX_DISABLED_SITES. */
  disabledSites: Site[];
  /** The user's block rules (phase 5). */
  blockRules: BlockRule[];
  /** Index of the sites that have hide rules (phase 5). */
  hideSites: Site[];
}

export const SCHEMA_VERSION = 1;

/** Hide rules are stored one key per site, so `user-hide.js` reads only what it needs. */
export function hideKey(site: Site): string {
  return `hide:${site}`;
}

export async function readHideRules(storage: StorageArea, site: Site): Promise<HideRule[]> {
  const value = (await storage.get([hideKey(site)]))[hideKey(site)];
  return Array.isArray(value) ? (value as HideRule[]) : [];
}
export const MAX_DISABLED_SITES = 500;

/** The part of `chrome.storage.local` the state module uses, so tests can pass a fake. */
export interface StorageArea {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const KEYS = ['schemaVersion', 'disabledSites', 'blockRules', 'hideSites'] as const;

export function defaultState(): StoredState {
  return { schemaVersion: SCHEMA_VERSION, disabledSites: [], blockRules: [], hideSites: [] };
}

/**
 * Turns what storage holds into the current schema. Returns null for a schema version
 * newer than this build knows: such state is left untouched (system design section 7).
 */
export function migrate(raw: Record<string, unknown>): StoredState | null {
  const version = raw.schemaVersion;
  if (version === undefined) return defaultState();
  if (version !== SCHEMA_VERSION) return null;
  const strings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    disabledSites: strings(raw.disabledSites),
    blockRules: Array.isArray(raw.blockRules) ? (raw.blockRules as BlockRule[]) : [],
    hideSites: strings(raw.hideSites),
  };
}

export async function readState(storage: StorageArea): Promise<StoredState | null> {
  return migrate(await storage.get([...KEYS]));
}

export async function writeState(storage: StorageArea, state: StoredState): Promise<void> {
  await storage.set({ ...state });
}

/** A label of letters, digits and inner hyphens. */
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Normalises a host name to a site: lower case, no trailing dot, no leading `www.`.
 * Returns null when it is not a valid domain name with at least one dot.
 */
export function normaliseSite(host: string): Site | null {
  let site = host.trim().toLowerCase().replace(/\.$/, '');
  if (site.startsWith('www.')) site = site.slice(4);
  const labels = site.split('.');
  if (labels.length < 2 || site.length > 253) return null;
  if (!labels.every((label) => LABEL.test(label))) return null;
  if (/^\d+$/.test(labels[labels.length - 1] ?? '')) return null;
  return site;
}

/** The site of a page address, or null for pages the extension does not run on. */
export function siteFromUrl(url: string | undefined): Site | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  return normaliseSite(parsed.hostname);
}

/** True when `site` is `parent` or one of its subdomains. */
export function isSameOrSubdomain(site: Site, parent: Site): boolean {
  return site === parent || site.endsWith(`.${parent}`);
}

/** True when blocking is switched off for `site` (a switch covers subdomains). */
export function isDisabled(state: StoredState, site: Site): boolean {
  return state.disabledSites.some((disabled) => isSameOrSubdomain(site, disabled));
}
