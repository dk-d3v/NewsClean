# ADR-0013: Show the blocked count only on the badge, and drop the activeTab permission

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner
**Changes:** point 2 of [ADR-0009](0009-blocked-counter.md), taking the fallback it names

## Context

ADR-0009 shows the number of blocked requests with Chrome's built-in badge count and,
in point 2, has the popup show the same number, read from the badge with the
`activeTab` permission. Two details were unconfirmed (open question Q-5). The phase 4
check in Chrome on 2026-12-05, with a release build that has no
`declarativeNetRequestFeedback` permission, found:

1. `setExtensionActionOptions({ displayActionCountAsBadgeText: true })` works with the
   permissions the extension already has, and the badge shows the count.
2. `chrome.action.getBadgeText({ tabId })` does not return the number. It returns the
   placeholder `<<declarativeNetRequestActionCount>>`. With the feedback permission (a
   development build only, ADR-0001) it returns the number.
3. `getMatchedRules({ tabId })` refuses unless the extension has the feedback permission
   or `activeTab` granted for the tab. Chrome's reference documents that it keeps
   matches for a limited time and limits how often it may be called, so its count can
   differ from the badge.

ADR-0009 says what to do if reading the badge is not possible: the popup omits the
number and the badge alone meets R-9.

## Decision

1. The popup does not show the number of blocked requests. The badge on the icon is the
   only place it appears, which meets R-9 and PRD scenario 4.
2. The `activeTab` permission is not declared. It was there only to read the count, and
   the element picker of phase 5 can inject into the active tab with the host access
   the extension already has.

## Options considered

| Option | Complexity | Permissions | Number matches the badge |
|---|---|---|---|
| A. Badge only (this decision) | Lowest | As now | Not shown in the popup |
| B. Popup counts `getMatchedRules` with `activeTab` | Medium | `activeTab` | No: time-limited and rate-limited |
| C. Ship `declarativeNetRequestFeedback` to read the badge | Low | A permission Chrome documents as a debugging aid | Yes |

**A, pros:** no code, no extra permission, no number that disagrees with the badge.
**Cons:** the user reads the number on the icon, not in the menu.

**B, pros:** a number in the popup. **Cons:** a second number that can differ from the
badge for the same page, and a permission that overlaps the host access (the Chrome Web
Store asks for the narrowest permissions, system design section 11.1).

**C, cons:** a debugging permission in the store package, which invites review questions.

## Trade-off analysis

The badge is visible whenever the popup is not, so a copy of it in the popup adds
little. Of the ways to get one, B shows a number that may contradict the badge and C
ships a debugging permission. A follows the fallback ADR-0009 already accepted and
leaves the manifest with fewer permissions.

## Consequences

- Easier: the popup needs no counting code; one permission less to justify in the store.
- Harder: nothing significant.
- Checked in a development build (which can read the badge): on a switched-off site the
  allow rule matched 423 requests while the badge showed 3, the few requests the old
  page sent while unloading (system design section 7). Requests let through by the
  switch are not counted.
- Revisit: if users ask for the number in the menu, or if Chrome lets extensions read
  the badge count without extra permissions.

## Action items

1. [x] Service worker turns on the badge count at start.
2. [x] Popup: no count; manifest without `activeTab`.
3. [x] Mark ADR-0009 point 2 as changed by this record; close Q-5 in the system design.
