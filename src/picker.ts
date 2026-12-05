/**
 * The element picker (ADR-0010). Injected into the active tab on request, never
 * registered. The highlight and the confirmation bar live in a closed shadow root so the
 * site's styles cannot reach them. It removes itself when finished or cancelled.
 */
import { generateSelector, type Generated } from './selector.ts';
import { checkHideRule, domParses } from './validate.ts';

declare global {
  interface Window {
    __newscleanPicker?: boolean;
    /** Development builds only: lets an automated check pick by page position. */
    __newscleanPickerTest?: { clickAt: (x: number, y: number) => void };
  }
}

const t = (key: string, ...subs: string[]): string => chrome.i18n.getMessage(key, subs);

/** Elements covering more of the page than this need a second confirmation. */
const LARGE_AREA = 0.8;

const STYLE = `
  :host { all: initial; }
  /* Covers the page while picking, so clicks reach the picker even over frames */
  .catcher {
    position: fixed; inset: 0; z-index: 2147483645; cursor: crosshair; background: transparent;
  }
  .highlight {
    position: fixed; pointer-events: none; z-index: 2147483646;
    border: 2px solid #1e3a5f; background: rgba(30, 58, 95, 0.15); border-radius: 2px;
    transition: all 80ms ease;
  }
  .bar {
    position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
    z-index: 2147483647; max-width: min(640px, calc(100vw - 32px));
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
    padding: 12px 16px; border-radius: 10px;
    background: #0f172a; color: #f8fafc; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    font: 15px/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
  }
  .text { flex: 1 1 260px; margin: 0; }
  .text.error { color: #fca5a5; }
  button {
    min-height: 44px; padding: 8px 14px; border-radius: 6px; cursor: pointer;
    font: inherit; font-weight: 600; border: 1px solid #94a3b8;
    background: transparent; color: #f8fafc;
  }
  button.primary { background: #93c5fd; color: #0f172a; border-color: #93c5fd; }
  button:disabled { opacity: 0.5; cursor: default; }
  button:focus-visible { outline: none; box-shadow: 0 0 0 3px #f8fafc; }
  @media (prefers-reduced-motion: reduce) { .highlight { transition: none; } }
`;

function run(): void {
  if (window.__newscleanPicker) return;
  window.__newscleanPicker = true;

  const site = location.hostname;
  const host = document.createElement('newsclean-picker');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>${STYLE}</style>
    <div class="catcher"></div>
    <div class="highlight" hidden></div>
    <div class="bar" role="dialog" aria-label="NewsClean">
      <p class="text" aria-live="polite"></p>
      <button type="button" data-act="hide" class="primary" hidden></button>
      <button type="button" data-act="wider" hidden></button>
      <button type="button" data-act="narrower" hidden></button>
      <button type="button" data-act="cancel"></button>
    </div>`;
  document.documentElement.append(host);

  const q = <T extends Element>(s: string) => shadow.querySelector(s) as T;
  const catcher = q<HTMLDivElement>('.catcher');
  const highlight = q<HTMLDivElement>('.highlight');
  const text = q<HTMLParagraphElement>('.text');
  const buttons = {
    hide: q<HTMLButtonElement>('[data-act="hide"]'),
    wider: q<HTMLButtonElement>('[data-act="wider"]'),
    narrower: q<HTMLButtonElement>('[data-act="narrower"]'),
    cancel: q<HTMLButtonElement>('[data-act="cancel"]'),
  };
  buttons.hide.textContent = t('pickerHide');
  buttons.wider.textContent = t('pickerWider');
  buttons.narrower.textContent = t('pickerNarrower');
  buttons.cancel.textContent = t('pickerCancel');
  text.textContent = t('pickerStart');

  let selected: Element | null = null;
  let generated: Generated | null = null;
  const narrowerStack: Element[] = [];
  let confirmLarge = false;
  let busy = false;
  /** Elements hidden as a preview, with the inline display value to restore. */
  let preview: { el: HTMLElement; display: string; priority: string }[] = [];

  function showText(message: string, isError = false): void {
    text.textContent = message;
    text.classList.toggle('error', isError);
  }

  function frame(el: Element | null): void {
    if (!el) {
      highlight.hidden = true;
      return;
    }
    const r = el.getBoundingClientRect();
    Object.assign(highlight.style, {
      top: `${r.top}px`,
      left: `${r.left}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    highlight.hidden = false;
  }

  function clearPreview(): void {
    for (const { el, display, priority } of preview) {
      if (display) el.style.setProperty('display', display, priority);
      else el.style.removeProperty('display');
    }
    preview = [];
  }

  function applyPreview(selector: string): void {
    clearPreview();
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      preview.push({
        el,
        display: el.style.getPropertyValue('display'),
        priority: el.style.getPropertyPriority('display'),
      });
      el.style.setProperty('display', 'none', 'important');
    }
  }

  function select(el: Element): void {
    selected = el;
    confirmLarge = false;
    clearPreview();
    frame(null);
    generated = generateSelector(el);
    const parent = el.parentElement;
    buttons.wider.hidden = false;
    buttons.wider.disabled =
      !parent || parent === document.body || parent === document.documentElement;
    buttons.narrower.hidden = false;
    buttons.narrower.disabled = narrowerStack.length === 0;
    buttons.hide.hidden = false;
    if (!generated) {
      buttons.hide.disabled = true;
      showText(t('pickerNoSelector'), true);
      return;
    }
    buttons.hide.disabled = false;
    applyPreview(generated.selector);
    showText(t('pickerCount', String(generated.count), site.replace(/^www\./, '')));
    buttons.hide.focus();
  }

  function finish(): void {
    window.removeEventListener('keydown', onKey, true);
    delete window.__newscleanPickerTest;
    host.remove();
    window.__newscleanPicker = false;
  }

  function cancel(): void {
    clearPreview();
    finish();
  }

  async function save(): Promise<void> {
    if (!selected || !generated || busy) return;
    const r = selected.getBoundingClientRect();
    const pageArea = Math.max(
      1,
      document.documentElement.scrollWidth * document.documentElement.scrollHeight,
    );
    if (!confirmLarge && (r.width * r.height) / pageArea > LARGE_AREA) {
      confirmLarge = true;
      showText(t('pickerConfirmLarge'), true);
      return;
    }
    const checked = checkHideRule(site, generated.selector, domParses);
    if (!checked.ok) {
      showText(t(`error_${checked.code}`), true);
      return;
    }
    busy = true;
    buttons.hide.disabled = true;
    const result = await chrome.runtime.sendMessage<
      unknown,
      { ok: boolean; error?: { messageKey: string } }
    >({ type: 'addHideRule', site: checked.site, selector: checked.selector, source: 'picker' });
    busy = false;
    if (!result.ok) {
      buttons.hide.disabled = false;
      showText(t(result.error?.messageKey ?? 'error_apply_failed'), true);
      return;
    }
    // The preview stays: the element is hidden now and by the stored rule from here on
    preview = [];
    for (const b of Object.values(buttons)) b.hidden = true;
    showText(t('pickerSaved', checked.site));
    setTimeout(finish, 1800);
  }

  /** The page element under a point, looking through the picker's own layer. */
  function pageElementAt(x: number, y: number): Element | null {
    return document.elementsFromPoint(x, y).find((el) => el !== host) ?? null;
  }

  function onMove(event: MouseEvent): void {
    if (selected) return;
    frame(pageElementAt(event.clientX, event.clientY));
  }

  // The layer receives every click, so the page never reacts to them: links do not
  // navigate, and frames (where ads often are) can be picked like any element
  function onClick(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const el = pageElementAt(event.clientX, event.clientY);
    if (!el) return;
    if (el === document.body || el === document.documentElement) {
      showText(t('pickerWholePage'), true);
      return;
    }
    narrowerStack.length = 0;
    select(el);
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  }

  buttons.cancel.addEventListener('click', cancel);
  buttons.hide.addEventListener('click', () => void save());
  buttons.wider.addEventListener('click', () => {
    const parent = selected?.parentElement;
    if (!selected || !parent || parent === document.body) return;
    narrowerStack.push(selected);
    select(parent);
  });
  buttons.narrower.addEventListener('click', () => {
    const child = narrowerStack.pop();
    if (child) select(child);
  });

  catcher.addEventListener('mousemove', onMove);
  catcher.addEventListener('click', onClick);
  // Development builds only (the release build drops this label): the MCP browser tools
  // cannot click through the covering layer by position
  // eslint-disable-next-line no-unused-labels -- esbuild's dropLabels removes it
  DEV: {
    window.__newscleanPickerTest = {
      clickAt: (x, y) =>
        onClick(new MouseEvent('click', { clientX: x, clientY: y, cancelable: true })),
    };
  }
  window.addEventListener('keydown', onKey, true);
  buttons.cancel.focus();
}

try {
  run();
} catch (error) {
  console.error('NewsClean picker failed', error);
  window.__newscleanPicker = false;
}
