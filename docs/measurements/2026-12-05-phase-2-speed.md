# Phase 2 speed comparison: does `generic.css` slow the target sites?

- **Date:** 2026-12-05
- **Build:** 0.1.0, development build of the phase 2 compiler (5,144 network rules;
  `generic.css` with 13,554 selectors)
- **Decides:** point 6 of [ADR-0004](../adr/0004-css-only-cosmetic-filtering.md)

## Method

The home page of each target site was loaded in one tab of the Chrome instance the Chrome
DevTools MCP plugin drives, under three setups switched from the extension's service
worker:

- **No extension:** all rulesets disabled, no stylesheet registered.
- **Network only:** all rulesets enabled, per-site stylesheets registered, no `generic.css`.
- **Network + generic:** the shipped setup.

Each setup loaded each page four times; the first load was discarded, so the cache was warm
for the three that count. The table gives the median in milliseconds of first contentful
paint (FCP), largest contentful paint (LCP), DOMContentLoaded (DCL) and the load event, and
the number of resource requests. No network or CPU throttling; desktop window 1920 px wide.

## Results (median of 3 loads, ms)

| Site | Setup | FCP | LCP | DCL | Load | Requests |
|---|---|---|---|---|---|---|
| haberler.com | No extension | 340 | 372 | 418 | 831 | 155 |
| | Network only | 264 | 264 | 261 | 328 | 59 |
| | Network + generic | 232 | 248 | 280 | 322 | 59 |
| sozcu.com.tr | No extension | 276 | 276 | 451 | 1083 | 169 |
| | Network only | 164 | 164 | 240 | 361 | 91 |
| | Network + generic | 180 | 180 | 265 | 388 | 91 |
| haberturk.com | No extension | 168 | 632 | 315 | 900 | 170 |
| | Network only | 128 | 128 | 135 | 466 | 126 |
| | Network + generic | 112 | 112 | 168 | 512 | 126 |

One performance trace of haberturk.com with the shipped setup (cold cache) gave LCP 234 ms
and CLS 0.04.

## Reading

- With the extension, every page loads much faster than without it: 44 to 96 fewer
  requests, the load event 1.8 to 2.8 times sooner, LCP lower on all three sites. The PRD's
  "not slower than without the extension" holds with a wide margin.
- `generic.css` adds 19 to 33 ms to DOMContentLoaded on every site. The direction is the
  same on all three, but only on haberturk.com do the runs of the two setups not overlap.
  This is most likely the cost of matching 13,554 extra selectors.
- On LCP and the load event, `generic.css` makes no consistent difference: LCP is 16 ms
  lower on two sites and 16 ms higher on one.

## Limits of this measurement

Warm cache, three counted loads per cell, one fast desktop machine, live pages whose ads
and content change between loads. It shows the size of the effect, not a precise figure.

## Decision

Decided by the project owner on 2026-12-05: `generic.css` stays on all sites, and the
fallback of ADR-0004 (target sites only) is not taken. Its cost is about 25 ms of style
work before DOMContentLoaded, with no consistent effect on what the reader sees first;
the fallback would save that time on other sites but leave blank ad boxes there. The
release speed check (system design section 9) repeats this comparison, so a growing cost
would show.

## Repeat with the phase 3 rules (same day)

The same method, with the extension off and with the shipped setup after the phase 3
rules were added (median of 3 loads, ms):

| Site | Setup | FCP | LCP | DCL | Load | Requests |
|---|---|---|---|---|---|---|
| haberler.com | No extension | 304 | 320 | 358 | 694 | 176 |
| | NewsClean | 244 | 248 | 246 | 303 | 60 |
| sozcu.com.tr | No extension | 304 | 304 | 473 | 890 | 167 |
| | NewsClean | 164 | 164 | 225 | 262 | 80 |
| haberturk.com | No extension | 188 | 568 | 296 | 890 | 170 |
| | NewsClean | 96 | 96 | 146 | 425 | 126 |

Every page loads faster with NewsClean on every measure, which meets phase 3's condition
that page load is not slower than without the extension. On sozcu.com.tr the Taboola
block cut the requests from 91 (phase 2 build) to 80.
