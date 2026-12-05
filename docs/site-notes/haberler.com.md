# haberler.com

- **Rules:** [rules/sites/haberler.com.txt](../../rules/sites/haberler.com.txt)
- **Release check:** [checklists/haberler.com.md](../checklists/haberler.com.md)
- **Last surveyed:** 2026-12-05, build 0.1.0 (phase 3), desktop window 1920 px, with the
  home page and the article page from `rules/targets.json`

## How the site serves ads

Google Ad Manager slots (`google_ads_iframe_/1007216/Haberler//…`) in fixed containers:
a 970x250 masthead (`#ana_masthead_1056x250`, or `#ana_masthead_320x100_reklam_divi` in
narrower windows), 160x600 skyscrapers on both edges, a 300x600 slot beside the headline
slider and a second masthead lower down. A third-party network adds a floating 970x90
banner and a sticky bottom banner. Prebid, Yandex, Criteo and many smaller bidders load
behind them. The lists block the ad scripts (`gpt.js`, `adsbygoogle.js`, `membrana`,
`adsby.io`); the project's rules hide the containers they leave empty.

## Leftovers after the lists alone (phase 2 build)

| Leftover | Page | Now |
|---|---|---|
| Empty slots above (masthead, skyscrapers, sidebar, sticky and floating banners) | Home | Hidden by the project's rules |
| The columnists section ("YAZARLAR") hidden by the AdGuard Turkish filter's `haberler.com##.reklam-card`, which also matches it | Home | Restored by an exception; the one real ad card is hidden by a narrower rule |

## Leftovers that remain

| Leftover | Why |
|---|---|
| "Reklam" link in the footer | It is the site's "advertise with us" link, not an ad. |

The article page showed no ads, gaps or labels. Comments, related news and the sidebar
work. One image in the related-news box looked broken in a screenshot; no request was
blocked for it, so it is not caused by the extension.

## Galleries

haberler.com has no photo galleries (no menu entry, none in its sitemaps on 2026-12-05).

## Ad-blocker wall

None seen.
