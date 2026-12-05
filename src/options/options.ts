/**
 * The settings page (system design section 5.4): the sites where blocking is off (R-10),
 * the user's rules and the rule file (R-12, R-13; in rules.ts), and the list credits.
 * It reads storage directly and sends every change to the service worker (ADR-0008).
 */
import sources from '../../lists/sources.json';
import type { Result } from '../messages.ts';
import { migrate, siteFromUrl } from '../state.ts';
import { localise, send } from '../ui/i18n.ts';
import { rowMain, setCount } from './row.ts';
import { initRules } from './rules.ts';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`options: #${id} missing`);
  return el as T;
}

const list = byId<HTMLUListElement>('site-list');
const empty = byId<HTMLParagraphElement>('site-list-empty');
const form = byId<HTMLFormElement>('add-form');
const input = byId<HTMLInputElement>('add-input');
const errorText = byId<HTMLParagraphElement>('add-error');

function showError(messageKey: string | null): void {
  errorText.hidden = messageKey === null;
  errorText.textContent = messageKey ? chrome.i18n.getMessage(messageKey) : '';
  input.setAttribute('aria-invalid', String(messageKey !== null));
}

async function render(): Promise<void> {
  const state = migrate(await chrome.storage.local.get(null));
  const sites = state?.disabledSites ?? [];
  list.replaceChildren(
    ...sites.map((site) => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'site-name';
      name.textContent = site;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button--secondary';
      button.textContent = chrome.i18n.getMessage('disabledRemove');
      button.setAttribute('aria-label', chrome.i18n.getMessage('disabledRemoveLabel', site));
      button.addEventListener('click', () => {
        button.disabled = true;
        void send<Result<object>>({ type: 'setSiteEnabled', site, enabled: true }).then(
          (result) => {
            if (!result.ok) {
              button.disabled = false;
              showError(result.error.messageKey);
            }
            // On success the storage listener redraws the list; move focus to the form
            else input.focus();
          },
        );
      });
      item.append(rowMain(site, name), button);
      return item;
    }),
  );
  setCount('count-disabled', sites.length);
  list.hidden = sites.length === 0;
  empty.hidden = sites.length > 0;
}

function renderCredits(): void {
  byId('credits').replaceChildren(
    ...sources.map((source) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = source.homepage;
      link.textContent = source.name;
      link.target = '_blank';
      link.rel = 'noopener';
      const licence = document.createElement('a');
      licence.href = source.licenceUrl;
      licence.textContent = `${chrome.i18n.getMessage('creditsLicence')}: ${source.licence}`;
      licence.target = '_blank';
      licence.rel = 'noopener';
      item.append(link, ` (${source.authors}), `, licence);
      return item;
    }),
  );
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const raw = input.value.trim();
  // A pasted page address is reduced to its site; anything else is checked by the worker
  const site = /^[a-z]+:\/\//i.test(raw) ? (siteFromUrl(raw) ?? raw) : raw;
  showError(null);
  void send<Result<object>>({ type: 'setSiteEnabled', site, enabled: false }).then((result) => {
    if (result.ok) input.value = '';
    else showError(result.error.messageKey);
  });
});

localise();
renderCredits();
void render();
const renderRules = initRules();

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area !== 'local') return;
  void render();
  void renderRules();
});
