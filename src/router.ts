/**
 * The message router (ADR-0008): runs changes one at a time through a single queue,
 * writes the new state, reconciles, and puts the old state back if applying it fails.
 */
import {
  failure,
  type ErrorCode,
  type ImportEntries,
  type ImportReport,
  type Message,
  type Result,
  type SiteState,
} from './messages.ts';
import {
  hideKey,
  isDisabled,
  isSameOrSubdomain,
  MAX_DISABLED_SITES,
  normaliseSite,
  readHideRules,
  readState,
  siteFromUrl,
  writeState,
  type BlockRule,
  type HideRule,
  type Site,
  type StorageArea,
  type StoredState,
} from './state.ts';
import type { Target } from './targets.ts';
import { checkBlockPattern, checkHideRule, MAX_BLOCK_RULES, MAX_HIDE_RULES } from './validate.ts';

export interface RouterDeps {
  storage: StorageArea;
  targets: readonly Target[];
  /** Applies a state to Chrome; rejects if Chrome refuses it. */
  apply: (state: StoredState) => Promise<void>;
  /** Injects the element picker into a tab (ADR-0010). */
  injectPicker?: (tabId: number) => Promise<void>;
  newId?: () => string;
  now?: () => string;
}

export type Reply = Result<object>;

/** A change: the new state plus the hide-rule lists of the sites it touches. */
interface Change {
  state: StoredState;
  hide?: Map<Site, HideRule[]>;
  reply?: object;
}

export function createRouter(deps: RouterDeps): (message: Message) => Promise<Reply> {
  let queue: Promise<unknown> = Promise.resolve();
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const now = deps.now ?? (() => new Date().toISOString());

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

  async function countHideRules(state: StoredState): Promise<number> {
    if (state.hideSites.length === 0) return 0;
    const lists = await deps.storage.get(state.hideSites.map(hideKey));
    return Object.values(lists).reduce<number>(
      (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
      0,
    );
  }

  /** Writes a change, applies it, and restores everything it wrote if applying fails. */
  async function change(
    update: (state: StoredState) => Promise<Change | Reply> | Change | Reply,
  ): Promise<Reply> {
    const before = await readState(deps.storage);
    if (!before) return failure('newer_state');
    const result = await update(before);
    if (!('state' in result)) return result;
    const hideBefore: Record<string, unknown> = {};
    const hideAfter: Record<string, unknown> = {};
    for (const [site, rules] of result.hide ?? []) {
      hideBefore[hideKey(site)] = await readHideRules(deps.storage, site);
      hideAfter[hideKey(site)] = rules;
    }
    await deps.storage.set(hideAfter);
    await writeState(deps.storage, result.state);
    try {
      await deps.apply(result.state);
    } catch (error) {
      console.error('NewsClean: change could not be applied, rolled back', error);
      await deps.storage.set(hideBefore);
      await writeState(deps.storage, before);
      await deps.apply(before).catch(() => undefined);
      return failure('apply_failed');
    }
    return { ok: true, ...result.reply };
  }

  function setSiteEnabled(rawSite: string, enabled: boolean): Promise<Reply> {
    const site = normaliseSite(rawSite);
    if (!site) return Promise.resolve(failure('invalid_site'));
    return change((state) => {
      const others = state.disabledSites.filter((s) => s !== site);
      if (enabled) {
        // Switching on also removes switches set on a parent site that cover this one
        const kept = others.filter((s) => !isSameOrSubdomain(site, s));
        return { state: { ...state, disabledSites: kept } };
      }
      if (others.length >= MAX_DISABLED_SITES) return failure('too_many_sites');
      return { state: { ...state, disabledSites: [...others, site].sort() } };
    });
  }

  function addBlockRule(pattern: string): Promise<Reply> {
    const checked = checkBlockPattern(pattern);
    if (!checked.ok) return Promise.resolve(failure(checked.code));
    return change((state) => {
      if (state.blockRules.some((r) => r.pattern === checked.pattern)) return failure('duplicate');
      if (state.blockRules.length >= MAX_BLOCK_RULES) return failure('too_many_block_rules');
      const rule: BlockRule = { id: newId(), pattern: checked.pattern, createdAt: now() };
      return { state: { ...state, blockRules: [...state.blockRules, rule] }, reply: { rule } };
    });
  }

  function addHideRule(site: string, selector: string, source: HideRule['source']): Promise<Reply> {
    const checked = checkHideRule(site, selector);
    if (!checked.ok) return Promise.resolve(failure(checked.code));
    return change(async (state) => {
      const rules = await readHideRules(deps.storage, checked.site);
      if (rules.some((r) => r.selector === checked.selector)) return failure('duplicate');
      if ((await countHideRules(state)) >= MAX_HIDE_RULES) return failure('too_many_hide_rules');
      const rule: HideRule = { id: newId(), selector: checked.selector, createdAt: now(), source };
      const hideSites = [...new Set([...state.hideSites, checked.site])].sort();
      return {
        state: { ...state, hideSites },
        hide: new Map([[checked.site, [...rules, rule]]]),
        reply: { rule },
      };
    });
  }

  function deleteRule(
    kind: 'block' | 'hide',
    rawSite: string | undefined,
    id: string,
  ): Promise<Reply> {
    return change(async (state) => {
      if (kind === 'block') {
        const kept = state.blockRules.filter((r) => r.id !== id);
        if (kept.length === state.blockRules.length) return failure('not_found');
        return { state: { ...state, blockRules: kept } };
      }
      const site = rawSite ? normaliseSite(rawSite) : null;
      if (!site) return failure('not_found');
      const rules = await readHideRules(deps.storage, site);
      const kept = rules.filter((r) => r.id !== id);
      if (kept.length === rules.length) return failure('not_found');
      const hideSites =
        kept.length > 0 ? state.hideSites : state.hideSites.filter((s) => s !== site);
      return { state: { ...state, hideSites }, hide: new Map([[site, kept]]) };
    });
  }

  /** Merges a loaded file: adds what is valid and new, never replaces (ADR-0007). */
  function importRules(entries: ImportEntries): Promise<Reply> {
    return change(async (state) => {
      const report: ImportReport = { added: 0, duplicates: 0, rejected: [] };
      const reject = (entry: string, code: ErrorCode) => report.rejected.push({ entry, code });
      const blockRules = [...state.blockRules];
      for (const { pattern } of entries.blockRules) {
        const checked = checkBlockPattern(String(pattern ?? ''));
        if (!checked.ok) reject(String(pattern), checked.code);
        else if (blockRules.some((r) => r.pattern === checked.pattern)) report.duplicates++;
        else if (blockRules.length >= MAX_BLOCK_RULES)
          reject(checked.pattern, 'too_many_block_rules');
        else {
          blockRules.push({ id: newId(), pattern: checked.pattern, createdAt: now() });
          report.added++;
        }
      }
      const hide = new Map<Site, HideRule[]>();
      let hideCount = await countHideRules(state);
      for (const { site, selector } of entries.hideRules) {
        const checked = checkHideRule(String(site ?? ''), String(selector ?? ''));
        const label = `${String(site)} ${String(selector)}`;
        if (!checked.ok) {
          reject(label, checked.code);
          continue;
        }
        const list = hide.get(checked.site) ?? (await readHideRules(deps.storage, checked.site));
        if (list.some((r) => r.selector === checked.selector)) report.duplicates++;
        else if (hideCount >= MAX_HIDE_RULES) reject(label, 'too_many_hide_rules');
        else {
          list.push({
            id: newId(),
            selector: checked.selector,
            createdAt: now(),
            source: 'import',
          });
          hide.set(checked.site, list);
          hideCount++;
          report.added++;
        }
      }
      const hideSites = [...new Set([...state.hideSites, ...hide.keys()])].sort();
      return { state: { ...state, blockRules, hideSites }, hide, reply: report };
    });
  }

  async function startPicker(tabId: number): Promise<Reply> {
    if (!deps.injectPicker) return failure('picker_failed');
    try {
      await deps.injectPicker(tabId);
      return { ok: true };
    } catch (error) {
      console.error('NewsClean: could not start the picker', error);
      return failure('picker_failed');
    }
  }

  return (message: Message): Promise<Reply> => {
    switch (message.type) {
      case 'getSiteState':
        return getSiteState(message.url);
      case 'setSiteEnabled':
        return enqueue(() => setSiteEnabled(message.site, message.enabled));
      case 'addBlockRule':
        return enqueue(() => addBlockRule(message.pattern));
      case 'addHideRule':
        return enqueue(() => addHideRule(message.site, message.selector, message.source));
      case 'deleteRule':
        return enqueue(() => deleteRule(message.kind, message.site, message.id));
      case 'importRules':
        return enqueue(() => importRules(message.entries));
      case 'startPicker':
        return startPicker(message.tabId);
    }
  };
}
