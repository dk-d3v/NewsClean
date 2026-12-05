import { describe, expect, it, vi } from 'vitest';
import {
  desiredRegistrations,
  matchPatterns,
  syncRegistrations,
  type ScriptingApi,
} from '../src/registrations.ts';
import { targets } from '../src/targets.ts';

function fakeScripting(existingIds: string[]) {
  const api = {
    getRegisteredContentScripts: vi.fn(() => Promise.resolve(existingIds.map((id) => ({ id })))),
    unregisterContentScripts: vi.fn(() => Promise.resolve()),
    registerContentScripts: vi.fn(() => Promise.resolve()),
  };
  return { api, scripting: api as unknown as ScriptingApi };
}

describe('matchPatterns', () => {
  it('covers each domain and its subdomains', () => {
    expect(matchPatterns(['haberler.com'])).toEqual(['*://haberler.com/*', '*://*.haberler.com/*']);
  });
});

describe('desiredRegistrations', () => {
  it('registers generic.css plus one top-frame stylesheet per target site at document_start', () => {
    const registrations = desiredRegistrations(targets);
    expect(registrations).toHaveLength(targets.length + 1);
    expect(registrations[0]).toMatchObject({
      id: 'generic-css',
      css: ['css/generic.css'],
      matches: ['http://*/*', 'https://*/*'],
    });
    for (const registration of registrations) {
      expect(registration.runAt).toBe('document_start');
      expect(registration.allFrames).toBe(false);
      expect(registration.persistAcrossSessions).toBe(true);
      expect(registration.js).toBeUndefined();
    }
    expect(registrations[1]).toMatchObject({
      id: 'site-css:haberler.com',
      css: ['css/site-haberler.com.css'],
    });
  });
});

describe('syncRegistrations', () => {
  it('replaces existing registrations with the desired set', async () => {
    const { api, scripting } = fakeScripting(['site-css:old.example']);
    const desired = desiredRegistrations(targets);
    await syncRegistrations(scripting, desired);
    expect(api.unregisterContentScripts).toHaveBeenCalledWith({ ids: ['site-css:old.example'] });
    expect(api.registerContentScripts).toHaveBeenCalledWith(desired);
  });

  it('does not call unregister when nothing is registered', async () => {
    const { api, scripting } = fakeScripting([]);
    await syncRegistrations(scripting, desiredRegistrations(targets));
    expect(api.unregisterContentScripts).not.toHaveBeenCalled();
    expect(api.registerContentScripts).toHaveBeenCalledOnce();
  });
});
