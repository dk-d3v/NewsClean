# haberturk.com

- **Rules:** [rules/sites/haberturk.com.txt](../../rules/sites/haberturk.com.txt)
- **Release check:** [checklists/haberturk.com.md](../checklists/haberturk.com.md)
- **Last surveyed:** 2026-12-05, build 0.1.0 (phase 3), desktop window 1920 px, with the
  home page and the article page from `rules/targets.json`

## How the site serves ads

Ad zones (`.ads-zone`, over a hundred on an article page) filled by the site's own
script (`/adscbg/cbglout.js`), Google IMA for video ads, and AdSense. Articles load one
after another as the reader scrolls. The lists block the ad scripts and hide every ad
zone. The site also loads analytics (Google Analytics, `simurg.app`, the press
authority's counter) and site widgets (`gleams.dev` for consent and content modules,
`arwenis.com`); these are not ads and are left alone.

## Leftovers after the lists alone (phase 2 build)

| Leftover | Page | Now |
|---|---|---|
| Basın İlan Kurumu official-notice widget (`medya.ilan.gov.tr`) beside the "BİLGİ" block | Home | Frame hidden by a project rule, as the lists already do on the other two sites; its column stays as blank space |

## Leftovers that remain

| Leftover | Why |
|---|---|
| "İLGİNİZİ ÇEKEBİLİR" and "BAKMADAN GEÇME" headings with nothing under them in the article sidebar | The site leaves these lists empty with no extension too. A rule that hides them while empty (`section:has(> .grid:empty)`) froze the page, because the sidebar grows as the reader scrolls; it was removed. |
| "REKLAM" band at the top of the home page promoting a Show TV series | Seen once, then not again on later loads; the site's own promotion rotates. To be handled when it is seen again. |

## Galleries and video

Photo galleries (addresses with `/foto/`) are long pages of pictures; all of them load
with NewsClean on, and the in-page videos play. During one gallery load the site's video
player logged `MEDIA_ERR_SRC_NOT_SUPPORTED` next to HTTP/2 errors from its video server;
no request was blocked other than the two ad scripts, and no player was left in an error
state, so it is not caused by the extension.

## Ad-blocker wall

None seen.
