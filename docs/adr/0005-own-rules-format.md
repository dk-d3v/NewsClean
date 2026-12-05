# ADR-0005: Write the project's own rules in a subset of the standard filter syntax, one file per site

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

The PRD requires the project's own rules to live in the public repository, grouped by
site, each saying which site it is for and what it removes. The secondary user group,
future contributors, should find them easy to read and to write. The rules must end up
in the same output files as the public lists (ADR-0002, ADR-0004).

## Decision

Own rules are written in the filter syntax the public lists use, limited to this subset:

| Kind | Form |
|---|---|
| Hide an element on a site | `site.com##selector` |
| Undo a list's hiding rule on a site | `site.com#@#selector` |
| Block requests | `||domain^` or `||domain/path`, with the options `$domain=`, `$third-party` and resource types |
| Allow requests a list wrongly blocks | `@@||domain^$domain=site.com` |

Files:

- `rules/sites/<site>.txt` for each target site. Every rule must be restricted to that site.
- `rules/ad-networks.txt` for Turkish ad networks, blocked on all sites.
- `rules/targets.json` is the target site list, with each site's domains and check pages.

Every rule is preceded by a comment line saying what it removes. A lint step enforces
the subset, the site restriction and the comment.

## Options considered

| Option | Complexity | Contributor familiarity | Reuse outside the project |
|---|---|---|---|
| A. Subset of the standard filter syntax | Low: same parser as the lists | High among filter-list contributors | Rules can be offered to the upstream lists |
| B. Structured files (YAML or JSON) with fields | Medium: second parser and schema | Low | None |
| C. Hand-written Chrome JSON rules and CSS | Low at first | Low | None |

**A, pros:** one compiler path for everything; a working rule can be proposed upstream
to the AdGuard Turkish filter, which helps users of other blockers and lowers this
project's own upkeep. **Cons:** the description is a comment by convention, not a field.

**B, pros:** description and site are real fields. **Cons:** a private format nobody
knows, and a second code path.

**C, pros:** no translation step. **Cons:** verbose, error-prone rule ids, and it
separates a site's network rules from its hiding rules.

## Trade-off analysis

The lint step recovers most of what B's structure would give (site and description are
checked), while A keeps the option of sending rules upstream. Restricting the syntax to
a subset keeps the rules within what ADR-0003 and ADR-0004 can express, so a contributor
cannot write a rule the build would silently drop.

## Consequences

- Easier: contributions, and review of a rule next to the public lists.
- Harder: nothing significant; the subset must be documented for contributors.
- Revisit: if rules need metadata the comment cannot carry, such as an expiry date.

## Action items

1. [x] Implement the own-rule lint and document the subset in `docs/rule-authoring.md` (phase 3). Done 2026-12-05.
2. [x] Create `rules/targets.json` with the three sites (phase 1).
