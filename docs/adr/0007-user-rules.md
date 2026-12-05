# ADR-0007: Store the user's rules as data and derive Chrome rules and CSS from them

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

R-11 to R-14: the user can hide a part of a site (by picking it or by typing a selector),
block a website address, delete either, save and load rules as a file, and is told why a
faulty rule was refused. The PRD decided that only these two simple rule kinds are
supported, not the full filter language.

The two kinds need different machinery. A block rule must become a Chrome network rule.
A hide rule must become CSS on one site. Chrome can register CSS **files** from the
package to be injected early, but not CSS **text** created at run time.

## Decision

1. **Storage is the source of truth.** Rules are stored as plain records (system design,
   section 6.1) with fixed caps: 1,000 block rules, 2,000 hide rules.
2. **Block rules** are a host name with an optional path prefix. The reconciler turns
   them into dynamic `block` rules at priority 900,000: all plain hosts share one rule,
   and each rule with a path gets its own. They never apply to top-level documents, so a
   user cannot lock themselves out of a site by blocking its address.
3. **Hide rules** are a site plus a CSS selector. A small script, `user-hide.js`, is
   registered only for the sites that have hide rules. At `document_start` it reads that
   site's rules from storage and adds them to a stylesheet, one rule at a time, so a
   rule that fails does not affect the others.
4. **One validator** is used by the picker, the settings page and the file import
   (system design, section 6.2). Each refusal has a code with a Turkish and an English
   message.
5. **The file format** is versioned JSON (system design, section 6.3). Loading merges
   and reports; it never replaces existing rules.

## Options considered

For applying hide rules:

| Option | Complexity | Flash risk | Extra permissions | Script in pages |
|---|---|---|---|---|
| A. Registered script reads storage and adds CSS | Low | Small: storage is read asynchronously | None | Only on sites with user rules |
| B. Service worker injects CSS on each navigation | Medium | Larger: the worker may need to start first | `webNavigation` | None |
| C. Chrome's user-scripts API | Medium | None | Requires the user to enable a developer setting | Yes |

For the rule language:

| Option | Complexity | Fits the PRD decision |
|---|---|---|
| D. Two record types with a strict validator | Low | Yes |
| E. Accept filter-syntax lines and convert at run time | High: ships the converter in the extension | No |

**A, pros:** no new permission; no cost on sites without user rules. **Cons:** the
element can, rarely, be painted for an instant before the rule arrives, so R-5 is
strictly guaranteed for shipped rules and best-effort for the user's own.

**B, cons:** wakes the service worker on every navigation in every tab, and is slower
than A to act.

**C, cons:** a non-technical user cannot be asked to enable developer settings.

**E, cons:** contradicts the PRD's scope decision.

## Trade-off analysis

A puts a little script into pages, which the rest of the design avoids. It is confined
to sites where the user asked for it, is about thirty lines, and is wrapped so that it
can fail only by not hiding. The alternative that avoids script (B) is worse on speed,
permissions and flash. The small flash risk is accepted and listed in the design's
trade-offs.

Giving user block rules a priority above every list rule means a user's rule also wins
over a list's exception, which matches what a user expects from "block this address".

## Consequences

- Easier: import, export and deletion are operations on plain records.
- Harder: nothing significant.
- Revisit: if Chrome allows registering CSS text, replace `user-hide.js` with it.

## Action items

1. [x] Validator module with unit tests for every refusal code.
2. [x] `user-hide.js`, kept free of imports so it stays small.
3. [x] Reconciler: block rules and the `user-hide` registration.
4. [x] In-browser check of scenarios 3 and 5, including a deliberately faulty rule and a faulty file. Done 2026-12-05.
