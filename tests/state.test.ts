import { describe, expect, it } from 'vitest';
import {
  defaultState,
  isDisabled,
  migrate,
  normaliseSite,
  readState,
  siteFromUrl,
  writeState,
  type StorageArea,
} from '../src/state.ts';

export function fakeStorage(initial: Record<string, unknown> = {}): StorageArea & {
  data: Record<string, unknown>;
} {
  const data: Record<string, unknown> = structuredClone(initial);
  return {
    data,
    get: (keys) =>
      Promise.resolve(Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]]))),
    set: (items) => {
      Object.assign(data, structuredClone(items));
      return Promise.resolve();
    },
  };
}

describe('normaliseSite', () => {
  it('lower-cases, drops www. and a trailing dot', () => {
    expect(normaliseSite('WWW.Sozcu.com.tr.')).toBe('sozcu.com.tr');
    expect(normaliseSite('m.haberturk.com')).toBe('m.haberturk.com');
  });

  it('refuses what is not a domain name with a dot', () => {
    for (const bad of [
      'localhost',
      '',
      'exa mple.com',
      '-a.com',
      'a..com',
      '192.168.1.1',
      'a_b.com',
    ]) {
      expect(normaliseSite(bad)).toBeNull();
    }
  });
});

describe('siteFromUrl', () => {
  it('reads the site of http and https pages only', () => {
    expect(siteFromUrl('https://www.haberler.com/guncel/x')).toBe('haberler.com');
    expect(siteFromUrl('chrome://extensions')).toBeNull();
    expect(siteFromUrl('file:///C:/a.html')).toBeNull();
    expect(siteFromUrl(undefined)).toBeNull();
  });
});

describe('migrate', () => {
  it('gives the default state for empty storage', () => {
    expect(migrate({})).toEqual(defaultState());
  });

  it('leaves a newer schema version untouched', () => {
    expect(migrate({ schemaVersion: 2, disabledSites: ['a.com'] })).toBeNull();
  });

  it('drops values of the wrong type', () => {
    expect(migrate({ schemaVersion: 1, disabledSites: ['a.com', 4] })?.disabledSites).toEqual([
      'a.com',
    ]);
  });
});

describe('readState and writeState', () => {
  it('round-trip through storage', async () => {
    const storage = fakeStorage();
    const state = { ...defaultState(), disabledSites: ['sozcu.com.tr'] };
    await writeState(storage, state);
    expect(await readState(storage)).toEqual(state);
  });
});

describe('isDisabled', () => {
  it('covers subdomains of a switched-off site', () => {
    const state = { ...defaultState(), disabledSites: ['haberturk.com'] };
    expect(isDisabled(state, 'haberturk.com')).toBe(true);
    expect(isDisabled(state, 'm.haberturk.com')).toBe(true);
    expect(isDisabled(state, 'nothaberturk.com')).toBe(false);
  });
});
