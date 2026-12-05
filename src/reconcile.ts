/**
 * The reconciler (ADR-0008): from the stored state, compute every dynamic rule and
 * registration that should exist, and replace what Chrome has. Running it twice gives
 * the same result.
 */
import { desiredRegistrations, syncRegistrations, type ScriptingApi } from './registrations.ts';
import type { StoredState } from './state.ts';
import type { Target } from './targets.ts';

type Rule = chrome.declarativeNetRequest.Rule;

/** The site switch: id and priority of system design section 5.3. */
export const SITE_SWITCH_RULE_ID = 1;
export const SITE_SWITCH_PRIORITY = 1_000_000;

/** Badge colour: the primary colour of the interface, white text reads on it at 11:1. */
export const BADGE_COLOUR = '#1E3A5F';

export interface ReconcileApis {
  scripting: ScriptingApi;
  dnr: Pick<
    typeof chrome.declarativeNetRequest,
    'getDynamicRules' | 'updateDynamicRules' | 'setExtensionActionOptions'
  >;
  action: Pick<typeof chrome.action, 'setBadgeBackgroundColor'>;
}

/** The dynamic network rules for a state (system design section 5.3). */
export function desiredDynamicRules(state: StoredState): Rule[] {
  const rules: Rule[] = [];
  if (state.disabledSites.length > 0) {
    // One rule lets every request of a switched-off site's pages through (ADR-0006)
    rules.push({
      id: SITE_SWITCH_RULE_ID,
      priority: SITE_SWITCH_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: {
        requestDomains: [...state.disabledSites].sort(),
        resourceTypes: ['main_frame'],
      },
    });
  }
  return rules;
}

/** Applies the state to Chrome: dynamic rules, registrations and the badge. */
export async function reconcile(
  state: StoredState,
  targets: readonly Target[],
  apis: ReconcileApis,
): Promise<void> {
  const existing = await apis.dnr.getDynamicRules();
  await apis.dnr.updateDynamicRules({
    removeRuleIds: existing.map((rule) => rule.id),
    addRules: desiredDynamicRules(state),
  });
  await syncRegistrations(apis.scripting, desiredRegistrations(targets, state.disabledSites));
  await apis.dnr.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
  await apis.action.setBadgeBackgroundColor({ color: BADGE_COLOUR });
}
