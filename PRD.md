# PRD: NewsClean, a Chrome ad blocker for Turkish news sites

- **Status:** Approved v1.1
- **Date:** 2026-12-05
- **Changes in v1.1:** The comparison against existing ad blockers (stage 0 in v1.0) was
  removed by the project owner. Sections 2, 8, 9, 10, 11 and 12 were revised to match.
- **Product name:** NewsClean **[Decision]**. Checked on 2026-12-05: the Chrome Web
  Store's own search returns no extension of this name. The closest existing name is
  "News Cleaner", an extension with a handful of users that hides news items by keyword
  and is not an ad blocker. The store listing title should say "ad blocker" so the two
  are easy to tell apart.

Items marked **[Decision]** were decided explicitly by the project owner.

## 1. Summary

NewsClean is an open-source Chrome extension that removes ads from Turkish news sites. It does not
try to replace general-purpose ad blockers. It aims to give a cleaner result than they
do on one group of sites. It builds on publicly available block lists and adds rules
written specifically for these sites.

## 2. Problem

Turkish news portals carry a heavy ad load: many banners per page, pop-ups, full-page
interstitials and auto-playing video ads. The widely used block lists are maintained
mainly with international sites in mind. On Turkish sites this leaves three gaps:

- ads from local ad networks get through,
- when an ad is blocked, an empty box and an "advertisement" label stay on the page,
- promotional boxes served by the news site itself are not caught at all.

**[Decision]** These claims come from observation and have not been measured. No
comparison against existing ad blockers is carried out before development; the claims
are taken as given.

## 3. Goals and non-goals

### Goals

1. Remove visible ads and the empty spaces they leave on the target sites.
2. Work straight after installation, with nothing to configure.
3. Give the reader control per site: turn blocking off, or hide something the blocker missed.
4. Collect no user data, and make that verifiable through the public source code.

### Non-goals for the first release

- Site-specific quality outside the target list. **[Decision]** The extension runs on
  all sites and the general block lists apply everywhere, but site-specific rules are
  written only for the target sites.
- Video platforms, social media feeds, sponsored results on shopping sites.
- Official support for browsers other than Chrome. **[Decision]**
- Getting past "please turn off your ad blocker" walls.
- Privacy features such as tracker blocking or hiding cookie notices.
- Accounts, syncing between devices.
- Any revenue model or paid "acceptable ads" programme. **[Decision]**

## 4. Target users

**Primary:** A person who reads Turkish news sites daily in Chrome on a computer and is
bothered by the ad load. Not technical. Wants to install it and forget about it.

**Secondary:** A curious user who is willing to point at a leftover ad and hide it, or
to add a rule of their own. Future contributors come from this group.

## 5. User scenarios

1. **Install and forget.** The user installs the extension and opens a news site. The
   ads and the gaps they leave are gone. The user changed no settings.
2. **A site breaks.** A video player stops working on one site. The user turns blocking
   off for that site from the extension's menu, the page reloads, and the site works.
3. **An ad gets through.** One box is still showing. The user starts "pick an element",
   clicks the box, and it stays hidden on that site from then on.
4. **What was blocked?** The user sees on the extension icon how many ads were blocked
   on the current page.
5. **Managing rules.** On the settings page the user sees the rules they added, deletes
   them, and saves them to or loads them from a file.

## 6. Requirements

Priority: **P0** is required for the first release. **P1** is planned for the first
release but may be postponed.

### 6.1 Blocking ads

| No | Requirement | Priority |
|---|---|---|
| R-1 | Ads are stopped before they load, on every site the user visits. | P0 |
| R-2 | Blocking draws on two sources: public block lists, and the project's own rules for Turkish news sites. | P0 |
| R-3 | The public block lists can be refreshed for each new release without manual rework. | P0 |

### 6.2 Cleaning up the page

| No | Requirement | Priority |
|---|---|---|
| R-4 | On the target sites, ad boxes and the empty spaces left by blocked ads are hidden. | P0 |
| R-5 | Ads never flash on screen before disappearing. | P0 |
| R-6 | Ads that load later, as the user scrolls, are hidden too. | P1 |

### 6.3 Per-site control

| No | Requirement | Priority |
|---|---|---|
| R-7 | The extension's menu has an on/off switch for the current site. Off means the extension does nothing on that site. | P0 |
| R-8 | The choice is remembered after the browser restarts. | P0 |
| R-9 | The extension icon shows how many ads were blocked on the current page. | P1 |
| R-10 | The settings page lists the sites where blocking is off, and the list can be edited. | P1 |

### 6.4 The user's own rules

| No | Requirement | Priority |
|---|---|---|
| R-11 | Pick an element: the user clicks something on the page and it stays hidden on that site. | P0 |
| R-12 | On the settings page the user can add and delete two kinds of rule: "block this website address" and "hide this part of this site". | P0 |
| R-13 | The user's rules can be saved to a file and loaded from one. | P1 |
| R-14 | A rule with a mistake in it is not saved, and the user is told why. | P0 |

**[Decision]** The first release supports only the two simple rule kinds in R-12, not the
full rule language that established ad blockers use. Supporting it would enlarge the
scope considerably.

## 7. Product qualities

- **Privacy:** Nothing leaves the user's computer. No usage tracking, no analytics, no
  server. All settings stay on the device.
- **Permissions:** **[Decision]** Because the extension runs on all sites, Chrome will
  warn the user at installation that it can read and change data on every website. The
  extension asks for no other broad permission, and the project page and store listing
  explain plainly why this one is needed.
- **Speed:** Pages on the target sites must not load more slowly with the extension on
  than without it.
- **Safety:** A fault in the extension must never make a page unusable. The worst
  outcome is that an ad is shown.
- **Language:** The interface is available in Turkish and English.

## 8. Rules and upkeep

- **Public block lists:** **[Decision]** Start with two lists: EasyList, the most widely
  used general list, and the AdGuard Turkish filter, which is written for Turkish-language
  sites. Two community lists for Turkey (Turk-AdFilter, Turkish Ad Hosts) exist and can
  be evaluated while the rules for the target sites are written.
- **The project's own rules:** Kept in the public repository, grouped by site. Each rule
  says which site it is for and what it removes.
- **Target site list:** **[Decision]** The first release targets three sites:
  haberler.com, sozcu.com.tr and haberturk.com. The list is a public file in the
  repository. Adding a site to it is a commitment to keep that site's rules working.
- **Upkeep:** News sites redesign their pages often, and each redesign can break the
  rules that hide ad boxes. **[Decision]** With a single developer, the target list
  stays small enough to maintain.
- **Updates:** Rule fixes reach users only when a new version of the extension is
  released.
- **Credit:** The project page and store listing name the included lists and their authors.
- **Legal matters:** **[Decision]** Licensing (the project's own licence and the terms of
  the included lists) and trademark questions are handled by the project owner and are
  outside the scope of this document.

## 9. Release plan

| Stage | Content | Done when |
|---|---|---|
| 1 Core | Ad blocking and page clean-up (R-1 to R-5). | No visible ads on the home page and an article page of each target site. |
| 2 Control | Extension menu, per-site switch, counter (R-7 to R-10). | Scenarios 2 and 4 work from start to finish. |
| 3 Own rules | Pick an element, rule management, save and load (R-11 to R-14). | Scenarios 3 and 5 work from start to finish. |
| 4 Release | Project page, permission explanation, privacy statement, store listing in Turkish and English, submission for store review. | The first public version is available on the Chrome Web Store and on GitHub. |

**Distribution.** **[Decision]** The extension is published on the Chrome Web Store,
which is where non-technical readers will find and install it and how they receive
updates. The source code and each release are also available on GitHub. Publishing on
the store means every release passes the store's review, so the time between fixing a
rule and users receiving the fix is not fully in the project's hands.

**Development approach.** **[Decision]** Development uses the Chrome DevTools MCP
plugin, which lets the coding assistant operate a real Chrome browser. It is used to
find the ads on the target sites, to check that they are gone after a change, and to
compare page speed with and without the extension. According to its documentation it can
also install the extension under development and open the extension's menu, once its
extension features are switched on in its settings. This was switched on and tried on
2026-12-05 with a small test extension: the plugin installed it, opened its menu and
clicked a button there, and opened its settings page, ticked a box and typed into a
field. If the plugin is updated, the setting may need to be switched on again. It is a
development aid only and is not part of what users install.

## 10. Success measures

**[Decision]** Since the extension collects no data, success is checked during
development and through the public repository:

- On the home page and an article page of every target site there are no visible ads
  and no empty ad spaces. This is checked before each release.
- Nothing on the target sites is broken by the extension: video, comments and photo
  galleries all work.
- **[Decision]** A report of an ad getting through on a target site is fixed within
  7 days, and the fix is submitted to the store in the next release. While fixes are
  waiting, a release goes out at least every two weeks. Reports about other sites are
  handled when time allows, with no promised time.

## 11. Risks

| Risk | Effect | Response |
|---|---|---|
| Sites show an "ad blocker detected" wall | Articles on a target site cannot be read | Out of scope for the first release. The user can turn blocking off for that site. Which sites do this is recorded while their rules are written. |
| A site redesign breaks the rules | Ads come back | A small target list, a checklist per site, and a simple form for reporting problems. |
| Upkeep rests on one developer | Rules go stale and the project stalls | Keep the scope narrow. Make it easy for others to contribute rules in a later release. |
| The public block lists are too large to include in full | Some ads are not blocked | Give priority to the rules that matter on Turkish sites and leave out the rest. |
| The store rejects or delays a release | Users wait for fixes; the first release slips | Read the store's rules for ad blockers before stage 1. Keep the listing and privacy statement accurate. Allow time for review in every release. |
| The installation warning puts users off, or slows store review | Fewer installs, delayed release | Ask for no other broad permission. Explain the reason up front. Point to the public source code as proof that no data is collected. |
| Real content is mistaken for an ad and hidden | The reader misses news content | Write narrow, site-specific rules. Keep the per-site off switch always within reach. |

## 12. Open questions

None at present. The next step is stage 1.
