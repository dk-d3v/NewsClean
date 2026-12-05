# ADR-0004: Hide ad boxes with precompiled stylesheets only, with no script running in pages

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

Blocking a request does not remove the box the ad would have filled, or its
"advertisement" label. R-4 requires hiding these on target sites, R-5 forbids any flash
of an ad before it disappears, and R-6 (P1) covers ads that appear later while scrolling.
The PRD also requires that pages are not slowed down and that a fault in the extension
can never make a page unusable.

Public lists contain three kinds of hiding rule: **generic** selectors that apply on
every site, **site-specific** selectors, and rules that need script to work (text
matching, scriptlets). Established blockers run a script engine in every page to apply
all three.

## Decision

1. Hiding is done only with CSS files produced at build time. Each rule is
   `selector { display: none !important; }`, one selector per rule.
2. Chrome injects the files through registered content scripts at `document_start`, in
   the top frame.
3. **All sites** get `generic.css`: the generic selectors of the public lists, minus any
   selector for which some list has an exception.
4. **Each target site** additionally gets `site-<site>.css`: the list rules scoped to
   that site, the project's own rules for it, and its exceptions applied.
5. Rules that need script are dropped and counted in the rules report.
6. The speed check in phase 2 decides whether `generic.css` stays on all sites. If it
   measurably slows the target sites, it is limited to target sites.

## Options considered

| Option | Complexity | Risk to pages | Coverage | Speed |
|---|---|---|---|---|
| A. Stylesheets only (this decision) | Low | Very low | Target sites fully; other sites generic only | Native |
| B. Stylesheets on target sites only | Lowest | Lowest | Other sites keep their gaps | Native |
| C. Script engine in every page, as general blockers do | High | Real: script in every page | All list rules everywhere | Per-page cost |
| D. Per-site lookup of list rules for all sites | Medium to high | Low | Site-specific rules everywhere | Small per-page cost, flash risk |

**A, pros:** no flash, since CSS is in place before the page is built; covers R-6 for
free, since a stylesheet applies to elements whenever they appear; nothing that can
throw. **Cons:** an empty wrapper that can be recognised only by looking inside it stays
visible unless a CSS `:has()` selector can describe it; script-dependent rules are lost.

**B, pros:** smallest surface. **Cons:** on every other Turkish news site the reader
sees blank boxes, which weakens the "cleaner result" the product is for.

**C, pros:** maximum coverage. **Cons:** it is the largest part of a general ad blocker,
it conflicts with the safety and speed qualities, and the PRD says the product does not
try to replace general blockers.

**D, pros:** better result on sites outside the target list. **Cons:** needs either a
script that loads a rule table before first paint (flash risk) or thousands of
registrations; site-specific quality outside the target list is a stated non-goal.

## Trade-off analysis

A against B is a question of how much to do for sites outside the target list. Generic
selectors are the most widely exercised rules the lists have, and removing every selector
that has an exception anywhere makes the remaining set conservative. The cost is one
larger stylesheet on every page, which is why the decision carries a measured fallback
to B.

A against C is the main trade. C would make NewsClean a smaller copy of existing
blockers with one developer to maintain it. A keeps the project's effort where the PRD
puts it: narrow, hand-checked rules for a few sites.

## Consequences

- Easier: safety and speed qualities hold by construction; R-6 is met without code.
- Harder: some leftovers will need creative CSS (`:has()`), and a few cannot be reached.
- The project's own rules can add exceptions (`#@#`) to undo a list rule that hides real
  content on a target site.
- Revisit: if the phase 3 leftover lists or later reports show many leftovers that only script can remove,
  consider one small, per-target-site script as a new ADR, not a general engine.

## Action items

1. [ ] Compiler: hiding-rule parser, selector validation, exception handling, one-selector-per-rule output.
2. [ ] Build check: reject any own-rule selector that matches `html` or `body`.
3. [x] Phase 2: measure page load on the three target sites with and without `generic.css`. Done 2026-12-05 ([measurement](../measurements/2026-12-05-phase-2-speed.md)): about 25 ms more before DOMContentLoaded, no consistent effect on LCP; the project owner kept `generic.css` on all sites.
