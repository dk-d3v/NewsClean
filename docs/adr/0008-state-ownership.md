# ADR-0008: Make the service worker the only writer of state, with an idempotent reconciler

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

Three places can change the user's settings: the popup, the settings page and the
element picker. Each change has to end up in three places inside Chrome: stored data,
dynamic network rules, and registered stylesheets and scripts. If these drift apart the
user sees a switch that says "off" while ads are still blocked, or a deleted rule that
still applies.

A Manifest V3 service worker is started on demand and stopped when idle, so it cannot
hold state in memory.

## Decision

1. `chrome.storage.local` holds the truth. Nothing is kept in memory between events.
2. **Only the service worker writes.** Pages send it messages (system design, section
   6.4) and read storage directly when they only need to display.
3. The service worker runs changes one at a time through a single queue.
4. After every change it runs a **reconciler**: a function that reads the stored state,
   computes the complete set of dynamic rules and registrations that should exist, and
   replaces whatever Chrome currently has. Running it twice gives the same result.
5. The reconciler also runs when the extension is installed, updated, and when the
   browser starts.
6. If applying a change fails, the stored state is put back and the message returns an
   error.
7. Storage is `local`, not `sync`: the PRD rules out syncing between devices.

## Options considered

| Option | Complexity | Risk of drift | Behaviour with two pages open |
|---|---|---|---|
| A. Single writer plus reconciler | Medium | Low: self-healing on every start | Serialised |
| B. Each page writes storage and calls Chrome's APIs itself | Low | High | Races between pages |
| C. Pages write storage; the service worker reacts to storage change events | Medium | Medium | Errors cannot be returned to the page that caused them |

**A, pros:** one place to test; a crash between two steps is repaired on the next run;
errors go back to the page that asked. **Cons:** every change wakes the service worker,
which takes a moment the first time.

**B, pros:** least code. **Cons:** the rule-building logic is duplicated or imported
into three bundles, and nothing repairs a half-applied change.

**C, pros:** pages stay simple. **Cons:** R-14 needs the reason for a refusal shown
where the user typed the rule, and an event-driven flow has no direct way back.

## Trade-off analysis

Replacing the full set on each change is more work for Chrome than applying a small
difference, but the sets are tiny (a few rules, a handful of registrations), and "replace
everything from the truth" is far easier to get right and to test than incremental
updates.

## Consequences

- Easier: testing (the reconciler is a pure function from state to desired rules, plus a thin layer that applies it); recovery after updates.
- Harder: the first interaction after idle waits for the service worker to start.
- Revisit: only if the sets grow large enough for full replacement to be noticeable.

## Action items

1. [ ] State module: read, write, migrate by `schemaVersion`.
2. [ ] Reconciler with unit tests against a fake `chrome` object.
3. [ ] Message router with the change queue and rollback.
