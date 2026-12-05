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
