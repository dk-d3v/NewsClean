import { describe, expect, it, vi } from 'vitest';
import { createRouter } from '../src/router.ts';
import { defaultState, MAX_DISABLED_SITES, type StoredState } from '../src/state.ts';
import { targets } from '../src/targets.ts';
import { fakeStorage } from './state.test.ts';

function setup(
  initial: Record<string, unknown> = {},
  apply = vi.fn<(state: StoredState) => Promise<void>>(() => Promise.resolve()),
) {
  const storage = fakeStorage(initial);
  const route = createRouter({ storage, targets, apply });
  return { storage, route, apply };
}

describe('getSiteState', () => {
  it('reports a target site as enabled by default', async () => {
    const { route } = setup();
    expect(await route({ type: 'getSiteState', url: 'https://www.sozcu.com.tr/x' })).toEqual({
      ok: true,
      site: 'sozcu.com.tr',
      supported: true,
      enabled: true,
      isTarget: true,
    });
  });

  it('reports pages the extension does not run on as unsupported', async () => {
    const { route } = setup();
    expect(await route({ type: 'getSiteState', url: 'chrome://newtab' })).toMatchObject({
      ok: true,
      supported: false,
    });
  });

  it('reports a subdomain of a switched-off site as disabled', async () => {
    const { route } = setup({ schemaVersion: 1, disabledSites: ['haberturk.com'] });
    expect(await route({ type: 'getSiteState', url: 'https://m.haberturk.com/' })).toMatchObject({
      enabled: false,
      isTarget: true,
    });
  });
});

describe('setSiteEnabled', () => {
  it('stores the switch and applies the new state', async () => {
    const { route, storage, apply } = setup();
    expect(
      await route({ type: 'setSiteEnabled', site: 'www.Haberler.com', enabled: false }),
    ).toEqual({
      ok: true,
    });
    expect(storage.data.disabledSites).toEqual(['haberler.com']);
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({ disabledSites: ['haberler.com'] }),
    );
  });

  it('switching a subdomain back on also removes the parent switch that covers it', async () => {
    const { route, storage } = setup({
      schemaVersion: 1,
      disabledSites: ['haberturk.com', 'a.com'],
    });
    await route({ type: 'setSiteEnabled', site: 'm.haberturk.com', enabled: true });
    expect(storage.data.disabledSites).toEqual(['a.com']);
  });

  it('refuses an invalid site and changes nothing', async () => {
    const { route, storage, apply } = setup();
    expect(await route({ type: 'setSiteEnabled', site: 'not a site', enabled: false })).toEqual({
      ok: false,
      error: { code: 'invalid_site', messageKey: 'error_invalid_site' },
    });
    expect(storage.data.disabledSites).toBeUndefined();
    expect(apply).not.toHaveBeenCalled();
  });

  it('refuses more than the maximum number of switched-off sites', async () => {
    const many = Array.from({ length: MAX_DISABLED_SITES }, (_, i) => `site${i}.com`);
    const { route } = setup({ schemaVersion: 1, disabledSites: many });
    expect(
      await route({ type: 'setSiteEnabled', site: 'one-more.com', enabled: false }),
    ).toMatchObject({
      ok: false,
      error: { code: 'too_many_sites' },
    });
  });

  it('puts the old state back when Chrome refuses the change', async () => {
    const apply = vi.fn((state: StoredState) =>
      state.disabledSites.length > 0 ? Promise.reject(new Error('refused')) : Promise.resolve(),
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { route, storage } = setup({ ...defaultState() }, apply);
    expect(await route({ type: 'setSiteEnabled', site: 'a.com', enabled: false })).toMatchObject({
      ok: false,
      error: { code: 'apply_failed' },
    });
    expect(storage.data.disabledSites).toEqual([]);
    expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({ disabledSites: [] }));
  });

  it('runs changes one at a time, so two at once both take effect', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const apply = vi
      .fn()
      .mockImplementationOnce(() => gate)
      .mockResolvedValue(undefined);
    const { route, storage } = setup({}, apply);
    const first = route({ type: 'setSiteEnabled', site: 'a.com', enabled: false });
    const second = route({ type: 'setSiteEnabled', site: 'b.com', enabled: false });
    release();
    await Promise.all([first, second]);
    expect(storage.data.disabledSites).toEqual(['a.com', 'b.com']);
  });

  it('refuses changes while storage holds a newer schema', async () => {
    const { route } = setup({ schemaVersion: 2 });
    expect(await route({ type: 'setSiteEnabled', site: 'a.com', enabled: false })).toMatchObject({
      ok: false,
      error: { code: 'newer_state' },
    });
  });
});

describe('block rules', () => {
  it('adds a rule, refuses a duplicate and deletes by id', async () => {
    const { route, storage } = setup();
    const added = await route({ type: 'addBlockRule', pattern: 'https://ads.example.com/' });
    expect(added).toMatchObject({ ok: true, rule: { pattern: 'ads.example.com' } });
    expect(await route({ type: 'addBlockRule', pattern: 'ads.example.com' })).toMatchObject({
      ok: false,
      error: { code: 'duplicate', messageKey: 'error_duplicate' },
    });
    const id = (storage.data.blockRules as { id: string }[])[0]?.id ?? '';
    expect(await route({ type: 'deleteRule', kind: 'block', id })).toEqual({ ok: true });
    expect(storage.data.blockRules).toEqual([]);
  });

  it('refuses a faulty pattern with its code and stores nothing', async () => {
    const { route, storage, apply } = setup();
    expect(await route({ type: 'addBlockRule', pattern: '||ads^' })).toMatchObject({
      ok: false,
      error: { code: 'block_bad_characters' },
    });
    expect(storage.data.blockRules).toBeUndefined();
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('hide rules', () => {
  it('stores rules per site and keeps the site index', async () => {
    const { route, storage } = setup();
    await route({
      type: 'addHideRule',
      site: 'www.sozcu.com.tr',
      selector: '.ad',
      source: 'picker',
    });
    await route({ type: 'addHideRule', site: 'sozcu.com.tr', selector: '.ad2', source: 'manual' });
    expect(storage.data.hideSites).toEqual(['sozcu.com.tr']);
    expect(
      (storage.data['hide:sozcu.com.tr'] as { selector: string }[]).map((r) => r.selector),
    ).toEqual(['.ad', '.ad2']);
  });

  it('removes the site from the index when its last rule is deleted', async () => {
    const { route, storage } = setup();
    const added = (await route({
      type: 'addHideRule',
      site: 'a.com',
      selector: '.x',
      source: 'manual',
    })) as unknown as { rule: { id: string } };
    await route({ type: 'deleteRule', kind: 'hide', site: 'a.com', id: added.rule.id });
    expect(storage.data.hideSites).toEqual([]);
    expect(storage.data['hide:a.com']).toEqual([]);
  });

  it('refuses a whole-page selector and a duplicate', async () => {
    const { route } = setup();
    expect(
      await route({ type: 'addHideRule', site: 'a.com', selector: 'body', source: 'manual' }),
    ).toMatchObject({ ok: false, error: { code: 'hide_whole_page' } });
    await route({ type: 'addHideRule', site: 'a.com', selector: '.x', source: 'manual' });
    expect(
      await route({ type: 'addHideRule', site: 'a.com', selector: '.x', source: 'picker' }),
    ).toMatchObject({ ok: false, error: { code: 'duplicate' } });
  });

  it('restores the hide list when Chrome refuses the change', async () => {
    const apply = vi.fn((state: StoredState) =>
      state.hideSites.length > 0 ? Promise.reject(new Error('refused')) : Promise.resolve(),
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { route, storage } = setup({ ...defaultState() }, apply);
    expect(
      await route({ type: 'addHideRule', site: 'a.com', selector: '.x', source: 'manual' }),
    ).toMatchObject({ ok: false, error: { code: 'apply_failed' } });
    expect(storage.data.hideSites).toEqual([]);
    expect(storage.data['hide:a.com']).toEqual([]);
  });
});

describe('importRules', () => {
  it('adds what is valid and new, counts duplicates and reports each refusal', async () => {
    const { route, storage } = setup();
    await route({ type: 'addBlockRule', pattern: 'old.example.com' });
    const reply = await route({
      type: 'importRules',
      entries: {
        blockRules: [
          { pattern: 'old.example.com' },
          { pattern: 'new.example.com' },
          { pattern: 'bad host' },
        ],
        hideRules: [
          { site: 'sozcu.com.tr', selector: '.ad' },
          { site: 'sozcu.com.tr', selector: 'html' },
        ],
      },
    });
    expect(reply).toEqual({
      ok: true,
      added: 2,
      duplicates: 1,
      rejected: [
        { entry: 'bad host', code: 'block_bad_characters' },
        { entry: 'sozcu.com.tr html', code: 'hide_whole_page' },
      ],
    });
    expect((storage.data.blockRules as unknown[]).length).toBe(2);
    expect(storage.data.hideSites).toEqual(['sozcu.com.tr']);
  });
});

describe('startPicker', () => {
  it('injects the picker into the tab, and reports a failure', async () => {
    const injectPicker = vi.fn(() => Promise.resolve());
    const storage = fakeStorage();
    const route = createRouter({ storage, targets, apply: () => Promise.resolve(), injectPicker });
    expect(await route({ type: 'startPicker', tabId: 7 })).toEqual({ ok: true });
    expect(injectPicker).toHaveBeenCalledWith(7);
    injectPicker.mockRejectedValueOnce(new Error('no access'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await route({ type: 'startPicker', tabId: 7 })).toMatchObject({
      ok: false,
      error: { code: 'picker_failed' },
    });
  });
});
