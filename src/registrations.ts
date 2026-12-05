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
 * The registrations of system design section 5.2: `generic.css` on all pages, one
 * stylesheet per target site, and `user-hide.js` on the sites with hide rules. Every one
 * excludes the sites where blocking is switched off (ADR-0006).
 */
export function desiredRegistrations(
  sites: readonly Target[],
  disabledSites: readonly string[] = [],
  hideSites: readonly string[] = [],
): RegisteredContentScript[] {
  const exclude = disabledSites.length > 0 ? { excludeMatches: matchPatterns(disabledSites) } : {};
  const generic: RegisteredContentScript = {
    id: 'generic-css',
    css: ['css/generic.css'],
    matches: ALL_PAGES,
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true,
    ...exclude,
  };
  const perSite = sites.map((target): RegisteredContentScript => ({
    id: `site-css:${target.site}`,
    css: [`css/site-${target.site}.css`],
    matches: matchPatterns(target.domains),
    runAt: 'document_start',
    allFrames: false,
    persistAcrossSessions: true,
    ...exclude,
  }));
  // The user's hide rules, only on the sites that have some (ADR-0007)
  const userHide: RegisteredContentScript[] =
    hideSites.length > 0
      ? [
          {
            id: 'user-hide',
            js: ['user-hide.js'],
            matches: matchPatterns(hideSites),
            runAt: 'document_start',
            allFrames: false,
            persistAcrossSessions: true,
            ...exclude,
          },
        ]
      : [];
  return [generic, ...perSite, ...userHide];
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
