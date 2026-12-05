# ADR-0001: Block ad requests with static declarativeNetRequest rulesets

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

R-1 requires that ads are stopped before they load, on every site. The Chrome Web Store
accepts only Manifest V3 extensions. In Manifest V3 an extension from the store can no
longer inspect and cancel requests in its own code; the way to block requests is to hand
Chrome a set of rules through the declarativeNetRequest API. Rules can be **static**
(files inside the package, changed only by a new version) or **dynamic** (added by the
extension's code at run time). The PRD states that rule fixes reach users only through
new versions, and that nothing leaves or enters the user's computer.

## Decision

Ship all list-derived and project-written network rules as static rulesets inside the
package, one ruleset per source (`newsclean`, `adguard-tr`, `easylist`), all enabled.
Use dynamic rules only for what the user decides: the per-site switch and the user's own
block rules.

## Options considered

| Option | Complexity | Run-time cost | Upkeep | Fits the PRD |
|---|---|---|---|---|
| A. Static rulesets in the package | Low | None in extension code | Rebuild per release | Yes |
| B. Dynamic rules fetched from a server | Medium | Small | Needs a server and a signing scheme | No: needs a network call and a server |
| C. Own matching engine in the service worker, observing requests | High | High | High | No: it cannot cancel requests in Manifest V3 |

**A, pros:** matched natively by Chrome; works while the service worker sleeps; the
package is the whole truth, so the source can be checked against it. **Cons:** capped
rule count (ADR-0003); a fix needs a store release.

**B, pros:** fast fixes. **Cons:** contradicts "no server" and "nothing leaves the
computer"; raises store-review questions about remotely changed behaviour.

**C, pros:** full filter-language support for matching. **Cons:** cannot block, so it
fails R-1 outright.

## Trade-off analysis

Option A gives up fast fixes for simplicity, privacy and verifiability. The PRD already
accepted that trade (section 8, "Updates"). Keeping one ruleset per source costs nothing
and keeps credit and debugging clear: the developer can see which list blocked a request.

## Consequences

- Easier: no per-request code, no background work, nothing to keep alive.
- Harder: the rule cap must be managed at build time; some list rules cannot be expressed.
- Revisit: if a two-week release rhythm proves too slow for broken rules.

## Action items

1. [ ] Declare the three rulesets in the manifest (phase 1 with a hand-written ruleset, phase 2 with compiled ones).
2. [ ] Add `declarativeNetRequestFeedback` to development builds only, to see which rule matched.
