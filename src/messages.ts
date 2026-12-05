/**
 * Messages from the popup and the settings page to the service worker (system design
 * section 6.4). Pages read state directly from storage; every change is a message.
 */
import type { Site } from './state.ts';

export type Message =
  | { type: 'getSiteState'; url: string | undefined }
  | { type: 'setSiteEnabled'; site: string; enabled: boolean };

export interface SiteState {
  /** null on pages the extension does not run on. */
  site: Site | null;
  supported: boolean;
  enabled: boolean;
  isTarget: boolean;
}

/** Each code maps to a message key in `_locales`, in Turkish and English. */
export type ErrorCode = 'invalid_site' | 'too_many_sites' | 'newer_state' | 'apply_failed';

export type Result<T> =
  ({ ok: true } & T) | { ok: false; error: { code: ErrorCode; messageKey: string } };

export function failure(code: ErrorCode): {
  ok: false;
  error: { code: ErrorCode; messageKey: string };
} {
  return { ok: false, error: { code, messageKey: `error_${code}` } };
}
