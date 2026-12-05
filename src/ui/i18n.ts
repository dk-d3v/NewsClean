/** Fills every element with a `data-i18n` attribute from `_locales` (system design 2.2). */
export function localise(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = el.dataset.i18n;
    if (key) el.textContent = chrome.i18n.getMessage(key);
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-placeholder]')) {
    const key = el.dataset.i18nPlaceholder;
    if (key) el.setAttribute('placeholder', chrome.i18n.getMessage(key));
  }
  document.documentElement.lang = chrome.i18n.getUILanguage().startsWith('tr') ? 'tr' : 'en';
}

/** Sends a message to the service worker. */
export function send<T>(message: unknown): Promise<T> {
  return chrome.runtime.sendMessage<unknown, T>(message);
}
