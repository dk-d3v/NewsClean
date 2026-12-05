# ADR-0012: Skip the stage 0 comparison against existing ad blockers that PRD v1.0 required

**Status:** Accepted
**Date:** 2026-12-05
**Deciders:** Project owner (decided; this record documents it)

## Context

The first approved version of the PRD (v1.0, sections 2 and 9) made a comparison the
first step of the project, as "stage 0": run existing ad blockers on the three target
sites and record the ads they miss. Its purpose was to test three claims that come from
observation and have not been measured: that local ad networks get through, that
blocked ads leave empty boxes and labels, and that the sites' own promotional boxes are
not caught. PRD v1.0 stated that if there is no real gap, the case for the product is
weak.

The first version of the implementation plan carried this over as phase 0. When the
plan was presented, the project owner decided that the comparison is not needed.

## Decision

The comparison is not carried out. No other ad blocker is installed or measured. The
project goes from two short preparation checks (phase 0) straight to building. The PRD
was revised to v1.1 on the same day: stage 0 and the success measure that depended on
it were removed, so the PRD and the design documents agree.

Four things the comparison would have produced are obtained another way or given up:

| The comparison would have given | Now |
|---|---|
| Evidence for the three claims in PRD section 2 | Not gathered. The claims are taken as given (assumption A-8). |
| A list of leftover ads per site, as the work list for writing rules | Made in phase 3, by looking at the target sites with the phase 2 build installed. |
| A record of which target sites show an ad-blocker wall | Recorded in the same phase 3 lists. |
| The baseline for a success measure of PRD v1.0 ("fewer ads remain than with the chosen general-purpose ad blocker") | Not available. That success measure was removed in PRD v1.1. |

## Options considered

| Option | Effort | What is known before building | Risk carried |
|---|---|---|---|
| A. Full comparison, as in PRD v1.0 | Highest: several blockers, three sites, two pages each | Whether the product has a case | None of this kind |
| B. Skip it (this decision) | None | Nothing new | The product may add little over existing blockers, and this shows only after release |
| C. A reduced check: one existing blocker on one page per site | Low | A rough answer | Small |

**A, pros:** answers the question PRD v1.0 itself called decisive, before any code
exists. **Cons:** time spent before anything is built; needs third-party extensions
downloaded and installed.

**B, pros:** the project starts building at once. **Cons:** the condition PRD v1.0 set for
the product's case is left untested, and one of its four success measures could no
longer be evaluated and had to be removed.

**C, pros:** most of A's answer for a fraction of its effort. **Cons:** still a detour,
and a rough answer may not settle anything.

## Trade-off analysis

This is the project owner's call: it concerns whether the product is worth building,
not how it is built. For the record, the architect's view is that option C would have been a
cheap safeguard, because the comparison is the cheapest point at which to learn that the
product is not needed. The design itself does not depend on the outcome: nothing in ADR-0001 to
ADR-0011 changes.

The phase 3 leftover lists give partial evidence along the way. They show what the two
public lists miss on the target sites when applied by NewsClean, which is close to, but
not the same as, what established blockers miss: those also run script-based rules that
NewsClean drops (ADR-0004).

## Consequences

- Easier: phase 0 shrinks to two checks; no third-party extensions are downloaded.
- Harder: the first rules of phase 1 and the work list of phase 3 are found by direct inspection.
- PRD v1.1 revised sections 2, 8, 9, 10, 11 and 12 to remove stage 0. Its remaining stages keep their numbers (1 to 4), so references to PRD stages elsewhere stay valid.
- The evaluation of the two community lists (Turk-AdFilter, Turkish Ad Hosts), which PRD v1.0 placed in stage 0, moves to phase 3 and happens only if leftovers point to Turkish ad networks.
- Revisit: if phase 3 finds few leftovers after the public lists are applied, that is the signal stage 0 was meant to give, and the project owner should look at it before phase 4.

## Action items

1. [x] Rewrite phase 0 of the implementation plan and move its outputs to phases 1 and 3.
2. [x] Close Q-1 and add assumption A-8 in the system design.
3. [x] Revise PRD.md to v1.1 to match, at the project owner's request.
