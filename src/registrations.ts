import type { Target } from './targets.ts';

type RegisteredContentScript = chrome.scripting.RegisteredContentScript;

/** The part of `chrome.scripting` the registration sync uses, so tests can pass a fake. */
export type ScriptingApi = Pick<
  typeof chrome.scripting,
  'getRegisteredContentScripts' | 'unregisterContentScripts' | 'registerContentScripts'
>;

/** Match patterns for a list of domains: each domain and all of its subdomains. */
export function matchPatterns(domains: readonly string[]): string[] {
  return domains.flatMap((domain) => [`*://${domain}/*`, `*://*.${domain}/*`]);
}

/** One stylesheet registration per target site (system design section 5.2). */
export function desiredRegistrations(sites: readonly Target[]): RegisteredContentScript[] {
  return sites.map((target) => ({
    id: `site-css:${target.site}`,
    css: [`css/site-${target.site}.css`],
    matches: matchPatterns(target.domains),
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true,
  }));
}

/**
 * Replace every registration of this extension with the desired set.
 * Idempotent: running it twice leaves the same registrations.
 */
export async function syncRegistrations(
  api: ScriptingApi,
  desired: RegisteredContentScript[],
): Promise<void> {
  const existing = await api.getRegisteredContentScripts();
  const ids = existing.map((script) => script.id);
  if (ids.length > 0) {
    await api.unregisterContentScripts({ ids });
  }
  if (desired.length > 0) {
    await api.registerContentScripts(desired);
  }
}
