/**
 * Messages from the popup, the settings page and the picker to the service worker
 * (system design section 6.4). Pages read state directly from storage; every change is
 * a message.
 */
import type { BlockRule, HideRule, Site } from './state.ts';
import type { RuleErrorCode } from './validate.ts';

export interface ImportEntries {
  blockRules: { pattern: string }[];
  hideRules: { site: string; selector: string }[];
}

export type Message =
  | { type: 'getSiteState'; url: string | undefined }
  | { type: 'setSiteEnabled'; site: string; enabled: boolean }
  | { type: 'addBlockRule'; pattern: string }
  | { type: 'addHideRule'; site: string; selector: string; source: HideRule['source'] }
  | { type: 'deleteRule'; kind: 'block' | 'hide'; site?: string; id: string }
  | { type: 'importRules'; entries: ImportEntries }
  | { type: 'startPicker'; tabId: number };

export interface SiteState {
  /** null on pages the extension does not run on. */
  site: Site | null;
  supported: boolean;
  enabled: boolean;
  isTarget: boolean;
}

export interface ImportReport {
  added: number;
  duplicates: number;
  rejected: { entry: string; code: ErrorCode }[];
}

/** Each code maps to a message key in `_locales`, in Turkish and English. */
export type ErrorCode =
  | 'invalid_site'
  | 'too_many_sites'
  | 'newer_state'
  | 'apply_failed'
  | 'duplicate'
  | 'too_many_block_rules'
  | 'too_many_hide_rules'
  | 'not_found'
  | 'picker_failed'
  | RuleErrorCode;

export type Result<T> =
  ({ ok: true } & T) | { ok: false; error: { code: ErrorCode; messageKey: string } };

export function failure(code: ErrorCode): {
  ok: false;
  error: { code: ErrorCode; messageKey: string };
} {
  return { ok: false, error: { code, messageKey: `error_${code}` } };
}

export type { BlockRule, HideRule };
