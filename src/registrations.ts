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

/** All http and https pages, for `generic.css`. */
export const ALL_PAGES = ['http://*/*', 'https://*/*'];

/**
 * The stylesheet registrations of system design section 5.2: `generic.css` on all pages
 * and one stylesheet per target site.
 */
export function desiredRegistrations(sites: readonly Target[]): RegisteredContentScript[] {
  const generic: RegisteredContentScript = {
    id: 'generic-css',
    css: ['css/generic.css'],
    matches: ALL_PAGES,
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true,
  };
  const perSite = sites.map((target): RegisteredContentScript => ({
    id: `site-css:${target.site}`,
    css: [`css/site-${target.site}.css`],
    matches: matchPatterns(target.domains),
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true,
  }));
  return [generic, ...perSite];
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
