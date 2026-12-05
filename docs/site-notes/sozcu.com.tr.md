# sozcu.com.tr

- **Rules:** [rules/sites/sozcu.com.tr.txt](../../rules/sites/sozcu.com.tr.txt)
- **Release check:** [checklists/sozcu.com.tr.md](../checklists/sozcu.com.tr.md)
- **Last surveyed:** 2026-12-05, build 0.1.0 (phase 3), desktop window 1920 px, with the
  home page and the article page from `rules/targets.json`

## How the site serves ads

Google Ad Manager and Amazon slots in containers with the classes `ad`, `masthead`,
`dfp-container` and `reklam`; Membrana video; a Taboola sponsored-content widget; and
sections of paid content and official notices marked with the class `reklam`. The site
is built on Bootstrap, whose utility classes (`d-flex`, `d-lg-flex`, `d-lg-block`) set
`display` with `!important`. Those beat the lists' one-class hiding rules.

## Leftovers after the lists alone (phase 2 build)

| Leftover | Page | Now |
|---|---|---|
| "KEŞFET" heading above the hidden sponsored section (`div.reklam.section-heading`, kept visible by `.d-flex`) | Home | Hidden by a project rule with higher specificity |
| Empty bordered 300x250 box in the Plus column (`div.ad.ad-desktop`, `.d-lg-flex`) | Home | Hidden by a project rule |
| Ad row between the headline blocks (`div.ad.ad-cols`, `.d-lg-block`) | Home | Hidden by a project rule |
| In-text ad container (`div.dfp-container`, `.d-flex`) | Article | Hidden by a project rule |
| Taboola requests (`cdn.taboola.com`, `trc.taboola.com`, `pm-widget.taboola.com`); its box was already hidden | Both | Blocked by a project rule on this site only |

## Leftovers that remain

| Leftover | Why |
|---|---|
| Pre-roll ad inside the embedded YouTube live stream ("Sponsorlu", with a skip button) | The ad plays inside YouTube's player and comes from the same servers as the video. A network rule would stop the stream; CSS cannot reach inside the frame. Out of reach for rulesets and stylesheets (risk K-5). |

The article's related links ("İlginizi Çekebilir") still show with Taboola blocked. The
site's own "Reklam Ver" footer link is navigation, not an ad.

## Galleries

sozcu.com.tr has no photo galleries (no link on the home page; `/galeri` returns 404 on
2026-12-05).

## Ad-blocker wall

None seen.
