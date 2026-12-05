# ADR-0014: Add a second allow rule for requests a switched-off site sends

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** Project owner
**Changes:** point 1 of [ADR-0006](0006-per-site-switch.md)

## Context

ADR-0006 switches a site off with one dynamic rule, `allowAllRequests` on the site's
top-level documents, plus exclusions on every stylesheet registration. The phase 4 check
in Chrome showed that this rule does not cover a document that is being torn down. When
a switched-off page reloads, the old page still sends requests as it unloads (ad
beacons such as `pagead2.googlesyndication.com/pagead/gen_204?…fle-fetch-pagehide2`,
and pixels from its ad frames). Chrome reports them with `documentLifecycle:
pending_deletion`, does not apply the allow rule to them, and the lists block them: three
requests on one reload of sozcu.com.tr, which also showed as "3" on the badge. The new
page was not affected. R-7 says that off means the extension does nothing on that site,
which these requests contradict.

## Decision

Keep the `allowAllRequests` rule and add a second dynamic rule at the same priority
(1,000,000): action `allow`, condition `initiatorDomains` set to the switched-off sites,
for every resource type except top-level documents. A request that a switched-off
site's page sends is then let through whatever state the page is in.

## Options considered

| Option | Complexity | What it covers | Side effects |
|---|---|---|---|
| A. Add an initiator-based allow rule (this decision) | Low: one more rule | Every request whose initiator is the switched-off site, including from a page being torn down | Requests a switched-off site sends while embedded in another site are also let through |
| B. Keep ADR-0006 as it is | None | All requests of the live page | A few unload requests blocked; the badge shows a small number on a switched-off site |
| C. Replace both with a `tabIds` condition | Medium: tracking tabs needs the `tabs` permission and code on every navigation | Everything in the tab | A new permission and per-navigation work, against ADR-0006 |

**A, pros:** closes most of the gap with one rule the reconciler already knows how to
manage. **Cons:** a request from an ad frame inside the page has the ad server as its
initiator, not the site, so a pixel sent from such a frame while the page unloads can
still be blocked; and when a switched-off site is shown inside another site's frame,
the requests that frame sends are let through, which goes slightly past assumption A-5.

**B, pros:** nothing to do. **Cons:** R-7 is met only for the live page.

**C, cons:** a permission the design avoids, for a handful of requests.

## Trade-off analysis

The requests in question are sent by the site's own scripts, so the site as initiator is
the natural way to recognise them. The leftover case (a frame's pixel during unload) and
the side effect (a switched-off site embedded elsewhere) are both rare and harmless: the
first is one blocked ad request, the second lets ads through only for a site the user
has chosen to switch off.

## Consequences

- Easier: on a switched-off site the badge shows no count from the site's own requests.
- Harder: the reconciler manages two switch rules instead of one.
- Revisit: if the remaining frame requests matter in practice, or if Chrome starts
  applying `allowAllRequests` to documents being torn down.

## Action items

1. [x] Reconciler: emit the second rule; unit test.
2. [x] In-browser check: reload a switched-off target site and count blocked requests. Done 2026-12-05 on sozcu.com.tr: one blocked request (a YouTube frame ping) on the first reload after switching, none on two further reloads, empty badge; before this rule, 3 to 5.
3. [x] Mark ADR-0006 point 1 as changed; update system design sections 5.3 and 7.
