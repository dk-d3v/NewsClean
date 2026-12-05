/**
 * The reconciler (ADR-0008): from the stored state, compute every dynamic rule and
 * registration that should exist, and replace what Chrome has. Running it twice gives
 * the same result.
 */
import { desiredRegistrations, syncRegistrations, type ScriptingApi } from './registrations.ts';
import type { StoredState } from './state.ts';
import type { Target } from './targets.ts';

type Rule = chrome.declarativeNetRequest.Rule;

/** The site switch: ids and priority of system design section 5.3. */
export const SITE_SWITCH_RULE_ID = 1;
export const SITE_SWITCH_INITIATOR_RULE_ID = 2;
export const SITE_SWITCH_PRIORITY = 1_000_000;

/** The user's block rules: one rule for all plain hosts, one per rule with a path (ADR-0007). */
export const USER_HOSTS_RULE_ID = 3;
export const USER_PATH_RULE_FIRST_ID = 100;
export const USER_RULE_PRIORITY = 900_000;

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
    const sites = [...state.disabledSites].sort();
    // Every request of a switched-off site's pages is let through (ADR-0006)
    rules.push({
      id: SITE_SWITCH_RULE_ID,
      priority: SITE_SWITCH_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: sites, resourceTypes: ['main_frame'] },
    });
    // Also requests such a page sends while it is torn down, which the rule above
    // misses (ADR-0014). No resource types: every type except top-level documents.
    rules.push({
      id: SITE_SWITCH_INITIATOR_RULE_ID,
      priority: SITE_SWITCH_PRIORITY,
      action: { type: 'allow' },
      condition: { initiatorDomains: sites },
    });
  }
  // The user's block rules; never on top-level documents, so no site can be locked out
  const hosts = state.blockRules.filter((r) => !r.pattern.includes('/')).map((r) => r.pattern);
  if (hosts.length > 0) {
    rules.push({
      id: USER_HOSTS_RULE_ID,
      priority: USER_RULE_PRIORITY,
      action: { type: 'block' },
      condition: {
        requestDomains: [...new Set(hosts)].sort(),
        excludedResourceTypes: ['main_frame'],
      },
    });
  }
  state.blockRules
    .filter((r) => r.pattern.includes('/'))
    .forEach((r, index) => {
      rules.push({
        id: USER_PATH_RULE_FIRST_ID + index,
        priority: USER_RULE_PRIORITY,
        action: { type: 'block' },
        condition: { urlFilter: `||${r.pattern}`, excludedResourceTypes: ['main_frame'] },
      });
    });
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
  await syncRegistrations(
    apis.scripting,
    desiredRegistrations(targets, state.disabledSites, state.hideSites),
  );
  await apis.dnr.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
  await apis.action.setBadgeBackgroundColor({ color: BADGE_COLOUR });
}
