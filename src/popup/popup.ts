/**
 * The popup (system design section 5.4): a status card for the current site, its
 * switch, and actions for the picker and the settings page. It reads through the service
 * worker and changes nothing itself.
 */
import type { Result, SiteState } from '../messages.ts';
import { localise, send } from '../ui/i18n.ts';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`popup: #${id} missing`);
  return el as T;
}

const t = (key: string): string => chrome.i18n.getMessage(key);
const status = byId<HTMLElement>('status');
const statusTitle = byId<HTMLParagraphElement>('status-title');
const switchInput = byId<HTMLInputElement>('switch');
const errorText = byId<HTMLParagraphElement>('error');
const pickButton = byId<HTMLButtonElement>('pick');

/** Shows the state by colour, icon and words together, never by colour alone. */
function showState(enabled: boolean): void {
  switchInput.checked = enabled;
  status.dataset.state = enabled ? 'on' : 'off';
  statusTitle.textContent = t(enabled ? 'popupStatusOn' : 'popupStatusOff');
  // Picking makes sense only where NewsClean is active
  pickButton.disabled = !enabled;
}

function showError(messageKey: string | null): void {
  errorText.hidden = messageKey === null;
  errorText.textContent = messageKey ? t(messageKey) : '';
}

async function main(): Promise<void> {
  localise();
  byId('settings').addEventListener('click', () => void chrome.runtime.openOptionsPage());
  byId('actions').hidden = false;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const reply = await send<Result<SiteState>>({ type: 'getSiteState', url: tab?.url });
  if (!tab?.id || !reply.ok || !reply.supported || !reply.site) {
    byId('unsupported').hidden = false;
    pickButton.disabled = true;
    return;
  }
  const tabId = tab.id;
  const site = reply.site;

  byId('site').textContent = site;
  byId('target-badge').hidden = !reply.isTarget;
  status.hidden = false;
  byId('controls').hidden = false;
  byId('footer').hidden = false;
  showState(reply.enabled);

  pickButton.addEventListener('click', () => {
    showError(null);
    void send<Result<object>>({ type: 'startPicker', tabId }).then((result) => {
      if (result.ok) window.close();
      else showError(result.error.messageKey);
    });
  });

  switchInput.addEventListener('change', () => {
    const enabled = switchInput.checked;
    switchInput.disabled = true;
    showError(null);
    void send<Result<object>>({ type: 'setSiteEnabled', site, enabled })
      .then(async (result) => {
        if (!result.ok) {
          showState(!enabled);
          showError(result.error.messageKey);
          return;
        }
        showState(enabled);
        // PRD scenario 2: the page reloads with the new setting
        await chrome.tabs.reload(tabId);
      })
      .finally(() => {
        switchInput.disabled = false;
        switchInput.focus();
      });
  });
}

void main();
