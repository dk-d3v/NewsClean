# NewsClean implementation plan

- **Status:** Approved by the project owner on 2026-12-05
- **Date:** 2026-12-05
- **Reads with:** [system-design.md](system-design.md) and the decision records in [adr/](adr/)

This plan turns the design into seven phases in build order. Each phase says what is
built, what it depends on, what "done" means, and which risks and open questions belong
to it. Ids such as Q-2 and A-3 refer to the list of assumptions and open questions in
section 11 of the system design; ids starting with K are risks listed at the end of this
plan.

No time estimates are given: there is one developer and no deadline in the PRD. The
phases are sized so that each ends in something that can be loaded into Chrome and
checked.

## How the phases map to the PRD's release plan

| PRD stage | Phases here |
|---|---|
| (none) | Phase 0: two preparation checks that are not a PRD stage |
| 1 Core (R-1 to R-5) | Phases 1, 2 and 3 |
| 2 Control (R-7 to R-10) | Phase 4 |
| 3 Own rules (R-11 to R-14) | Phase 5 |
| 4 Release | Phase 6 |

The PRD's stage 1 is split in three so that the first thing built is a thin slice that
works from end to end (phase 1), before the list pipeline (phase 2) and the full rule
writing for three sites (phase 3).

---

## Phase 0: Preparation

**Purpose.** Two short checks before any code is written.

The first version of the PRD (v1.0) began with a stage 0: a comparison against existing
ad blockers on the three target sites. On 2026-12-05 the project owner decided that
this comparison is not needed ([ADR-0012](adr/0012-skip-the-stage-0-comparison.md)),
and PRD v1.1 no longer has that stage. No other blocker is
installed or measured. What the comparison would have fed into later phases now comes
from looking at the sites directly: phase 1 picks its first rules from one page viewed
with no blocker, and phase 3 works from what is left on the target sites with the
phase 2 build installed.

**What is done.**

1. Confirm the working method: the Chrome DevTools MCP plugin still has its extension
   tools (the `--categoryExtensions` flag set on 2026-12-05 is lost if the plugin is
   updated).
2. Read the Chrome Web Store's programme policies as they apply to ad blockers and
   write a short note of anything that affects the design (Q-8).

**Depends on.** Nothing.

**Done when.** `install_extension` is in the plugin's tool list, and Q-8 is answered in
section 11 of the system design.

**Risks and open questions.** Q-8, K-2.

**Status.** Done on 2026-12-05: the extension tools answer, and Q-8 is answered in
section 11.1 of the system design.

---

## Phase 1: A working end-to-end slice

**Purpose.** The smallest extension that proves the two mechanisms of the design in a
real browser, on one page of one site, with the project's tooling around it.

**What is built.**

1. The repository: `git init`, the folder layout of ADR-0011, TypeScript, esbuild,
   Vitest, ESLint, Prettier, and a GitHub Actions workflow that runs checks and builds.
2. The manifest of system design section 5.1, with **one** hand-written ruleset of a
   few rules, written after opening one target site's home page with no blocker and
   noting which requests and boxes are ads.
3. **One** hand-written stylesheet for the same page.
4. A minimal service worker that registers that stylesheet at install.
5. `rules/targets.json` with the three sites.
6. An in-browser check with the Chrome DevTools MCP plugin: install the built folder,
   open the page, confirm that the chosen requests are blocked and the chosen boxes are
   hidden without a flash.

**Depends on.** Phase 0.

**Done when.** A fresh clone builds with one command; CI is green; the built extension,
installed through the MCP plugin, visibly removes the chosen ads on that one page; and
Q-4 is answered: the plugin can observe blocked requests, injected stylesheets and the
service worker of the extension, or the gaps are written down with a workaround.

**Risks and open questions.** Q-4, K-1.

**Status.** Done on 2026-12-05: the repository and tooling;
the manifest with the hand-written `newsclean` ruleset (5 rules) and the stylesheet for
the haberler.com home page; the service worker that registers one stylesheet per target
site; `rules/targets.json` (article URLs still empty); the in-browser check (4 ad
scripts blocked, 7 ad slots hidden with no flash, the columnists section left visible);
Q-4 closed in section 11 of the system design, which also settles risk K-1; a fresh
clone of the first commit passes `npm ci` and `npm run check`; CI passed on GitHub
(github.com/dk-d3v/NewsClean, run 47534629796). Phase 1 is done.

---

## Phase 2: The list pipeline

**Purpose.** Replace the hand-written ruleset with compiled public lists (R-1, R-2, R-3).

**What is built.**

1. A spike first: run the converter library on both lists and record the rule counts
   and what it drops (answers Q-2 and Q-3). If it does not fit, apply the fallback in
   ADR-0002 and record the change before going on.
2. `lists/sources.json`, `npm run lists:update`, and the first committed snapshots (Q-7).
3. The compiler steps of system design section 4.2: parse, filter, convert, compact,
   budget, hiding rules into `generic.css`, selector validation, report.
4. Build checks in CI: budget, regex count, priority ceiling, selector validity, and the
   "no network code in the package" check.
5. A speed comparison on the three target sites: no extension, network rules only,
   network rules plus `generic.css` (decides point 6 of ADR-0004).

**Depends on.** Phase 1.

**Done when.** The three rulesets are produced by the build and stay within 30,000
rules and 1,000 regex rules; Chrome loads the extension with no ruleset warnings; the
rules report is printed in CI; running `lists:update` followed by a build needs no hand
editing; and the speed comparison is recorded with the decision it led to.

**Risks and open questions.** Q-2, Q-3, Q-7, K-3, K-4.

**Status.** Done on 2026-12-05: the converter spike (Q-2, Q-3
and Q-7 closed in section 11 of the system design; K-3 did not happen); `lists/sources.json`,
`npm run lists:update` and the first snapshots; the compiler steps; the build checks
(budget, regex count, priority ceiling, top-level documents, selector validity, no
network code); the report, printed by every build and so in CI. Chrome loads the three
rulesets with no warning (checked with `getEnabledRulesets`). On the three home pages the
lists caught one false positive, the haberler.com columnists section, now undone by a
project exception. The speed comparison is recorded in
[measurements/2026-12-05-phase-2-speed.md](measurements/2026-12-05-phase-2-speed.md); the
project owner decided to keep `generic.css` on all sites (ADR-0004 point 6), so K-4's
fallback is not taken.

---

## Phase 3: Rules for the three target sites

**Purpose.** Meet the PRD's stage 1 goal: no visible ads and no empty ad spaces on the
home page and an article page of each target site (R-4, R-5, R-6).

**What is built.**

1. The own-rule subset, its lint, and `docs/rule-authoring.md` (ADR-0005).
2. A leftover list per site, in `docs/site-notes/<site>.md`: with the phase 2 build
   installed, open the home page and an article page of each target site and record
   every visible ad, empty ad space, ad label and own-promotion box that remains, the
   ad requests that still get through, and any ad-blocker wall.
3. `rules/sites/<site>.txt` for the three sites and `rules/ad-networks.txt`, working
   through that list. If many leftovers come from Turkish ad networks, check whether
   the two community lists the PRD mentions (Turk-AdFilter, Turkish Ad Hosts) already
   cover them before writing rules by hand.
4. Per-site stylesheets from the compiler, and their registrations.
5. `docs/checklists/<site>.md`: the pages to open and what must work on each (video,
   comments, photo gallery), used before every release.
6. A GitHub issue form for reporting an ad that got through or a page that broke.

**Depends on.** Phase 2.

**Done when.** On both check pages of each target site there are no visible ads, empty
ad spaces or ad labels, including after scrolling to the bottom; video, comments and
galleries work; no ad flashes during load; and page load is not slower than without the
extension. Any leftover that CSS cannot reach is listed with its reason.

**Risks and open questions.** K-2, K-5, K-6, K-7.

**Status.** Done on 2026-12-05: the own-rule
subset with its lint and `docs/rule-authoring.md`; the leftover survey of both check
pages of each site (`docs/site-notes/`); `rules/sites/<site>.txt` (none of the phase 1
network rules was needed, the lists cover them, so `rules/ad-networks.txt` holds no
rule yet); the per-site stylesheets from the compiler; `docs/checklists/`; the GitHub
issue form. On all six pages no visible ad, empty ad space or ad label remains after
scrolling to the bottom, apart from the leftovers listed with their reasons in the site
notes (a YouTube pre-roll ad inside sozcu.com.tr's embedded stream, which CSS and
network rules cannot reach, K-5; empty "related" headings that haberturk.com leaves with
no extension too). Every element the stylesheets select is hidden (in-page check); no
ad-blocker wall was seen (K-6). Video, comments and the sliders work, and with the
extension every page loads faster than without it
([measurement](measurements/2026-12-05-phase-2-speed.md)). Galleries: haberturk.com's
photo galleries load every picture and their videos play; haberler.com and sozcu.com.tr
have no photo galleries.

---

## Phase 4: Per-site control

**Purpose.** PRD stage 2: the menu, the per-site switch and the counter (R-7 to R-10).

**What is built.**

1. A browser check of Q-5 first, since it shapes the popup.
2. The state module, the reconciler, the message router with its queue and rollback
   (ADR-0008), with unit tests.
3. The site switch: the allow rule and registration exclusions (ADR-0006).
4. The popup, in Turkish and English.
5. The badge count (ADR-0009).
6. The settings page with its first section: sites where blocking is off (R-10).

**Depends on.** Phase 3 for meaningful in-browser checks. The state module and
reconciler depend only on phase 1 and can be started earlier.

**Done when.** PRD scenarios 2 and 4 work from start to finish on a target site; the
switch survives a browser restart; with the switch off, no request is blocked and no
stylesheet is injected on that site; and removing a site on the settings page turns
blocking back on.

**Risks and open questions.** Q-5, A-3, A-5, A-6.

**Status.** Built on 2026-12-05. Done: Q-5 checked in the browser and closed; the popup
shows no count and `activeTab` is dropped (ADR-0013). The state module, reconciler and
message router with its queue and rollback (ADR-0008), with unit tests; the site switch
(ADR-0006); the badge; the popup and the settings page with its first section, in
Turkish and English, on shared design tokens with light and dark themes. Checked in
Chrome: PRD scenario 2 (switching sozcu.com.tr off reloads the page, every ad script
loads again and no stylesheet is applied) and scenario 4 (the badge count equals the
requests the rules acted on); removing a site on the settings page turns blocking back
on; an extension reload restores the switch from storage. Lighthouse accessibility is
100 on both pages; keyboard use and focus were checked; the field border was raised to
3:1. Not verified: a real Chrome restart, which the MCP plugin cannot perform; the
English texts on screen (the browser runs in Turkish). Requests let through by the
switch are not counted in the badge (ADR-0013). Requests the old page sends while it unloads
were still blocked on a switched-off site; a second allow rule (ADR-0014) leaves only a
request from an ad frame on the first reload after switching (system design
section 7).

---

## Phase 5: The user's own rules

**Purpose.** PRD stage 3: pick an element, manage rules, save and load (R-11 to R-14).

**What is built.**

1. The validator with every refusal code and its two messages (ADR-0007).
2. Block rules as dynamic rules; hide rules through `user-hide.js`.
3. The selector generator and the element picker (ADR-0010).
4. The settings page's rule lists and the file save and load.

**Depends on.** Phase 4 (state module, reconciler, popup, settings page shell).

**Done when.** PRD scenarios 3 and 5 work from start to finish on each target site; a
picked element is still hidden after a reload and after a browser restart; a faulty rule
and a faulty file are refused with a clear reason in both languages; and a saved file
loads back into a fresh profile with the same rules.

**Risks and open questions.** K-7, K-8.

**Status.** Built on 2026-12-05. Done: the validator with every refusal code and its
Turkish and English message; block rules as dynamic rules and hide rules through
`user-hide.js`; the selector generator and the element picker; the settings page's rule
lists and the rule file. Checked in Chrome: scenario 3 on each target site (picked
elements are hidden and stay hidden after a reload, with no flash on sozcu.com.tr's
`#liveStream`, and after an extension reload); scenario 5 (rules listed, added, refused
with a reason, deleted; a deleted rule's element shows again); a saved file loaded back
after all rules were deleted gives the same rules; a mixed file reports each refusal; a
file that is not JSON and one from a newer version are refused. Lighthouse
accessibility 100 on the settings page; the picker's bar meets contrast and Escape
cancels it. Not verified: a real Chrome restart and a truly fresh profile (the MCP
plugin cannot restart Chrome; deleting every rule stood in for a fresh profile); the
English texts on screen; the picker's pointer path itself, which the MCP click tool
cannot drive through the covering layer (a development-build hook drives the same
handler, see system design section 9). Known limits: the picker is used with a mouse;
keyboard users add hide rules on the settings page. A selector built from utility
classes, such as haberturk.com's `img.w-full.h-12`, may break when the site changes
(K-8).

---

## Phase 6: Release

**Purpose.** PRD stage 4: the first public version on the Chrome Web Store and GitHub.

**What is built.**

1. The project page (README) in Turkish and English: what it does, why it asks for
   access to all sites, how to check that it collects nothing, credits for the lists.
2. The privacy statement.
3. The store listing in both languages, with "ad blocker" in the title (PRD, product
   name note), screenshots and the permission explanation.
4. The release workflow: tag, build, zip attached to the GitHub release.
5. `docs/release-runbook.md`: refresh lists, read the report, run the three checklists,
   raise the version, tag, upload, and what to do if the store rejects a version. It
   also states the PRD's upkeep promise: a report about a target site is fixed within
   7 days, and while fixes are waiting a release goes out at least every two weeks.
6. Submission for store review.

**Depends on.** Phases 1 to 5. The licence decision (Q-6) was taken on 2026-12-05: GPL-3.0.

**Done when.** The first public version is available on the Chrome Web Store and on
GitHub, and the runbook has been followed once from start to finish.

**Risks and open questions.** Q-6, K-9. P1 items that are not finished by this point
(R-6, R-9, R-10, R-13) may be moved to the next version by the project owner.

**Status.** Prepared on 2026-12-05; the store submission waits for the project owner.
Done: the extension icon (16 to 128 px, from one SVG); the README in English and
Turkish; the privacy statement (`PRIVACY.md`); the store listing in both languages with
the Privacy practices answers, three Turkish screenshots and promo tiles
(`docs/store/`); the extension's name now carries "ad blocker" (`extName`); the release
workflow (tag, checks, zip and rules report on a GitHub release); `docs/release-runbook.md`.
At the project owner's request the popup and settings page were redesigned around
status cards (light and dark themes, Lighthouse accessibility 100 on both). The release
package was loaded in Chrome: three permissions, icons, no errors. Open, for the project
owner: the developer account with 2-step verification, the first version number
(1.0.0 suggested), the tag, the upload and the submission; English screenshots, which
need a Chrome running in English.

---

## Risks

| Id | Risk | Phase | Response |
|---|---|---|---|
| K-1 | The Chrome DevTools MCP plugin cannot observe network rules, injected stylesheets or the service worker of an extension. Its 2026-12-05 trial covered only installing, the popup and the settings page. | 1 | Find out in phase 1, on the smallest possible extension. Fallback: check blocked requests through the page's own network log and hidden boxes through the page's computed styles, both of which the plugin reads from ordinary pages. |
| K-2 | The gap claimed in PRD section 2 is not real: existing blockers already clean the target sites as well as NewsClean will. The comparison that would have shown this was dropped (ADR-0012), so it would come to light only after the work is done. | 0, 3 | Accepted by the project owner. The leftover lists of phase 3 show how much the public lists miss on their own, which is partial evidence. |
| K-3 | The converter library does not behave as documented, or its output does not fit the budget. | 2 | Spike first. Fallbacks are written in ADR-0002 and ADR-0003. |
| K-4 | `generic.css` slows pages or hides real content somewhere. | 2 | Measured in phase 2; fallback to target sites only (ADR-0004). |
| K-5 | Some leftovers on target sites cannot be removed with CSS. | 3 | List them. If they are many, propose a small per-site script in a new ADR. |
| K-6 | A target site shows an ad-blocker wall. | 3 | Out of scope by the PRD. Recorded in the phase 3 leftover lists; the user can switch the site off. If a target site is unreadable with blocking on, the project owner decides whether it stays on the list. |
| K-7 | A target site is redesigned during development and the rules break. | 3, 5 | Expected upkeep. The per-site checklist finds it; rules are narrow and commented. |
| K-8 | The picker produces selectors that break after small page changes or hide too much. | 5 | Conservative generation with a match count shown; tune on the three sites; rules are easy to delete. |
| K-9 | The store rejects or delays the first version. | 6 | Policies read in phase 0. Accurate listing and privacy statement. No remote code. Time allowed for review. |
| K-10 | The MCP plugin is updated and loses the `--categoryExtensions` flag. | all | First step of every in-browser check is to confirm `install_extension` is in the tool list. |

## What is deliberately not planned

- Automated end-to-end tests in CI against the live sites. The sites change daily and
  would make CI unreliable. The per-site checklists, run with the MCP plugin before each
  release, take this role.
- Automatic upload to the store (assumption A-7).
- Anything in section 2.4 of the system design.
