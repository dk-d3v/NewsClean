# Public block lists

`vendor/` holds the snapshots of the public lists that the build compiles into the
extension. They are committed so that every commit builds the same package (ADR-0002).
Refresh them with `npm run lists:update`; `vendor/manifest.json` records the download
date, size, version and SHA-256 of each file.

The lists are the work of their authors and keep their own licences. Each file is
unchanged from its download, including the header that names its licence.

| List | Authors | Licence | Source |
|---|---|---|---|
| EasyList | The EasyList authors | GPL-3.0-or-later or CC BY-SA 3.0, at the user's choice ([licence](https://easylist.to/pages/licence.html)) | [easylist.to](https://easylist.to/) |
| AdGuard Turkish filter | AdGuard Software Ltd and the AdGuard Filters contributors | GPL-3.0 ([licence](https://github.com/AdguardTeam/AdguardFilters/blob/master/LICENSE)) | [AdGuardFilters](https://github.com/AdguardTeam/AdGuardFilters) |

The same details are kept in machine-readable form in `sources.json`, which also feeds
the credits shown on the settings page. NewsClean itself is licensed under GPL-3.0-only
(see `LICENSE` at the repository root).
