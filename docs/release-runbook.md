# Release runbook

How a new version of NewsClean reaches users, from refreshing the lists to the Chrome Web
Store. Follow it for every release. The store does not publish anything by itself and a
published version cannot be pulled back to an earlier one, so every step below happens
before the upload.

## When to release

- A report about one of the three target sites is fixed within **7 days** of being
  confirmed, and the fix goes out in the next release.
- While fixes are waiting, a release goes out at least **every two weeks**.
- A release that changes only rules or list snapshots raises the PATCH number
  (`1.0.0` → `1.0.1`); new features raise MINOR (ADR-0011).

## Once, before the first release

These are the project owner's own steps; nothing in the repository can do them.

1. Register a Chrome Web Store developer account (a one-time fee) and turn on 2-step
   verification on its Google account; the store requires it to publish.
2. Fill in the publisher details the dashboard asks for.
3. Decide the first version number: `1.0.0` is suggested.

## 1. Prepare

- [ ] `npm run lists:update`. If a list shrank by more than 20 %, the script refuses it;
      find out why before going on.
- [ ] `npm run build` and read the summary: the rule count stays within 30,000 and the
      regex count within 1,000. Compare `dist/reports/rules-report.json` with the
      previous release's report (attached to its GitHub release): a large change in
      rules kept or dropped needs a reason.
- [ ] `npm run check` passes (type check, lint, format, tests, build).
- [ ] CI is green on the commit to release.

## 2. Check in the browser

- [ ] Run the three per-site checklists:
      [haberler.com](checklists/haberler.com.md),
      [sozcu.com.tr](checklists/sozcu.com.tr.md),
      [haberturk.com](checklists/haberturk.com.md).
      Each covers no ads, no gaps, nothing hidden by mistake, no flash, video, comments and
      galleries.
- [ ] Popup and settings page work: switch a target site off and on, add and delete a
      rule, save and load the rule file.
- [ ] Speed: with the extension on, a target site loads no slower than with it off
      (method in [the speed measurement](measurements/2026-12-05-phase-2-speed.md)).
- [ ] Anything that failed is fixed, or written into the site notes with its reason.

## 3. Version and tag

- [ ] Raise `version` in `package.json` (the build copies it into the manifest).
- [ ] Commit with the release notes in the message: what changed for users, and which
      reported problems are fixed.
- [ ] Tag and push: `git tag v<version>` then `git push origin main v<version>`.
- [ ] The **Release** workflow checks that the tag matches `package.json`, runs every
      check, builds, and creates a GitHub release with `newsclean-<version>.zip` and the
      rules report. Wait for it to finish green.

## 4. Upload to the Chrome Web Store

- [ ] Download `newsclean-<version>.zip` from the GitHub release.
- [ ] In the developer dashboard, open NewsClean, upload the zip as a new version.
- [ ] Store listing: compare with [docs/store/listing.md](store/listing.md) and update
      text, screenshots and promo tile if anything user-visible changed.
- [ ] Privacy practices: the answers in [docs/store/listing.md](store/listing.md) still
      hold (single purpose, permission justifications, no remote code, no data
      collected, privacy policy URL). If a permission was added, justify it before
      submitting.
- [ ] Submit for review. Reviews take from a few days to a few weeks; new permissions
      or broad host access make them longer.

## 5. After review

- [ ] When the version is live, install it from the store in a clean Chrome profile and
      open one target site to confirm it works.
- [ ] Close the issues the release fixes, linking the release.

## Updating a local, unpacked installation

Until the store version is live, the project owner runs the release package unpacked
from `C:\Users\admin\Extensions\NewsClean`. Chrome derives an unpacked extension's id
from its folder path, so the folder keeps the same name for every version: a new folder
would be a new extension and lose the switched-off sites and rules.

1. Download `newsclean-<version>.zip` from the GitHub release.
2. Replace the folder's contents with the zip's contents (keep the folder itself).
3. Press the reload button of NewsClean on `chrome://extensions`.

## If the store rejects a version

1. Read the reason in the dashboard email; it names the policy.
2. Check it against [system design section 11.1](system-design.md#111-chrome-web-store-policy-notes-answer-to-q-8)
   and the listing; fix the package or the listing.
3. Raise the version, tag, and submit again. A version number can be uploaded only once.
4. If the reason is unclear, reply through the dashboard's appeal form (one appeal per
   rejection).

## If a published version breaks a site

The store cannot roll back. The fastest fix is a new version:

1. If the cause is a rule, remove or narrow it in `rules/sites/<site>.txt` (or add an
   exception), and release as above with a higher PATCH number.
2. If the cause is code, revert the change on `main`, raise the version and release.
3. Meanwhile, users can switch the site off from the extension's menu; say so in the
   issue.
