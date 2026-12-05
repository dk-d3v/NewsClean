# ADR-0010: Inject the element picker on demand and generate a conservative selector

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

R-11: the user clicks something on the page and it stays hidden on that site. The user
is not technical (PRD section 4), so the picker has to turn a click into a CSS selector
without showing CSS, and it must not hide more than the user meant (PRD risk: real
content mistaken for an ad).

## Decision

1. **On demand.** The picker script is not registered anywhere. When the user presses
   "Hide something on this page", the service worker injects it into the active tab
   with `chrome.scripting.executeScript`. It removes itself when finished or cancelled.
2. **Isolated interface.** The highlight frame and the small confirmation bar live in a
   closed shadow root, so the site's styles cannot distort them and the picker's styles
   cannot leak into the site.
3. **Flow.** Moving the pointer highlights the element under it. A click selects it and
   hides it as a preview. The bar offers "Hide", "Wider" (select the parent), "Narrower"
   (back to the child) and "Cancel". Escape cancels. Page clicks are intercepted while
   the picker is active, so selecting a link does not navigate.
4. **Selector generation**, in this order, stopping at the first that is acceptable:
   1. the element's `id`, if it does not look machine-generated (long digit runs, hashes);
   2. the tag with its stable class names;
   3. either of the above, prefixed by the nearest ancestor that has a usable `id` or class;
   4. a short structural path with `:nth-of-type`, at most four levels.
   A selector is acceptable when, on the current page, it matches the chosen element and
   at most four other elements. The bar says how many elements will be hidden.
5. **Guard rails.** The picker refuses `html`, `body` and any element covering more than
   80% of the page's area unless the user confirms a second time.
6. **Saving** goes through the `addHideRule` message and the common validator (ADR-0007).

## Options considered

| Option | Complexity | Cost on pages not being picked | Robustness of rules after a site redesign |
|---|---|---|---|
| A. Injected on demand, conservative selector | Medium | None | Good for id and class selectors, weak for structural ones |
| B. Picker always present as a registered script, waiting for a message | Medium | A script in every page | Same |
| C. Show the selector and let the user edit it, as advanced blockers do | Medium | None | Depends on the user |
| D. Use an open-source selector library | Low | None | Varies; some favour long structural paths |

**A, pros:** nothing in pages until asked; no new permission. **Cons:** selector
heuristics need tuning against the real target sites.

**B, cons:** contradicts "no script in pages during normal browsing".

**C, pros:** power for the secondary user. **Cons:** wrong for the primary user. The
settings page already lets the curious user type a selector by hand (R-12).

**D, pros:** less code. **Cons:** a dependency in the one script that runs inside pages,
with heuristics we do not control. It can be reconsidered if our own prove weak.

## Trade-off analysis

Preferring ids and classes over structure makes rules survive small layout changes, at
the cost of sometimes matching sibling ad slots as well. For ad slots that is usually
what the user wants, and the count shown in the bar makes it visible. The limit of four
other matches keeps a careless click from hiding a whole list of articles.

## Consequences

- Easier: the picker is self-contained and testable against saved copies of pages.
- Harder: pages with frames; the picker works in the top frame only in the first release.
- Revisit: selector heuristics, after seeing what the three target sites' markup looks like in phase 3.

## Action items

1. [x] Selector generator as a pure function with unit tests on HTML fixtures.
2. [x] Picker interface. The strings come from `chrome.i18n` inside the picker, which content scripts can use, rather than being passed in at injection. Page clicks are intercepted with a transparent layer over the page, which also lets the user pick an ad inside a frame. An id counts as machine-generated from a run of six digits, so ad-slot ids that carry a size, such as `ana_masthead_1056x250`, stay usable.
3. [x] In-browser check of scenario 3 on each target site. Done 2026-12-05 through the development-build test hook (system design section 9).
