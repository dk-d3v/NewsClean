# NewsClean system design

- **Status:** Proposed, awaiting the project owner's approval
- **Date:** 2026-12-05
- **Input:** [PRD.md](../PRD.md), approved v1.1
- **Related:** decision records in [adr/](adr/), build order in [implementation-plan.md](implementation-plan.md)

## 1. Summary

NewsClean is a Chrome extension (Manifest V3) that removes ads from Turkish news sites. It
has no server. Everything it needs is inside the installed package or in the browser's
local storage.

The design rests on one idea: **do the heavy work when the extension is built, and let
Chrome do the work when a page loads.** A build step turns the public block lists and the
project's own rules into two kinds of file that Chrome applies natively:

- **Network rules** in Chrome's declarativeNetRequest format. Chrome's network stack reads
  them and stops ad requests before they are sent. No extension code runs per request.
- **Hiding stylesheets**: plain CSS files that set `display: none` on ad boxes. Chrome
  injects them before the page's content is built, so nothing flashes on screen.

During normal browsing the extension runs no JavaScript inside web pages. The two
exceptions are both started by the user: the element picker, and a 30-line script that
applies the user's own hiding rules on the sites where the user created some. This is
what makes the PRD's safety quality ("the worst outcome is that an ad is shown")
believable: CSS that hides things and rules that block third-party requests cannot crash
a page's own code.

Throughout this document, a **target site** is one of the sites in the PRD's target list
(haberler.com, sozcu.com.tr, haberturk.com), a **public list** is EasyList or the AdGuard
Turkish filter, and the **project's own rules** are the rules written in this repository
for the target sites and for Turkish ad networks.

## 2. Requirements

### 2.1 Functional requirements and where each is met

| PRD item | How the design meets it | Decided in |
|---|---|---|
| R-1 Ads stopped before they load, on every site | Static network rulesets applied by Chrome on all sites | [ADR-0001](adr/0001-network-blocking-with-static-dnr-rulesets.md) |
| R-2 Two sources: public lists and own rules | Three rulesets: `easylist`, `adguard-tr`, `newsclean`, all produced by one compiler | [ADR-0002](adr/0002-build-time-list-pipeline.md), [ADR-0005](adr/0005-own-rules-format.md) |
| R-3 Lists refreshed per release without manual rework | `npm run lists:update` downloads, checks and commits a snapshot; the build compiles it | [ADR-0002](adr/0002-build-time-list-pipeline.md) |
| R-4 Ad boxes and empty spaces hidden on target sites | One compiled stylesheet per target site, plus a generic stylesheet on all sites | [ADR-0004](adr/0004-css-only-cosmetic-filtering.md) |
| R-5 No flash | Stylesheets are registered to be injected at `document_start` | [ADR-0004](adr/0004-css-only-cosmetic-filtering.md) |
| R-6 Late-loading ads hidden (P1) | A stylesheet applies to elements whenever they appear, so this comes with R-4. Empty wrappers that only script could detect are out of the first release | [ADR-0004](adr/0004-css-only-cosmetic-filtering.md) |
| R-7 Per-site switch; off means the extension does nothing there | One allow-everything network rule for the site's pages, and the site excluded from every stylesheet and script registration | [ADR-0006](adr/0006-per-site-switch.md) |
| R-8 Choice survives restart | Stored in `chrome.storage.local`; Chrome persists the derived rules and registrations; re-derived on every start | [ADR-0008](adr/0008-state-ownership.md) |
| R-9 Counter on the icon (P1) | Chrome's built-in per-tab count of blocked requests, shown as the badge | [ADR-0009](adr/0009-blocked-counter.md), [ADR-0013](adr/0013-popup-without-blocked-count.md) |
| R-10 Edit the list of switched-off sites (P1) | Settings page, section "Sites where blocking is off" | section 5.4 |
| R-11 Pick an element | Picker script injected into the current tab on request | [ADR-0010](adr/0010-element-picker.md) |
| R-12 Add and delete two kinds of rule | Settings page; rule model in section 6 | [ADR-0007](adr/0007-user-rules.md) |
| R-13 Save to and load from a file (P1) | Versioned JSON file, section 6.3 | [ADR-0007](adr/0007-user-rules.md) |
| R-14 A faulty rule is rejected with a reason | One validator module used by the picker, the settings page and the import | [ADR-0007](adr/0007-user-rules.md) |

### 2.2 Product qualities

| Quality (PRD section 7) | Design response |
|---|---|
| Privacy | No network code in the extension at all: no `fetch`, no remote list updates, no analytics. A CI check fails the build if the shipped code contains `fetch(`, `XMLHttpRequest`, `WebSocket` or `sendBeacon`. Storage is `chrome.storage.local`, never `sync`. |
| Permissions | `declarativeNetRequest`, `storage`, `scripting`, and host access to all sites. Only the host access produces the install warning the PRD already accepted. No `tabs`, `webRequest`, `webNavigation` or `cookies`. |
| Speed | Network rules are matched inside Chrome. Stylesheets are static files. No script runs in pages. Checked per release by comparing page-load traces with the extension on and off. |
| Safety | Compiled network rules are only of the kinds "block" and "allow", never "redirect" or "modify headers", and never apply to the page's own top-level document. Hiding uses only `display: none`. The build rejects any selector that would hide `html` or `body`. The per-site switch is one click away. |
| Language | `chrome.i18n` with `_locales/tr` and `_locales/en`. English is the fallback locale. |

### 2.3 Constraints

- One developer, working with a coding agent. Upkeep cost outweighs feature breadth.
- Rule fixes ship only with a new extension version through the Chrome Web Store
  (PRD section 8), so nothing may be fetched at run time.
- Chrome caps the number of rules an extension may ship (section 8).
- No budget for servers. None are needed.

### 2.4 Out of scope

Everything in the PRD's non-goals, and in addition for the first release: rules that need
script to work (the "scriptlet" and "procedural" rules of the public lists), getting past
ad-blocker walls, and list-provided hiding rules for sites other than the target sites
(see ADR-0004 for why and when to revisit).

## 3. High-level design

```
 BUILD TIME (developer machine, CI)                 RUN TIME (user's Chrome)
 ---------------------------------                  -------------------------------------------
 lists/vendor/easylist.txt     \                    +------------------ Chrome ----------------+
 lists/vendor/adguard-tr.txt    \                   |  network stack  <-- static rulesets      |
 rules/ad-networks.txt           >  rule compiler   |                 <-- dynamic rules        |
 rules/sites/<site>.txt         /        |          |  renderer       <-- registered CSS files |
 rules/targets.json            /         |          +-------------------^----------------------+
                                         v                              | registers / updates
        dist/rulesets/easylist.json                 +-------------------+----------------------+
        dist/rulesets/adguard-tr.json               |  service worker (the only writer)        |
        dist/rulesets/newsclean.json                |  state module + reconciler               |
        dist/css/generic.css                        +----^-----------^-----------^-------------+
        dist/css/site-<site>.css                         | messages  | messages  | messages
        dist/reports/rules-report.json              +----+----+ +----+-----+ +---+-----------+
                                                    |  popup  | | settings | | element picker|
                                                    | (menu)  | |   page   | | (in the tab)  |
                                                    +---------+ +----------+ +---------------+
                                                         all read      chrome.storage.local
```

### 3.1 Components

| Component | Runs where | Responsibility |
|---|---|---|
| Rule compiler (`tools/`) | Node, at build time | Reads list snapshots and own rules; writes rulesets, stylesheets and a report; enforces the rule budget. |
| Static rulesets | Chrome network stack | Block ad requests on all sites. Replaced only by a new extension version. |
| Hiding stylesheets | Chrome renderer | `generic.css` on all sites; `site-<site>.css` on each target site. |
| Service worker | Extension background, started on demand | Owns all changes to stored state. Derives dynamic network rules and stylesheet/script registrations from that state. |
| Popup | Extension menu | Shows the current site, the on/off switch, the blocked count and the "pick an element" button. |
| Settings page | Extension page | Lists and edits switched-off sites and the user's rules; import and export. |
| Element picker | The current tab, only after the user starts it | Lets the user click an element, proposes a selector, asks for confirmation. |
| User-hide script | Only on sites where the user has hiding rules | Reads that site's rules from storage and applies them as CSS. |

### 3.2 Data flows

**A page loads with blocking on.** Chrome matches each request against the static and
dynamic rules and drops the matches. At `document_start` Chrome injects `generic.css`,
and on a target site also `site-<site>.css`. If the user has hiding rules for this site,
the user-hide script runs and adds one more stylesheet. The service worker is not
involved and does not need to be awake.

**The user switches blocking off for a site.** The popup sends `setSiteEnabled` to the
service worker. The service worker updates `disabledSites` in storage and runs the
reconciler, which rewrites the dynamic rules and updates the exclusion list of every
registration. It answers the popup, and the popup reloads the tab.

**The user picks an element.** The popup asks the service worker to inject the picker
into the active tab and closes. The user clicks an element, sees it hidden as a preview,
and confirms. The picker sends `addHideRule`; the service worker validates, stores and
reconciles. The element is already hidden in the open page, so no reload is needed.

**A release refreshes the lists.** The developer runs `npm run lists:update`, reviews the
diff and the compiler's report, runs the per-site checklist, and publishes a new version.

## 4. Build-time design

### 4.1 Inputs

| Path | Content |
|---|---|
| `lists/sources.json` | For each public list: name, download URL, licence, authors, homepage. Also the source of the credits shown to users. |
| `lists/vendor/*.txt` | The downloaded snapshot of each public list, committed to the repository, with `lists/vendor/manifest.json` holding download date and SHA-256 for each file. |
| `rules/targets.json` | The target site list: site name, the domains that belong to it, a home-page URL and an article-page URL used by the release checklist. |
| `rules/sites/<site>.txt` | The project's own rules for one target site. |
| `rules/ad-networks.txt` | The project's own network rules for Turkish ad networks. These apply on all sites. |

The snapshots are committed so that a given commit always builds the same package. That
is what lets anyone check that the store package matches the public source (PRD goal 4).

### 4.2 Compiler steps

1. **Parse** every input file into network rules, hiding rules and exceptions.
2. **Filter out what the first release does not support**, counting each dropped rule by
   reason in the report: rules that need script, redirect and header rules, rules that
   block top-level documents or pop-ups, hiding rules with non-standard selector syntax,
   and regular-expression rules Chrome cannot run.
3. **Convert network rules** to declarativeNetRequest JSON, one ruleset per source, with
   AdGuard's converter (`@adguard/dnr-converter`, the package the converter of ADR-0002
   moved to). Its output is then made to fit the design: only "block" and "allow" rules
   are kept; a rule with no resource types gets `main_frame` excluded, a rule that lists
   `main_frame` has it removed, and a rule that applied only to top-level documents is
   dropped; a priority of 900,000 or more (the converter gives `$important` rules
   1,000,000 and above) is lowered to 899,999, so such a rule still beats the lists'
   exceptions but not the site switch or a user's rule; rules are renumbered from 1.
4. **Compact**: merge rules that differ only in a plain domain pattern into one rule with
   a list of request domains. This is the main defence against the rule cap. Only
   `||host^` is merged: without the closing `^`, `||host` is a prefix match and does not
   mean the same as a request domain.
5. **Enforce the budget** (section 8). The build fails if the budget is exceeded.
6. **Compile hiding rules** into `generic.css` (rules with no site restriction, minus any
   selector that has an exception anywhere) and one `site-<site>.css` per target site
   (list rules scoped to that site's domains, the project's own rules for it, minus that
   site's exceptions). A generic selector held out of `generic.css` because some other
   site excepts it is added to each target site's stylesheet that does not except it, so
   an exception on a foreign site does not cost coverage on the target sites. Rules
   restricted by negation only (`~site##...`) and target-site rules that negate one of
   that site's subdomains are dropped, since a per-site stylesheet cannot express them.
   The project's own rules are read last, so their exceptions can undo a list rule on a
   target site.
7. **Validate every selector** with a CSS parser and write one selector per CSS rule, so
   one bad selector can never disable its neighbours.
8. **Write the report** (`dist/reports/rules-report.json`): counts per source, per kind,
   per drop reason, and the budget headroom. CI prints its summary on every pull request.

### 4.3 The project's own rule files

Own rules use the same filter syntax as the public lists, limited to a small subset
(ADR-0005). Each rule has a comment above it saying what it removes:

```
! Empty bordered 300x250 ad box in the Plus column of the home page
sozcu.com.tr##div.ad.ad-desktop
! Taboola sponsored-content widget; its box is hidden by the lists, this stops its requests
||taboola.com^$domain=sozcu.com.tr,third-party
```

The build lints every own-rule file before anything else and fails, with file and line,
on syntax outside the subset, on a rule in `rules/sites/<site>.txt` not restricted to
that site, and on a rule with no comment. The network rules of all own files go through
the same converter as the lists into the `newsclean` ruleset; the hiding rules go into
the per-site stylesheets. How to write and check a rule is in
[rule-authoring.md](rule-authoring.md); what each site still shows, and why, is in
`docs/site-notes/<site>.md`.

A hiding rule loses when the page sets `display` with `!important` and a selector of
higher specificity, as Bootstrap's utility classes do on sozcu.com.tr. The compiled
rules keep the plain form of ADR-0004; a project rule that names the element more
precisely wins in those cases, and the per-site checklist lists any selected element
that is still displayed.

## 5. Run-time design

### 5.1 Manifest outline

```json
{
  "manifest_version": 3,
  "minimum_chrome_version": "120",
  "default_locale": "en",
  "permissions": ["declarativeNetRequest", "storage", "scripting"],
  "host_permissions": ["<all_urls>"],
  "background": { "service_worker": "service-worker.js", "type": "module" },
  "action": { "default_popup": "popup.html" },
  "options_ui": { "page": "options.html", "open_in_tab": true },
  "declarative_net_request": {
    "rule_resources": [
      { "id": "newsclean",  "enabled": true, "path": "rulesets/newsclean.json" },
      { "id": "adguard-tr", "enabled": true, "path": "rulesets/adguard-tr.json" },
      { "id": "easylist",   "enabled": true, "path": "rulesets/easylist.json" }
    ]
  }
}
```

Stylesheets and scripts are not listed under `content_scripts` in the manifest. They are
registered by the service worker with `chrome.scripting.registerContentScripts`, because
only registered scripts can have their exclusion list changed at run time, and the
per-site switch needs that (ADR-0006).

### 5.2 Registrations

| Registration id | Files | Matches | When present |
|---|---|---|---|
| `generic-css` | `css/generic.css` | all http and https pages | always |
| `site-css:<site>` | `css/site-<site>.css` | the domains of that target site | always, one per target site |
| `user-hide` | `user-hide.js` | only the sites that have user hiding rules | only when at least one such rule exists |

All run at `document_start`, in the top frame only, persist across browser sessions, and
exclude every switched-off site.

### 5.3 Dynamic network rules

The reconciler replaces the whole set of dynamic rules each time state changes:

| Rule | Action | Condition | Priority |
|---|---|---|---|
| Site switch | `allowAllRequests` | top-level documents whose domain is in `disabledSites` | 1,000,000 |
| Site switch, requests the site sends | `allow` | initiator domain in `disabledSites`, any type but top-level documents (ADR-0014) | 1,000,000 |
| User block rules, plain hosts | `block` | request domain in the list of blocked hosts | 900,000 |
| User block rules with a path | `block`, one rule each | URL pattern | 900,000 |

The compiler asserts that no static rule has a priority of 900,000 or more, so the site
switch always wins and a user's block rule always beats a list's exception.

### 5.4 User interface

- **Popup.** A status card for the current site: "Protected" with a filled shield, or
  "Off on this site" with a crossed outline shield, the site name, and a badge when it is
  a target site (state is shown by icon, words and colour together); a card with the
  switch "Blocking on this site"; action rows for "Hide something on this page" and the
  settings page. The blocked count is on the badge only (ADR-0013). On pages that are not
  http or https a grey card says the extension does not run here.
- **Settings page.** A header band, a row of three counts (switched-off sites, blocked
  addresses, hidden parts), then cards: switched-off sites (list, remove, add), my rules
  (two lists by kind, with add and delete, and inline error text from the validator),
  file (save to file, load from file, with a result summary), and the credits for the
  included lists from `lists/sources.json`.
- **Element picker.** Described in ADR-0010.

No UI framework is used; the pages are small enough for plain HTML and TypeScript
(ADR-0011).

## 6. Data model

### 6.1 Stored state (`chrome.storage.local`)

```ts
type Site = string;            // normalised host name: lower case, no leading "www."

interface StoredState {
  schemaVersion: 1;
  disabledSites: Site[];       // at most 500
  blockRules: BlockRule[];     // at most 1,000
  hideSites: Site[];           // index of the sites that have hide rules
  // plus one key per site: "hide:<site>" -> HideRule[]   (at most 2,000 rules in total)
}

interface BlockRule { id: string; pattern: string; createdAt: string }
interface HideRule  { id: string; selector: string; createdAt: string;
                      source: "picker" | "manual" | "import" }
```

Hiding rules are stored one key per site so the user-hide script reads only what it
needs. A **site** is identified by its host name without a leading `www.`; a rule or a
switch for `sozcu.com.tr` also covers its subdomains. This avoids shipping a list of
public domain suffixes (assumption A-3).

### 6.2 Validation rules (R-14)

A **block rule** pattern is a host name, optionally followed by a path prefix, for
example `ads.example.com` or `example.com/banners/`. A pasted full URL is normalised to
this form. It is rejected when the host is not a valid domain name, when it has no dot,
or when it contains wildcard or filter-option characters.

A **hide rule** is a site plus a CSS selector. It is rejected when the browser cannot
parse the selector, when it is longer than 1,000 characters, when it would hide the whole
page (`html`, `body`, `:root`, `*`), or when the site is not a valid host name.

Every rejection has a code that maps to a Turkish and an English message. Duplicates are
reported as "already exists" and not stored twice.

The service worker has no DOM, so it cannot ask the browser whether a selector parses.
The one validator (`src/validate.ts`) therefore takes that check as an argument: the
picker, the settings page and the file import, which have a DOM, pass the browser's own
parser; the service worker checks everything else (site, length, braces, whole-page
selectors, duplicates, caps). `user-hide.js` adds each rule on its own, so a selector
that reached storage unparsed would simply not apply.

### 6.3 Rule file format (R-13)

```json
{
  "format": "newsclean-rules",
  "version": 1,
  "exportedAt": "2026-12-05T10:00:00Z",
  "blockRules": [{ "pattern": "ads.example.com" }],
  "hideRules":  [{ "site": "sozcu.com.tr", "selector": ".promo-box" }]
}
```

Loading a file runs every entry through the same validator, adds the valid ones that are
not already present, and reports how many were added, how many were duplicates, and each
rejected entry with its reason. A file with an unknown `format` or a higher `version` is
rejected as a whole. The list of switched-off sites is not part of the file.

### 6.4 Messages to the service worker

Pages read state directly from storage. Every change goes through the service worker
(ADR-0008). Each message returns `{ ok: true, ... }` or
`{ ok: false, error: { code, messageKey } }`.

| Message | Payload | Result |
|---|---|---|
| `getSiteState` | `{ url }` | `{ site, supported, enabled, isTarget }` |
| `setSiteEnabled` | `{ site, enabled }` | new state |
| `addBlockRule` | `{ pattern }` | the stored rule |
| `addHideRule` | `{ site, selector, source }` | the stored rule |
| `deleteRule` | `{ kind, site?, id }` | none |
| `importRules` | the parsed file | `{ added, duplicates, rejected[] }` |
| `startPicker` | `{ tabId }` | none |

## 7. Reliability and failure handling

| Failure | Behaviour |
|---|---|
| The service worker is asleep or restarting | Blocking and hiding continue: Chrome holds the rules and registrations itself. |
| Derived rules or registrations drift from stored state (crash mid-update, Chrome update) | The reconciler runs on install, on update, on browser start and after every change. It is idempotent: it computes the full desired set and replaces what is there. |
| Two changes arrive at once (popup and settings page) | The service worker runs changes one at a time through a single promise queue. |
| A user rule fails to apply as a network rule | The reconciler reports the failing rule; the change is rolled back in storage and the page shows the error. |
| During a reload of a switched-off site, the old page sends requests while it unloads (beacons, pixels in ad frames) | Chrome does not apply `allowAllRequests` to a document that is being torn down. A second allow rule keyed on the initiator lets through every such request the site itself sends (ADR-0014). A request sent at that moment from an ad frame inside the page has the ad server as initiator and can still be blocked: one YouTube ping on the first reload after switching, none on later reloads. |
| The user-hide script throws | It is wrapped in one `try`/`catch` and does nothing else on the page. The page is unaffected; the user's hidden element shows. |
| A list rule hides real content on some site | The user switches the site off. The fix ships as an exception rule in the next release. |
| A new extension version changes the stored schema | `schemaVersion` drives a migration in the update handler. Unknown future versions are left untouched. |

There is no monitoring, by design: the extension sends nothing anywhere. Problems reach
the project through GitHub issues, using a report form that asks for the site, the page
address and a screenshot.

## 8. Limits and sizing

This system has no load in the server sense. The limits that matter are Chrome's.

| Limit (checked against Chrome's documentation on 2026-12-05) | Value | How the design stays inside it |
|---|---|---|
| Static rules guaranteed to one extension | 30,000 | **Budget: the three rulesets together must not exceed 30,000 rules.** The build fails otherwise. |
| Regular-expression rules among static rules | 1,000 | Budget of 1,000; EasyList regex rules beyond it are dropped and counted. |
| Static rulesets declared / enabled | 100 / 50 | Three are used. |
| Dynamic rules | 30,000 | A few dozen at most: user caps are 500 sites and 1,000 block rules, and plain hosts share one rule. |

Chrome allows an extension to go beyond 30,000 static rules by drawing on a pool shared
with the user's other extensions, but that share is not guaranteed, and a ruleset that
does not fit is silently not enabled. NewsClean therefore treats 30,000 as a hard cap
(ADR-0003).

Measured on 2026-12-05 (Q-2): after conversion and compaction EasyList gives 3,758 rules
and the AdGuard Turkish filter 1,381, so with the project's own rules the three rulesets
hold about 5,150 rules, under a sixth of the budget. Compaction does most of the work:
49,000 of EasyList's network rules are plain `||host^` rules that merge into about 150.
The drop order of ADR-0003 is therefore not implemented; the build fails if the budget is
ever exceeded, and the drop order is built then.

## 9. Testing approach

| Level | What | Tool |
|---|---|---|
| Unit | Validator, site normalisation, selector generation, reconciler (with a fake `chrome` object), compiler steps on small fixture lists | Vitest |
| Build checks | Rule budget, selector validity, own-rule lint, "no network code" check, manifest schema | Scripts run in CI |
| In-browser | Install the built extension, open each target site's home and article page, check for ads, gaps and breakage; run the scenarios of PRD section 5 | Chrome DevTools MCP, following `docs/checklists/` (written during the build phases) |
| Speed | Page-load trace with and without the extension on each target site | Chrome DevTools MCP performance trace |

The in-browser level depends on the Chrome DevTools MCP plugin's extension tools. A trial
on 2026-12-05 showed that it can install an extension and operate its popup and settings
page once the `--categoryExtensions` flag is set. The same trial did not cover network
rules, injected stylesheets or the service worker, so the first build phase confirms
those before anything is built on them (risk K-1 in the implementation plan).

The element picker covers the page with a transparent layer while it runs, so clicks
reach it even over frames. The MCP plugin's click tool will not click an element that
another element covers, so development builds give the picker a test hook
(`window.__newscleanPickerTest.clickAt`, in the extension's isolated world) that runs the
same click handler at a page position. The code sits under a `DEV:` label that the
release build drops (esbuild `dropLabels`); the release package does not contain it.

## 10. Trade-offs made, and what to revisit

| Choice | What it costs | Revisit when |
|---|---|---|
| CSS-only hiding, no script engine in pages | Empty wrappers that only script could detect stay visible; list rules that need script are dropped | The phase 3 leftover lists or later reports show many leftovers that CSS cannot reach |
| List-provided site-specific hiding rules only for target sites | On other Turkish sites, blocked ads can leave gaps | The target list grows, or users ask for wider coverage |
| Hard 30,000-rule cap | Part of EasyList may be left out | Measurement shows a meaningful loss on Turkish sites |
| Rules ship only with releases | A fix waits for store review | A later release may add reviewed, signed rule updates; not planned |
| Site identity by host name | A switch set on `m.example.com` does not cover `www.example.com` | Users report confusion |
| User hiding rules applied by a small script | A user-hidden element can, rarely, flash for an instant | Chrome offers registered CSS from strings, or users report flashes |

## 11. Assumptions and open questions

This is the one place where assumptions and open questions are kept. Decision records
and the implementation plan refer to these ids.

### Assumptions

| Id | Assumption | Effect if wrong |
|---|---|---|
| A-1 | Development language is TypeScript, built with esbuild, tested with Vitest; the developer and the coding agent are comfortable with this. | ADR-0011 changes; the design does not. |
| A-2 | The minimum supported Chrome version is 120. Desktop Chrome updates itself, so this excludes almost nobody. | Raise or lower `minimum_chrome_version`. |
| A-3 | Identifying a site by host name without `www.` is good enough for the three target sites and for the per-site switch. | Add a public-suffix list and group by registrable domain. |
| A-4 | English is the fallback locale; Turkish is used when Chrome's language is Turkish. | Swap `default_locale`. |
| A-5 | "The extension does nothing on that site" (R-7) refers to pages of that site opened as the top-level page, not to that site embedded inside another site. | The switch rule changes its condition. |
| A-6 | The counter (R-9) counts blocked network requests, not hidden boxes. | A hidden-element count needs script in every page, which this design avoids. |
| A-7 | The store upload is done by hand for the first release. | Add an upload step to the release workflow. |
| A-8 | The gap described in PRD section 2 exists. It is taken as given, not measured (PRD v1.1 section 2, ADR-0012). | The product offers little over existing blockers; this would be seen only after release. |

### Open questions

| Id | Question | Who answers | Needed by |
|---|---|---|---|
| Q-1 | Closed on 2026-12-05. It asked whether the stage 0 comparison of PRD v1.0 confirms the gap claimed in PRD section 2. The project owner decided the comparison is not needed (ADR-0012), and PRD v1.1 no longer has that stage. | Project owner | Closed |
| Q-2 | Closed on 2026-12-05. EasyList gives 3,758 rules and the AdGuard Turkish filter 1,381 after conversion and compaction (section 8). | Measured in phase 2 | Closed |
| Q-3 | Closed on 2026-12-05. Yes. The converter now ships as `@adguard/dnr-converter` (version 2.1.1, GPL-3.0-only); its API matches its documentation. Of EasyList's 55,862 network lines it could not convert 2,793, mostly options it does not support; the build counts them in the report. `npm audit` reports a vulnerable `zod` inside its parser; it runs only at build time on the committed list snapshots. | Phase 2 spike | Closed |
| Q-4 | Closed on 2026-12-05. It asked whether the Chrome DevTools MCP plugin works with an extension that has network rules, registered stylesheets and a service worker. Answer: yes, on the phase 1 build. `list_pages` lists the service worker (as `sw-N`, a number that changes after each extension reload) and `evaluate_script` runs code in it, so registrations and enabled rulesets can be read from Chrome. Blocked requests show in `list_network_requests` as `net::ERR_BLOCKED_BY_CLIENT`, and in a development build (`npm run build:dev`, which adds `declarativeNetRequestFeedback`) `getMatchedRules` gives the count per rule. Hidden boxes are checked by computed style; an init script passed to `navigate_page` can record each ad slot's style the moment it is inserted, which is the test for R-5 (no flash). Not checked: whether the injected extension stylesheet itself can be seen from the page; computed styles make that unnecessary. | Phase 1 | Closed |
| Q-5 | Closed on 2026-12-05. The badge count needs no further permission. The popup cannot read it: `getBadgeText` returns a placeholder without the `declarativeNetRequestFeedback` permission, and `getMatchedRules` needs `activeTab` and is time- and rate-limited. The popup therefore shows no number and `activeTab` is dropped ([ADR-0013](adr/0013-popup-without-blocked-count.md)). | Phase 4 | Closed |
| Q-6 | Closed on 2026-12-05. The project owner chose GPL-3.0; the repository carries the licence text in `LICENSE` and `package.json` names it `GPL-3.0-only`. It is compatible with both shipped lists (EasyList allows GPL-3.0 or later, the AdGuard Turkish filter is GPL-3.0) and with the build-time converter (GPL-3.0-only). The credits and licences of the lists are in `lists/README.md` and `lists/sources.json`. | Project owner | Closed |
| Q-7 | Closed on 2026-12-05. EasyList from `https://easylist.to/easylist/easylist.txt`; the AdGuard Turkish filter from AdGuard's Manifest V3 variant, `https://filters.adtidy.org/extension/chromium-mv3/filters/13.txt`. Both are recorded in `lists/sources.json`. | Phase 2 | Closed |
| Q-8 | Closed on 2026-12-05. It asked whether the Chrome Web Store's rules place any condition on ad blockers that this design does not meet. Answer: none that requires a design change. The rules create duties for later phases, listed in section 11.1. | Phase 0 | Closed |

### 11.1 Chrome Web Store policy notes (answer to Q-8)

Read on 2026-12-05 from the store's program policies and the pages linked from them
(listed at the end of this section). No page mentions ad blockers, filter lists or
extensions that change other sites' pages. So nothing forbids what NewsClean does, and
nothing makes special allowance for it either. The points below are the rules that apply,
each with the phase that has to act on it.

| Topic | What the rules say | What NewsClean does about it | Phase |
|---|---|---|---|
| Remote code | All logic must be inside the package. Data from outside is allowed, logic is not. | Already met: no network code, and lists ship as static rulesets (section 2.2). Reading bundled rulesets as data rather than logic is an inference, since no page mentions rulesets. On the dashboard, declare "no remote code". | 6 |
| Code readability | Obfuscation is forbidden. Minification is allowed. | Already met: the package is not minified (ADR-0011). Compiled rulesets are hard to read by hand, so the public repository has to hold the list snapshots and the compiler for a reviewer to rebuild them. That makes the repository public before submission (Q-6). | 6 |
| Single purpose | One narrow, easy-to-understand purpose. Every permission requested is assumed to be used. | Ad blocking is the single purpose. The dashboard has a "single purpose description" field for it. | 6 |
| Permissions | Ask for the narrowest permission that does the job, and justify each one on the dashboard. `<all_urls>` triggers a longer, in-depth review. | `<all_urls>` is needed for blocking and hiding on every site. `activeTab` is not declared: neither the badge count nor the picker needs it (ADR-0013). | 4 |
| User data | Data that is only stored locally still counts. The list of domains a user interacts with counts as browsing activity. Handling any user data requires a privacy policy and matching answers on the Privacy practices tab, and a mismatch between policy, answers and behaviour is itself a violation. | `disabledSites` and the user's rules per site are such data, even though they never leave the browser. The privacy statement (phase 6) is therefore required, not optional. It and the dashboard answers must say what is stored locally and that nothing is sent. Not yet checked: whether the disclosure-requirements page also asks for a notice inside the extension before the user first switches a site off or adds a rule. Read that page before building the popup. | 4, 6 |
| Paywalls | Helping users get past paywalls or login walls is forbidden. | The project's own rules must hide ads only, never a paywall or login prompt. Write this into `docs/rule-authoring.md`. | 3 |
| Listing text | A bare list of sites, brands or keywords is keyword spam, and so is one keyword repeated more than five times. The listing must not suggest a link with another company. Title, description and screenshots must be accurate. | Name the three target sites in a sentence that explains why, not as a list. Say plainly that NewsClean is not affiliated with them. Describe both the blocking and the hiding. The rules say nothing about "ad blocker" in the title. Used once and naturally, it is not keyword spam. | 6 |
| Publishing | 2-step verification on the developer account. A review takes a few days to a few weeks; a new developer, a new extension and broad host access all make it longer. | Put both in the release runbook, and allow time for the first review (K-9). | 6 |

Pages read (all under `developer.chrome.com/docs/webstore/`): `program-policies/policies`,
`program-policies/mv3-requirements`, `program-policies/quality-guidelines-faq`,
`program-policies/listing-requirements`, `program-policies/user-data-faq`,
`program-policies/impersonation-and-intellectual-property`, `program-policies/privacy`,
`program-policies/permissions`, `program-policies/limited-use`, `program-policies/api-use`,
`program-policies/code-readability`, `program-policies/disclosure-requirements`,
`program-policies/data-handling`, `cws-dashboard-privacy`, `review-process`. Store rules
change; re-read them before the first submission.
