# Writing NewsClean rules

This guide is for anyone adding or fixing a rule for one of the target sites. The format
is decided in [ADR-0005](adr/0005-own-rules-format.md); this page says how to use it.

## Where a rule goes

| File | What it holds |
|---|---|
| `rules/sites/<site>.txt` | Rules for one target site. Every rule must be restricted to that site. |
| `rules/ad-networks.txt` | Block rules for Turkish ad networks that the public lists miss. They apply on all sites. |
| `rules/targets.json` | The target sites, their domains and the two pages checked before each release. |

The build reads these files after the public lists, so a rule here can also undo a list
rule on a target site.

## The syntax

Rules use the filter syntax of EasyList and AdGuard, limited to these forms:

| To | Write |
|---|---|
| Hide an element | `sozcu.com.tr##div.ad.ad-desktop` |
| Undo a list's hiding rule | `haberler.com#@#.reklam-card` |
| Block requests | `\|\|ads.example.com.tr^$domain=sozcu.com.tr` |
| Allow requests a list wrongly blocks | `@@\|\|player.example.com/embed$domain=sozcu.com.tr` |

A block or allow rule is `||domain^` or `||domain/path`, with no wildcards. Allowed
options: `domain=`, `third-party`, and the resource types `script`, `image`,
`stylesheet`, `xmlhttprequest`, `subdocument`, `media`, `font`, `ping`, `websocket`,
`object`, `other`. In a site file every network rule needs `$domain=` naming that site.

Every rule has a comment line (`! ...`) directly above it saying what it removes. A
comment may cover a group of rules with no blank line between them.

```
! Skyscraper slots on the left and right edges (160x600)
haberler.com##.ad-left-160
haberler.com##.ad-right-160
```

`npm run build` runs a lint that fails on anything outside this subset, on a rule for
another site, and on a rule with no comment, and gives the file and line.

## What not to hide

- **Paywalls and sign-in prompts.** NewsClean removes ads only. Hiding or getting past a
  paywall breaks the Chrome Web Store's rules (system design section 11.1).
- **The whole page.** Selectors such as `body`, `html`, `:root` or `*` are refused.
- **Classes the site also uses for content.** On haberler.com the columnists section
  carries `reklam-card` like the ad cards do. Look at every element a selector matches
  before using it (see "Checking a rule").

## Making a hiding rule win

Some sites set `display` with `!important` in their own stylesheets, for example
Bootstrap's `.d-flex { display: flex !important }` on sozcu.com.tr. Our rule
`.reklam { display: none !important }` then loses, because the two have the same
specificity and the page's stylesheet comes later. Name the element more precisely:
`div.reklam.section-heading` outranks `.d-flex`. The in-page check below finds these
cases.

## Keep selectors cheap

`:has()` is allowed, but the browser re-checks it whenever the page changes. On
haberturk.com, `section:has(> .grid:empty)` inside the infinitely scrolling sidebar
froze the article page. Prefer a selector for the element itself, and when `:has()` is
needed, anchor it to an id or a narrow class rather than to `div` or `section` alone.

## Before adding a network rule

Check that EasyList and the AdGuard Turkish filter do not already block the host: build,
then search `dist/rulesets/easylist.json` and `dist/rulesets/adguard-tr.json` for it.
A host the lists cover needs no rule here.

## Checking a rule

1. `npm run build:dev` (adds the permission that shows which rule matched a request).
2. Install or reload `dist/` in Chrome (the Chrome DevTools MCP plugin's
   `install_extension` or `reload_extension`). Wait until the service worker has
   registered its stylesheets before opening pages; a tab opened in the first moment
   after a reload gets none.
3. Open the site's home page and article page from `rules/targets.json`, and scroll to
   the bottom.
4. Run `npm run page-checks`, then evaluate `build/page-checks/hidden-<site>.js` in the
   page. It lists every element our stylesheets select that is still displayed.
5. Evaluate `tools/page-checks/leftovers.js` in the page. It lists visible ad frames, ad
   labels and empty ad-like boxes.
6. Look at what the new selector matches and confirm none of it is content.

The full release check per site is in `docs/checklists/<site>.md`.

## Sending a rule upstream

A rule that works here usually helps users of other blockers too. Consider proposing it
to the AdGuard Turkish filter
([AdGuardFilters](https://github.com/AdguardTeam/AdGuardFilters)); once it is there, the
rule here can be removed.
