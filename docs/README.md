# NewsClean design documents

NewsClean is a Chrome extension that removes ads from Turkish news sites. These
documents describe how it is to be built. They were written on 2026-12-05 from the
approved product requirements in [PRD.md](../PRD.md) and are proposals until the project
owner approves them.

## Where to start

| If you want to know | Read |
|---|---|
| What the product is and why | [PRD.md](../PRD.md) |
| How the system works, and which requirement is met where | [system-design.md](system-design.md) |
| In what order it is built and what "done" means for each step | [implementation-plan.md](implementation-plan.md) |
| Why a particular choice was made, and what else was considered | The decision records below |
| What is assumed and what is still open | [system-design.md, section 11](system-design.md#11-assumptions-and-open-questions) |

## Decision records

| No | Decision |
|---|---|
| [0001](adr/0001-network-blocking-with-static-dnr-rulesets.md) | Block ad requests with static rulesets shipped in the package |
| [0002](adr/0002-build-time-list-pipeline.md) | Convert committed list snapshots at build time with an existing converter library |
| [0003](adr/0003-static-rule-budget.md) | Hold static rules to a hard budget of 30,000 and define what is dropped first |
| [0004](adr/0004-css-only-cosmetic-filtering.md) | Hide ad boxes with precompiled stylesheets only, no script in pages |
| [0005](adr/0005-own-rules-format.md) | Write the project's own rules in a subset of the standard filter syntax |
| [0006](adr/0006-per-site-switch.md) | Per-site switch through one allow rule and registration exclusions |
| [0007](adr/0007-user-rules.md) | Store the user's rules as data and derive Chrome rules and CSS from them |
| [0008](adr/0008-state-ownership.md) | The service worker is the only writer of state, with an idempotent reconciler |
| [0009](adr/0009-blocked-counter.md) | Show the blocked count with Chrome's built-in badge |
| [0010](adr/0010-element-picker.md) | Inject the element picker on demand and generate a conservative selector |
| [0011](adr/0011-technology-stack.md) | TypeScript, esbuild and Vitest, with no frameworks |
| [0012](adr/0012-skip-the-stage-0-comparison.md) | Skip the stage 0 comparison against existing ad blockers that PRD v1.0 required |
| [0013](adr/0013-popup-without-blocked-count.md) | Show the blocked count only on the badge, and drop the activeTab permission |
| [0014](adr/0014-site-switch-initiator-rule.md) | Add a second allow rule for requests a switched-off site sends |

## The design in five sentences

A build step converts two public block lists and the project's own rules into files
that Chrome applies by itself: network rules that stop ad requests, and stylesheets that
hide ad boxes before the page is drawn. No extension script runs in web pages during
normal browsing. The user's choices (sites switched off, own rules) are stored locally,
and a background service worker derives the matching Chrome rules from them. Nothing is
fetched or sent at run time, so there is no server and a fix reaches users only through
a new version. Three sites are targeted with hand-written rules that are checked before
every release.

## Documents that later phases add

Phase 3 added [rule-authoring.md](rule-authoring.md), `site-notes/<site>.md` and
`checklists/<site>.md`; measurements are kept in `measurements/`. Phase 6 added
[release-runbook.md](release-runbook.md) and the store listing in `store/`.

## A change after the first PRD

PRD v1.0 began with a stage 0: a comparison against existing ad blockers. The project
owner removed it on 2026-12-05; see
[ADR-0012](adr/0012-skip-the-stage-0-comparison.md). The PRD was revised to v1.1 to
match, so the PRD and these documents agree.
