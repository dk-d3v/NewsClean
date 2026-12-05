# ADR-0003: Hold the static rules to a hard budget of 30,000 and define what is dropped first

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

Chrome guarantees an extension 30,000 enabled static rules, of which at most 1,000 may
use regular expressions. Beyond 30,000 an extension draws on a pool shared with the
user's other extensions. That share is not guaranteed: if the pool is used up, a ruleset
that does not fit is not enabled, and the user gets less blocking with no visible sign.
(Figures from Chrome's declarativeNetRequest reference, read on 2026-12-05.)

EasyList alone holds tens of thousands of network rules. The PRD lists "the public block
lists are too large to include in full" as a risk and answers it with "give priority to
the rules that matter on Turkish sites".

## Decision

1. The three static rulesets together must not exceed **30,000 rules** and **1,000
   regular-expression rules**. The build fails when they do.
2. Only rules of the kinds **block** and **allow** are emitted. Redirect, header and
   parameter-removal rules are dropped. No rule may apply to top-level documents.
3. Before counting, the compiler **compacts**: rules that differ only in a plain domain
   pattern are merged into one rule carrying a list of request domains.
4. If the budget is still exceeded, rules are dropped in this order until it fits, and
   each dropped group is counted in the rules report:
   1. EasyList regular-expression rules beyond the 1,000 limit.
   2. EasyList rules restricted to specific sites, none of which has a `.tr` domain or
      is a target site.
   3. EasyList rules for specific ad paths (not whole domains), least specific last.
   The project's own rules and the AdGuard Turkish filter are never dropped.

## Options considered

| Option | Complexity | Blocking coverage | Predictability for the user |
|---|---|---|---|
| A. Hard cap at 30,000 with a fixed drop order | Medium | Possibly below full EasyList | Same on every machine |
| B. Ship everything and rely on the shared pool | Low | Full when the pool has room | Varies with the user's other extensions |
| C. Ship several rulesets and enable as many as fit at run time | High | Best possible per machine | Varies, but reported |

**A, pros:** every user gets exactly what was tested. **Cons:** may leave out rules.

**B, pros:** nothing to design. **Cons:** a user who also runs another blocker may
silently get none of EasyList; impossible to reproduce a user's report.

**C, pros:** uses spare room when present. **Cons:** run-time logic, more states to
test, and the difference only matters for sites the project does not target.

## Trade-off analysis

The product promise is about a short list of Turkish news sites, checked by hand before
each release. That check is only meaningful if users run the same rules the developer
tested, which is what A guarantees. The rules most likely to be dropped under A are
rules for foreign sites, the least relevant to this product.

It is possible that compaction alone brings everything under the cap and the drop order
is never used. That is measured in phase 2 (Q-2).

## Consequences

- Easier: one tested configuration; a clear answer to "why was this not blocked".
- Harder: the compiler needs the compaction step and the drop logic, both with tests.
- Revisit: if the report shows that the drop order removes rules that matter on Turkish
  sites, consider option C for the remainder.

## Action items

1. [ ] Implement compaction and the budget check with unit tests on fixture lists.
2. [ ] Print budget headroom in CI on every pull request.
3. [ ] Assert that no emitted rule has a priority of 900,000 or more (reserved for user rules and the site switch, see ADR-0006 and ADR-0007).
