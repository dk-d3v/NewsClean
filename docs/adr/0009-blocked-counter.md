# ADR-0009: Show the blocked count with Chrome's built-in per-tab badge

**Status:** Proposed; point 2 changed by [ADR-0013](0013-popup-without-blocked-count.md)
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

R-9 (P1): the extension icon shows how many ads were blocked on the current page. PRD
scenario 4 is the same from the user's side. The extension must not track anything, ask
for more permissions than necessary, or run code per request.

Chrome's declarativeNetRequest API can itself show, as the icon's badge, the number of
requests its rules acted on in each tab (`setExtensionActionOptions` with
`displayActionCountAsBadgeText`).

## Decision

1. Turn on Chrome's built-in count as the badge. The extension writes no counting code.
2. ~~The popup shows the same number, read from the badge of the active tab; the
   `activeTab` permission, which causes no install warning, is declared for this.~~
   Changed by ADR-0013: the badge cannot be read without a debugging permission, so the
   popup shows no number and `activeTab` is not declared.
3. The number means **blocked network requests**, not hidden boxes (assumption A-6). The
   popup's wording says "requests blocked on this page".
4. On a switched-off site the badge gets no special marker in the first release; the
   popup shows the state. Drawing a marker per tab would mean waking the service worker
   on every tab change, which the design otherwise avoids. Whether Chrome counts allowed
   requests in the badge on such a site is checked together with Q-5.

Two details are recalled from Chrome's behaviour and were not confirmed in the
documentation read for this design: that the badge needs no further permission, and
that the popup can read the count with `activeTab`. Both are checked at the start of
phase 4 (open question Q-5). If reading is not possible, the popup omits the number and
the badge alone meets R-9.

## Options considered

| Option | Complexity | Permissions | Run-time cost | Accuracy |
|---|---|---|---|---|
| A. Chrome's built-in badge count | Lowest | None beyond those already needed | None | Requests acted on by rules |
| B. Read matched rules with `getMatchedRules` and count them | Medium | `declarativeNetRequestFeedback`, meant for debugging | Polling | Same, with rule detail |
| C. Count hidden elements with a script in each page | High | None | Script in every page | Counts boxes, closer to what a user calls "ads" |

**A, pros:** no code, no cost, per tab, resets on navigation. **Cons:** counts requests,
so one ad made of ten requests counts as ten.

**B, cons:** uses a permission Chrome documents as a debugging aid for unpacked
extensions.

**C, cons:** contradicts ADR-0004; a script in every page for a P1 nicety.

## Trade-off analysis

A's number is larger than "ads" in the everyday sense, which is why the wording says
"requests". Every widely used blocker shows the same kind of number, so it matches what
users expect.

## Consequences

- Easier: R-9 costs a single API call at start-up.
- Harder: nothing.
- Revisit: if users find the number confusing.

## Action items

1. [x] Phase 4, first task: confirm Q-5 in the browser. Done 2026-12-05, see ADR-0013.
2. [x] Reconciler sets the badge option on start; badge colour chosen for contrast in light and dark themes.
