/**
 * The settings page's rule sections (R-12, R-13, R-14): the user's block and hide rules,
 * and saving them to or loading them from a file. Reads storage directly; every change
 * goes to the service worker (ADR-0008).
 */
import type { ImportEntries, ImportReport, Result } from '../messages.ts';
import { buildRuleFile, parseRuleFile } from '../rule-file.ts';
import { hideKey, migrate, type HideRule, type StoredState } from '../state.ts';
import { send } from '../ui/i18n.ts';
import { rowMain, setCount } from './row.ts';
import { checkHideRule, domParses } from '../validate.ts';

const t = (key: string, ...subs: string[]): string => chrome.i18n.getMessage(key, subs);

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`options: #${id} missing`);
  return el as T;
}

function setError(el: HTMLElement, inputs: HTMLInputElement[], messageKey: string | null): void {
  el.hidden = messageKey === null;
  el.textContent = messageKey ? t(messageKey) : '';
  for (const input of inputs) input.setAttribute('aria-invalid', String(messageKey !== null));
}

function deleteButton(
  label: string,
  onClick: () => Promise<Result<object>>,
  errorEl: HTMLElement,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button--secondary';
  button.textContent = t('deleteRule');
  button.setAttribute('aria-label', t('deleteRuleLabel', label));
  button.addEventListener('click', () => {
    button.disabled = true;
    void onClick().then((result) => {
      if (!result.ok) {
        button.disabled = false;
        setError(errorEl, [], result.error.messageKey);
      }
    });
  });
  return button;
}

async function readAll(): Promise<{ state: StoredState | null; hide: Map<string, HideRule[]> }> {
  const all = await chrome.storage.local.get(null);
  const state = migrate(all);
  const hide = new Map<string, HideRule[]>();
  for (const site of state?.hideSites ?? []) {
    const rules = all[hideKey(site)];
    if (Array.isArray(rules) && rules.length > 0) hide.set(site, rules as HideRule[]);
  }
  return { state, hide };
}

export function initRules(): () => Promise<void> {
  const blockList = byId<HTMLUListElement>('block-list');
  const blockEmpty = byId('block-empty');
  const blockForm = byId<HTMLFormElement>('block-form');
  const blockInput = byId<HTMLInputElement>('block-input');
  const blockError = byId('block-error');
  const hideList = byId<HTMLUListElement>('hide-list');
  const hideEmpty = byId('hide-empty');
  const hideForm = byId<HTMLFormElement>('hide-form');
  const hideSite = byId<HTMLInputElement>('hide-site');
  const hideSelector = byId<HTMLInputElement>('hide-selector');
  const hideError = byId('hide-error');
  const fileReport = byId('file-report');

  async function render(): Promise<void> {
    const { state, hide } = await readAll();
    const blockRules = state?.blockRules ?? [];
    blockList.replaceChildren(
      ...blockRules.map((rule) => {
        const item = document.createElement('li');
        const text = document.createElement('code');
        text.className = 'rule-text';
        text.textContent = rule.pattern;
        item.append(
          rowMain(rule.pattern, text),
          deleteButton(
            rule.pattern,
            () => send({ type: 'deleteRule', kind: 'block', id: rule.id }),
            blockError,
          ),
        );
        return item;
      }),
    );
    setCount('count-blocked', blockRules.length);
    blockList.hidden = blockRules.length === 0;
    blockEmpty.hidden = blockRules.length > 0;

    const hideItems = [...hide].flatMap(([site, rules]) =>
      rules.map((rule) => {
        const item = document.createElement('li');
        const text = document.createElement('span');
        text.className = 'rule-text';
        const siteName = document.createElement('span');
        siteName.className = 'rule-site';
        siteName.textContent = site;
        const selector = document.createElement('code');
        selector.textContent = rule.selector;
        text.append(siteName, selector);
        item.append(
          rowMain(site, text),
          deleteButton(
            `${site} ${rule.selector}`,
            () => send({ type: 'deleteRule', kind: 'hide', site, id: rule.id }),
            hideError,
          ),
        );
        return item;
      }),
    );
    hideList.replaceChildren(...hideItems);
    setCount('count-hidden', hideItems.length);
    hideList.hidden = hideItems.length === 0;
    hideEmpty.hidden = hideItems.length > 0;
  }

  blockForm.addEventListener('submit', (event) => {
    event.preventDefault();
    setError(blockError, [blockInput], null);
    void send<Result<object>>({ type: 'addBlockRule', pattern: blockInput.value }).then(
      (result) => {
        if (result.ok) blockInput.value = '';
        else setError(blockError, [blockInput], result.error.messageKey);
      },
    );
  });

  hideForm.addEventListener('submit', (event) => {
    event.preventDefault();
    setError(hideError, [hideSite, hideSelector], null);
    // The page checks that the browser can parse the selector; the worker the rest
    const checked = checkHideRule(hideSite.value, hideSelector.value, domParses);
    if (!checked.ok) {
      const field = checked.code === 'hide_invalid_site' ? hideSite : hideSelector;
      setError(hideError, [field], `error_${checked.code}`);
      field.focus();
      return;
    }
    void send<Result<object>>({
      type: 'addHideRule',
      site: checked.site,
      selector: checked.selector,
      source: 'manual',
    }).then((result) => {
      if (result.ok) {
        hideSelector.value = '';
        hideSelector.focus();
      } else setError(hideError, [hideSelector], result.error.messageKey);
    });
  });

  byId('file-save').addEventListener('click', () => {
    void readAll().then(({ state, hide }) => {
      const file = buildRuleFile(state?.blockRules ?? [], hide, new Date().toISOString());
      const blob = new Blob([JSON.stringify(file, null, 2) + '\n'], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `newsclean-rules-${file.exportedAt.slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  });

  function showReport(
    added: number,
    duplicates: number,
    rejected: { entry: string; code: string }[],
  ): void {
    const summary = document.createElement('p');
    summary.textContent = t(
      'fileReport',
      String(added),
      String(duplicates),
      String(rejected.length),
    );
    const items = rejected.map(({ entry, code }) => {
      const li = document.createElement('li');
      const what = document.createElement('code');
      what.textContent = entry;
      li.append(what, ` — ${t(`error_${code}`)}`);
      return li;
    });
    const list = document.createElement('ul');
    list.append(...items);
    fileReport.replaceChildren(summary, ...(items.length > 0 ? [list] : []));
  }

  const fileInput = byId<HTMLInputElement>('file-load');
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    void file.text().then(async (text) => {
      const parsed = parseRuleFile(text);
      if (!parsed.ok) {
        const message = document.createElement('p');
        message.className = 'error';
        message.textContent = t(`error_${parsed.code}`);
        fileReport.replaceChildren(message);
        return;
      }
      // Selectors the browser cannot parse are refused here; the worker checks the rest
      const rejected: { entry: string; code: string }[] = [];
      const entries: ImportEntries = { blockRules: parsed.entries.blockRules, hideRules: [] };
      for (const rule of parsed.entries.hideRules) {
        if (domParses(rule.selector)) entries.hideRules.push(rule);
        else
          rejected.push({ entry: `${rule.site} ${rule.selector}`, code: 'hide_invalid_selector' });
      }
      const result = await send<Result<ImportReport>>({ type: 'importRules', entries });
      if (!result.ok) {
        const message = document.createElement('p');
        message.className = 'error';
        message.textContent = t(result.error.messageKey);
        fileReport.replaceChildren(message);
        return;
      }
      showReport(result.added, result.duplicates, [...rejected, ...result.rejected]);
    });
  });

  void render();
  return render;
}
