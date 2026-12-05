import { desiredRegistrations, syncRegistrations } from './registrations.ts';
import { targets } from './targets.ts';

async function reconcile(): Promise<void> {
  try {
    await syncRegistrations(chrome.scripting, desiredRegistrations(targets));
  } catch (error) {
    console.error('NewsClean: could not register stylesheets', error);
  }
}

chrome.runtime.onInstalled.addListener(() => void reconcile());
chrome.runtime.onStartup.addListener(() => void reconcile());
