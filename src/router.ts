/**
 * The message router (ADR-0008): runs changes one at a time through a single queue,
 * writes the new state, reconciles, and puts the old state back if applying it fails.
 */
import { failure, type Message, type Result, type SiteState } from './messages.ts';
import {
  isDisabled,
  isSameOrSubdomain,
  MAX_DISABLED_SITES,
  normaliseSite,
  readState,
  siteFromUrl,
  writeState,
  type StorageArea,
  type StoredState,
} from './state.ts';
import type { Target } from './targets.ts';

export interface RouterDeps {
  storage: StorageArea;
  targets: readonly Target[];
  /** Applies a state to Chrome; rejects if Chrome refuses it. */
  apply: (state: StoredState) => Promise<void>;
}

export type Reply = Result<object>;

export function createRouter(deps: RouterDeps): (message: Message) => Promise<Reply> {
  let queue: Promise<unknown> = Promise.resolve();

  /** Runs `task` after every earlier change has finished, whatever its outcome. */
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  }

  function isTarget(site: string): boolean {
    return deps.targets.some((t) => t.domains.some((d) => isSameOrSubdomain(site, d)));
  }

  async function getSiteState(url: string | undefined): Promise<Result<SiteState>> {
    const state = await readState(deps.storage);
    const site = siteFromUrl(url);
    if (!site) return { ok: true, site: null, supported: false, enabled: false, isTarget: false };
    return {
      ok: true,
      site,
      supported: true,
      enabled: state ? !isDisabled(state, site) : true,
      isTarget: isTarget(site),
    };
  }

  async function change(update: (state: StoredState) => StoredState | Reply): Promise<Reply> {
    const before = await readState(deps.storage);
    if (!before) return failure('newer_state');
    const after = update(before);
    if (!('schemaVersion' in after)) return after;
    await writeState(deps.storage, after);
    try {
      await deps.apply(after);
    } catch (error) {
      console.error('NewsClean: change could not be applied, rolled back', error);
      await writeState(deps.storage, before);
      await deps.apply(before).catch(() => undefined);
      return failure('apply_failed');
    }
    return { ok: true };
  }

  function setSiteEnabled(rawSite: string, enabled: boolean): Promise<Reply> {
    const site = normaliseSite(rawSite);
    if (!site) return Promise.resolve(failure('invalid_site'));
    return change((state) => {
      const others = state.disabledSites.filter((s) => s !== site);
      if (enabled) {
        // Switching on also removes switches set on a parent site that cover this one
        const kept = others.filter((s) => !isSameOrSubdomain(site, s));
        return { ...state, disabledSites: kept };
      }
      if (others.length >= MAX_DISABLED_SITES) return failure('too_many_sites');
      return { ...state, disabledSites: [...others, site].sort() };
    });
  }

  return (message: Message): Promise<Reply> => {
    switch (message.type) {
      case 'getSiteState':
        return getSiteState(message.url);
      case 'setSiteEnabled':
        return enqueue(() => setSiteEnabled(message.site, message.enabled));
    }
  };
}
