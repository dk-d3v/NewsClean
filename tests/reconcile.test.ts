import { describe, expect, it, vi } from 'vitest';
import {
  BADGE_COLOUR,
  desiredDynamicRules,
  reconcile,
  SITE_SWITCH_PRIORITY,
  type ReconcileApis,
} from '../src/reconcile.ts';
import { desiredRegistrations } from '../src/registrations.ts';
import { defaultState } from '../src/state.ts';
import { targets } from '../src/targets.ts';

type Rule = chrome.declarativeNetRequest.Rule;
type Registered = chrome.scripting.RegisteredContentScript;

/** A fake of the Chrome APIs the reconciler uses, holding rules and registrations. */
function fakeChrome() {
  const chromeState = { rules: [] as Rule[], registered: [] as Registered[], badge: false };
  const apis = {
    dnr: {
      getDynamicRules: vi.fn(() => Promise.resolve(chromeState.rules)),
      updateDynamicRules: vi.fn((o: { removeRuleIds?: number[]; addRules?: Rule[] }) => {
        chromeState.rules = chromeState.rules
          .filter((r) => !o.removeRuleIds?.includes(r.id))
          .concat(o.addRules ?? []);
        return Promise.resolve();
      }),
      setExtensionActionOptions: vi.fn(() => {
        chromeState.badge = true;
        return Promise.resolve();
      }),
    },
    scripting: {
      getRegisteredContentScripts: vi.fn(() => Promise.resolve(chromeState.registered)),
      unregisterContentScripts: vi.fn((o: { ids: string[] }) => {
        chromeState.registered = chromeState.registered.filter((r) => !o.ids.includes(r.id));
        return Promise.resolve();
      }),
      registerContentScripts: vi.fn((list: Registered[]) => {
        chromeState.registered = chromeState.registered.concat(list);
        return Promise.resolve();
      }),
    },
    action: { setBadgeBackgroundColor: vi.fn(() => Promise.resolve()) },
  };
  return { chromeState, apis: apis as unknown as ReconcileApis, raw: apis };
}

describe('desiredDynamicRules', () => {
  it('has no rule when no site is switched off', () => {
    expect(desiredDynamicRules(defaultState())).toEqual([]);
  });

  it('also allows requests the switched-off sites send, for pages being torn down', () => {
    const rules = desiredDynamicRules({ ...defaultState(), disabledSites: ['sozcu.com.tr'] });
    expect(rules[1]).toEqual({
      id: 2,
      priority: SITE_SWITCH_PRIORITY,
      action: { type: 'allow' },
      condition: { initiatorDomains: ['sozcu.com.tr'] },
    });
  });

  it('allows every request of switched-off sites, above every other rule', () => {
    const [rule] = desiredDynamicRules({
      ...defaultState(),
      disabledSites: ['sozcu.com.tr', 'a.com'],
    });
    expect(rule).toMatchObject({
      priority: SITE_SWITCH_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: ['a.com', 'sozcu.com.tr'], resourceTypes: ['main_frame'] },
    });
  });
});

describe('desiredRegistrations with switched-off sites', () => {
  it('excludes each switched-off site and its subdomains from every registration', () => {
    for (const registration of desiredRegistrations(targets, ['sozcu.com.tr'])) {
      expect(registration.excludeMatches).toEqual(['*://sozcu.com.tr/*', '*://*.sozcu.com.tr/*']);
    }
  });

  it('sets no exclusion when no site is switched off', () => {
    for (const registration of desiredRegistrations(targets, [])) {
      expect(registration.excludeMatches).toBeUndefined();
    }
  });
});

describe('reconcile', () => {
  it('replaces rules and registrations with what the state asks for', async () => {
    const { chromeState, apis, raw } = fakeChrome();
    chromeState.rules = [{ id: 7, priority: 1, action: { type: 'block' }, condition: {} }];
    await reconcile({ ...defaultState(), disabledSites: ['haberler.com'] }, targets, apis);
    expect(chromeState.rules.map((r) => r.id)).toEqual([1, 2]);
    expect(chromeState.registered).toHaveLength(targets.length + 1);
    expect(chromeState.badge).toBe(true);
    expect(raw.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: BADGE_COLOUR });
  });

  it('is idempotent', async () => {
    const { chromeState, apis } = fakeChrome();
    const state = { ...defaultState(), disabledSites: ['haberler.com'] };
    await reconcile(state, targets, apis);
    const first = structuredClone(chromeState);
    await reconcile(state, targets, apis);
    expect(chromeState).toEqual(first);
  });

  it('removes the switch rule when the last site is switched back on', async () => {
    const { chromeState, apis } = fakeChrome();
    await reconcile({ ...defaultState(), disabledSites: ['haberler.com'] }, targets, apis);
    await reconcile(defaultState(), targets, apis);
    expect(chromeState.rules).toEqual([]);
    expect(chromeState.registered.every((r) => r.excludeMatches === undefined)).toBe(true);
  });
});

describe('user rules in the reconciler', () => {
  it('turns block rules into one host rule and one rule per path, below the switch', () => {
    const rules = desiredDynamicRules({
      ...defaultState(),
      blockRules: [
        { id: 'a', pattern: 'b.example.com', createdAt: '' },
        { id: 'b', pattern: 'a.example.com', createdAt: '' },
        { id: 'c', pattern: 'example.com/banners/', createdAt: '' },
      ],
    });
    expect(rules).toEqual([
      {
        id: 3,
        priority: 900_000,
        action: { type: 'block' },
        condition: {
          requestDomains: ['a.example.com', 'b.example.com'],
          excludedResourceTypes: ['main_frame'],
        },
      },
      {
        id: 100,
        priority: 900_000,
        action: { type: 'block' },
        condition: { urlFilter: '||example.com/banners/', excludedResourceTypes: ['main_frame'] },
      },
    ]);
  });

  it('registers user-hide.js only for the sites with hide rules', () => {
    expect(desiredRegistrations(targets, [], []).some((r) => r.id === 'user-hide')).toBe(false);
    const hide = desiredRegistrations(targets, ['x.com'], ['sozcu.com.tr']).find(
      (r) => r.id === 'user-hide',
    );
    expect(hide).toMatchObject({
      js: ['user-hide.js'],
      matches: ['*://sozcu.com.tr/*', '*://*.sozcu.com.tr/*'],
      excludeMatches: ['*://x.com/*', '*://*.x.com/*'],
      runAt: 'document_start',
    });
  });
});
