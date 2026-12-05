# ADR-0002: Convert vendored list snapshots at build time with an existing converter library

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

The public lists (EasyList, AdGuard Turkish filter) are text files in the filter syntax
that ad blockers share, with AdGuard's list using some AdGuard-only extensions. Chrome
needs JSON rules in the declarativeNetRequest format. R-3 requires that refreshing the
lists for a release needs no manual rework. PRD goal 4 requires that the public source
can be checked against what users install.

Converting filter syntax to Chrome's format correctly is a large problem: rule options,
domain restrictions, exceptions, priorities and regular expressions all have edge cases.

## Decision

1. Keep a **snapshot of each public list in the repository** (`lists/vendor/`), with the
   download date and SHA-256 recorded. `npm run lists:update` refreshes the snapshots;
   the build never downloads anything.
2. Convert network rules with **AdGuard's open-source converter**, the declarative
   converter in the `@adguard/tsurlfilter` package, used as a build-time dependency only.
3. Handle hiding rules (the `##` rules) with a small parser of our own, because only the
   simplest form of them is supported (ADR-0004).
4. Treat the project's own rules as a third input to the same pipeline (ADR-0005).

The library choice is confirmed by a short spike at the start of phase 2 (open question
Q-3): its current API was not checked while writing this record.

## Options considered

| Option | Complexity | Cost | Upkeep | Familiarity |
|---|---|---|---|---|
| A. AdGuard converter library | Low to medium | Free, GPL-3.0 | Follows upstream releases | Unknown to the team, documented |
| B. eyeo's `abp2dnr` converter | Low | Free | Follows upstream | Unknown |
| C. Reuse the build scripts of uBlock Origin Lite | High | Free | Tied to another project's internals | Unknown |
| D. Write our own converter | High | Developer time | All ours | Full control |
| E. Use AdGuard's ready-made rulesets (`@adguard/dnr-rulesets`) | Lowest | Free | None | None needed |

**A, pros:** understands both the common syntax and AdGuard's extensions, which the
Turkish filter uses; maintained by a team that ships a Manifest V3 blocker with it.
**Cons:** a large dependency; GPL-3.0 (see Q-6).

**B, pros:** small and focused. **Cons:** written for Adblock Plus syntax; AdGuard-only
options in the Turkish filter would be dropped or fail.

**C, pros:** best-in-class output. **Cons:** not a library; would mean maintaining a fork.

**D, pros:** no dependency. **Cons:** months of edge cases for one developer; high risk
of silently wrong rules.

**E, pros:** no conversion at all. **Cons:** no control over what is included or how it
is compacted, own rules would still need a converter, and EasyList would arrive only as
part of AdGuard's own base filter, not as the list the PRD names.

## Trade-off analysis

The real choice is between A and D. D gives control but spends the single developer's
time on a problem others have solved, and that time is the project's scarcest resource.
A accepts a dependency in exchange. Because the dependency runs only at build time and
its output is committed-to-package JSON that anyone can read, a bad upstream release
shows up as a diff in the rules report before it reaches users.

Committing snapshots makes the repository larger by a few megabytes per refresh. It buys
reproducible builds and a reviewable diff of what changed in the lists between releases.

## Consequences

- Easier: list refresh is one command plus a review of the report.
- Harder: the project inherits the converter's limits and licence.
- Revisit: if the spike shows the library does not fit, fall back to B for EasyList and a
  reduced, hand-checked subset of the Turkish filter, and record that in a new ADR.

## Action items

1. [x] Phase 2 spike: convert both lists, record rule counts and dropped-rule reasons (answers Q-2, Q-3). Done 2026-12-05; the converter has moved to the package `@adguard/dnr-converter`, the same AdGuard converter under a new name.
2. [x] Write `lists/sources.json` with URL, licence and authors for each list (answers Q-7; feeds the credits).
3. [x] Implement `lists:update` with checksum recording and a size-change warning (a list that shrinks by more than 20% is treated as a failed download).
