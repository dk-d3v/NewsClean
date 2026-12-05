# NewsClean

[Türkçe](README.tr.md) · English

NewsClean is a Chrome ad blocker for Turkish news sites. It stops ad requests before they
load and hides the empty boxes, "advertisement" labels and leftovers they leave behind.
Three sites get hand-written rules that are checked before every release:
**haberler.com**, **sozcu.com.tr** and **haberturk.com**. On every other site it blocks
ads with two public lists.

It collects nothing and sends nothing. There is no server.

NewsClean is an independent open-source project. It is not affiliated with, endorsed by
or connected to any of the news sites it works on.

## What it does

- **Blocks ad requests** with [EasyList](https://easylist.to/) and the
  [AdGuard Turkish filter](https://github.com/AdguardTeam/AdGuardFilters), plus the
  project's own rules for Turkish news sites.
- **Hides the boxes ads leave behind** on the target sites, before the page is drawn, so
  nothing flashes on screen.
- **Lets you switch it off for one site**, from the extension's menu, if a site
  misbehaves. The settings page lists those sites.
- **Shows how many requests it blocked** on the current page, on the extension icon.
- **Lets you add your own rules**: click "Hide something on this page" and pick the box,
  or block a web address on the settings page. Your rules can be saved to a file and
  loaded again.

## Install

- **Chrome Web Store:** link added after the first review.
- **From source:** `npm ci`, then `npm run build`, then load the `dist` folder at
  `chrome://extensions` with "Developer mode" on and "Load unpacked".

Requires Chrome 120 or later on a computer.

## Why it asks for access to all sites

Chrome shows "Read and change all your data on all websites" when you install it. Blocking
ads on every site needs that access: the block rules and the hiding stylesheets have to
apply to any page you open. NewsClean uses it only to block requests and hide boxes. It
does not read page content, record the sites you visit, or send anything anywhere.

The permissions, and what each is for:

| Permission | Used for |
|---|---|
| Access to all sites | Applying the block rules and hiding stylesheets on every page |
| `declarativeNetRequest` | Letting Chrome itself block ad requests from the rule lists |
| `scripting` | Applying the hiding stylesheets, and the element picker when you start it |
| `storage` | Remembering, on your computer only, the sites you switched off and your own rules |

## How to check that it collects nothing

- **There is no network code.** The build fails if the extension's code contains
  `fetch(`, `XMLHttpRequest`, `WebSocket` or `sendBeacon` (see
  [tools/checks.ts](tools/checks.ts)). The only part of the project that downloads
  anything is the list update script, which runs on the developer's machine and is not
  in the extension.
- **The package is readable.** The code is not minified or obfuscated, so the installed
  files can be read as they are.
- **The package can be rebuilt from this repository.** The block lists are committed
  ([lists/](lists/)), so a given commit always builds the same package.
- **Your settings stay on your computer**, in Chrome's local extension storage, and are
  not synced.

The full privacy statement: [PRIVACY.md](PRIVACY.md).

## Reporting a problem

If an ad gets through or a page breaks, open an issue with the
[site report form](https://github.com/dk-d3v/NewsClean/issues/new/choose). Reports about
the three target sites are fixed within 7 days; while fixes are waiting, a new version
goes out at least every two weeks.

## Contributing rules

Rules live in [rules/](rules/), one file per target site. How to write and check one:
[docs/rule-authoring.md](docs/rule-authoring.md). The design is described in
[docs/](docs/).

## Credits

NewsClean includes these public lists, unchanged, with thanks to their authors:

- [EasyList](https://easylist.to/), by the EasyList authors, under GPL-3.0-or-later or
  CC BY-SA 3.0.
- [AdGuard Turkish filter](https://github.com/AdguardTeam/AdGuardFilters), by AdGuard
  Software Ltd and the AdGuard Filters contributors, under GPL-3.0.

Details: [lists/README.md](lists/README.md).

## Licence

GPL-3.0. See [LICENSE](LICENSE).
