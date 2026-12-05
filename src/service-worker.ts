import type { Message } from './messages.ts';
import { reconcile } from './reconcile.ts';
import { createRouter } from './router.ts';
import { defaultState, readState } from './state.ts';
import { targets } from './targets.ts';

const apis = {
  scripting: chrome.scripting,
  dnr: chrome.declarativeNetRequest,
  action: chrome.action,
};

const route = createRouter({
  storage: chrome.storage.local,
  targets,
  apply: (state) => reconcile(state, targets, apis),
  // ADR-0010: the picker is injected into the active tab only when the user asks
  injectPicker: async (tabId) => {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['picker.js'] });
  },
});

/** Re-derives everything from storage: on install, update and browser start (ADR-0008). */
async function reconcileFromStorage(): Promise<void> {
  try {
    // A state from a newer version is left untouched; blocking runs with no switches
    const state = (await readState(chrome.storage.local)) ?? defaultState();
    await reconcile(state, targets, apis);
  } catch (error) {
    console.error('NewsClean: could not apply the stored state', error);
  }
}

chrome.runtime.onInstalled.addListener(() => void reconcileFromStorage());
chrome.runtime.onStartup.addListener(() => void reconcileFromStorage());

chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  // Only the extension's own pages may change state
  if (sender.id !== chrome.runtime.id) return false;
  route(message).then(sendResponse, (error: unknown) => {
    console.error('NewsClean: message failed', error);
    sendResponse({ ok: false, error: { code: 'apply_failed', messageKey: 'error_apply_failed' } });
  });
  return true;
});
