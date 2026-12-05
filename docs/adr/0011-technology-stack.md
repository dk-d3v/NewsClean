# ADR-0011: TypeScript, esbuild and Vitest, with no extension framework and no UI framework

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

The project folder is empty apart from the PRD, so the stack is open (assumption A-1).
The forces: one developer working with a coding agent; a small interface (one popup, one
settings page, one picker); a build step that must run the rule compiler anyway; and the
goal that the public source can be checked against the installed package, which favours
output that a person can read.

## Decision

- **Language:** TypeScript in strict mode for the extension and the build tools.
- **Bundler:** esbuild, called from a short build script. One output file per entry
  point (service worker, popup, settings page, picker, user-hide). Output is **not
  minified**.
- **Interface:** plain HTML, CSS and TypeScript. No UI framework.
- **Tests:** Vitest, with a DOM emulation for the selector generator and validator.
- **Quality checks:** ESLint, Prettier, `tsc --noEmit`.
- **Runtime dependencies in the shipped extension:** none. The converter library
  (ADR-0002) and everything else are build-time only.
- **Automation:** GitHub Actions runs checks, tests and the build on every pull request,
  and attaches the packaged zip to each GitHub release. Upload to the store is manual
  for the first release (assumption A-7).
- **Versioning:** `MAJOR.MINOR.PATCH`. A release that changes only rules or list
  snapshots raises PATCH.

## Options considered

| Option | Complexity | Readable output | Upkeep | Fit for a small interface |
|---|---|---|---|---|
| A. TypeScript + esbuild, no frameworks | Low | Yes | Few dependencies | Good |
| B. An extension framework (WXT, Plasmo or CRXJS with Vite) | Low to start | Less: generated glue code | Framework upgrades | Good, more than needed |
| C. Plain JavaScript with no build step for the extension | Lowest | Best | Minimal | Good, but no type checking |
| D. A UI framework (React, Svelte) for popup and settings | Medium | Less | Dependency upgrades | More than needed |

**A, pros:** type checking for the message contract and stored state, where mistakes are
easy; a build that is a few dozen lines; nothing shipped that the project did not write.
**Cons:** manifest handling and reload-on-change are set up by hand.

**B, pros:** hot reload and manifest generation for free. **Cons:** adds a layer between
the source and the package, which works against verifiability, for conveniences this
size of project hardly needs.

**C, pros:** the package is the source. **Cons:** a build step exists anyway for the
rules, and the typed message and state contracts are worth having.

**D, cons:** three small screens do not repay a framework; it would be the only runtime
dependency in the package.

## Trade-off analysis

A against C is close. TypeScript wins because the same types describe stored state,
messages and compiler output in one place, and a coding agent makes fewer contract
mistakes with a compiler checking it. Not minifying costs a few kilobytes and keeps the
package readable, which also helps store review.

## Consequences

- Easier: review, store review, long-term upkeep with few upgrades.
- Harder: slightly more hand-written set-up at the start.
- Revisit: if the settings page grows well beyond what is planned.

## Action items

1. [ ] Scaffold the repository in phase 1: `src/`, `tools/`, `rules/`, `lists/`, `docs/`, `dist/` (ignored).
2. [ ] Pin Node to the current long-term-support version in `.nvmrc` and in CI.
3. [ ] Add the CI check that the shipped code contains no network calls.
