# ADR-0006: Implement the per-site switch with one allow rule and registration exclusions

**Status:** Proposed; point 1 extended by [ADR-0014](0014-site-switch-initiator-rule.md)
**Date:** 2026-12-05
**Deciders:** Project owner

## Context

R-7: the menu has an on/off switch for the current site, and off means the extension
does nothing on that site. R-8: the choice survives a browser restart. The switch is
also the product's safety valve (PRD risks: a broken video player, hidden real content,
an ad-blocker wall), so it has to be complete and dependable.

Two mechanisms have to be turned off for a site: network rules and injected stylesheets
and scripts. Stylesheets listed in the manifest cannot be turned off per site.

## Decision

1. **Network.** The service worker keeps one dynamic rule with the action
   `allowAllRequests`, matching top-level documents whose domain is in the list of
   switched-off sites, at priority 1,000,000, above every other rule. Chrome then lets
   every request made by such a page through. ADR-0014 adds a second rule for requests
   the page sends while it is being torn down, which this rule does not cover.
2. **Stylesheets and scripts.** All of them are registered at run time with
   `chrome.scripting.registerContentScripts`, not in the manifest. Each registration's
   `excludeMatches` holds two patterns per switched-off site (`*://site/*` and
   `*://*.site/*`). Registrations apply to the top frame only, so the exclusion is exact.
3. **Site identity.** A site is the page's host name without a leading `www.`. The
   switch covers that host and its subdomains (assumption A-3).
4. **Effect.** After a change the popup reloads the tab, as PRD scenario 2 describes.
5. Both the rule and the registrations persist in Chrome across restarts, and are
   re-derived from stored state on every start (ADR-0008).

## Options considered

| Option | Complexity | Completeness of "does nothing" | Extra permissions |
|---|---|---|---|
| A. Allow rule plus registration exclusions | Low | Complete | None |
| B. Manifest stylesheets, plus a script that removes or overrides them on switched-off sites | Medium | Incomplete: CSS is applied first, then undone | None |
| C. Disable the static rulesets while a switched-off site is in the active tab | High | Wrong: rulesets are global, other tabs lose blocking | `tabs` |
| D. Group sites by registrable domain using a public-suffix list | Medium | Same as A, wider grouping | None |

**A, pros:** both mechanisms are switched off declaratively; nothing runs on the site.
**Cons:** two patterns per site in every registration; host-name identity means
`m.site.com` and `www.site.com` are separate switches.

**B, pros:** stylesheets could stay in the manifest. **Cons:** the extension still acts
on the site, and overriding `display: none !important` is fragile.

**C** fails outright with more than one tab.

**D, pros:** matches what users mean by "this site". **Cons:** ships and maintains a
public-suffix list for a small gain on desktop news reading.

## Trade-off analysis

A is the only option that honours "does nothing" literally. Its cost, run-time
registration, is modest, and the same reconciler that keeps the allow rule in step also
keeps the registrations in step. D is a refinement of A that can be added later without
changing stored data in a breaking way.

## Consequences

- Easier: one mechanism serves the switch, its settings-page list (R-10) and the safety qualities.
- Harder: stylesheets depend on the service worker having registered them. The reconciler runs on install, update and start to guarantee this.
- A site embedded as a frame inside another site is not affected by its own switch (assumption A-5).
- Revisit: host-name identity, if users report confusion.

## Action items

1. [x] Reconciler: derive the allow rule and all `excludeMatches` from `disabledSites`.
2. [x] In-browser check: switch a target site off, reload, confirm ads load and no stylesheet is injected; restart Chrome and confirm again. Done 2026-12-05, except the Chrome restart, which the MCP plugin cannot perform; an extension reload (the update path) restored the switch from storage. A few requests sent by the old page while it unloads are still blocked; see system design section 7.
