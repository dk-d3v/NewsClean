# Release checklist: haberturk.com

Run before every release, after `npm run lists:update` and a build (system design
section 9; the release runbook links here once it exists). Background and known
leftovers: [site notes](../site-notes/haberturk.com.md).

## Pages

| Page | Address |
|---|---|
| Home | https://www.haberturk.com/ |
| Article | https://www.haberturk.com/bilim-insanlari-kalbi-koruyabilecek-gunluk-kahve-miktarini-belirledi-3905648 |

If the article no longer exists, pick a current one from the home page and update
`rules/targets.json`.

## Set-up

1. `npm run build:dev`, then `npm run page-checks`.
2. Install or reload `dist/` with the Chrome DevTools MCP plugin. Confirm first that
   `install_extension` is in the tool list (it disappears if the plugin is updated
   without the `--categoryExtensions` flag).
3. In the service worker, confirm that `getEnabledRulesets()` returns the three
   rulesets and `getRegisteredContentScripts()` returns `generic-css` and the three
   `site-css:` entries. Only then open the pages: a tab opened before the stylesheets
   are registered gets none.

## On each page, after scrolling to the bottom

- [ ] No visible ad, empty ad space or ad label. `tools/page-checks/leftovers.js` finds
      no frames, labels or gaps other than the known leftovers in the site notes.
- [ ] Nothing our stylesheets select is still displayed:
      `build/page-checks/hidden-haberturk.com.js` reports `notHiddenCount: 0`.
- [ ] No content hidden by mistake: look at a full-page screenshot from top to bottom
      and compare with the site notes.
- [ ] No ad flashes during load (reload once and watch, or record a trace).
- [ ] The network request list shows the ad scripts as `net::ERR_BLOCKED_BY_CLIENT`,
      and no image or script of the site itself is blocked.

## What must keep working

- [ ] The video in the article plays (the site's own player).
- [ ] Scrolling past the end of the article loads the next one, and the page stays responsive (scrolling 5,000 px takes about 4 seconds in the page check).
- [ ] The home page sliders move.
- [ ] A photo gallery (an address with `/foto/`, linked from the home page) opens and
      every picture loads while scrolling; its videos play.

## Speed

- [ ] Page load is not slower than with the extension off (method:
      [phase 2 measurement](../measurements/2026-12-05-phase-2-speed.md)).

## When something fails

Write the finding into the site notes, fix it in `rules/sites/haberturk.com.txt` following
[rule-authoring.md](../rule-authoring.md), and run this list again.
