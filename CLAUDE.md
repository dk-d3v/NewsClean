# NewsClean

NewsClean is an open-source Chrome extension (Manifest V3) that removes ads from Turkish
news sites: haberler.com, sozcu.com.tr and haberturk.com. A build step compiles public
block lists and the project's own rules into declarativeNetRequest rulesets and hiding
stylesheets; a service worker derives the user's per-site switch and own rules from
`chrome.storage.local`. The stack is TypeScript in strict mode, esbuild and Vitest, with
plain HTML and CSS for the popup, the settings page and the element picker, and no
framework and no runtime dependency.

The product requirements are in `PRD.md`. The design is in `docs/system-design.md`, the
build order in `docs/implementation-plan.md`, and each decision with its fallback in
`docs/adr/`. Read the phase you are working on and the decision records it names before
changing code.

## Why the plugins are used

This project is developed with three plugins: `engineering`, `chrome-devtools-mcp` and
`ui-ux-pro-max`. Their skills hold checklists and procedures that are easy to get
partly right from memory, and the extension's behaviour can only be confirmed in a real
Chrome, which the Chrome DevTools MCP tools operate. Loading the matching skill at the
start of a task, and checking the result in the browser at the end, is what keeps the
work in line with the design documents.

<workflow>
1. Match the task to the lines of the skill map below. A task often matches more than
   one line, for example a popup change matches the interface line and the in-browser
   check line. Load each matching skill with the Skill tool before starting the work,
   whether that is code, rules, a document, an image or a check in the browser.
2. Name the loaded skills in one line, for example "Loaded: `ui-ux-pro-max:ui-ux-pro-max`,
   `chrome-devtools-mcp:chrome-devtools`", and go on to step 3 in the same message. The
   line is a note, not a place to stop.
3. Turn each loaded skill's checklist or steps into items in your task list (the
   session's to-do tool, or a list in your reply if there is none). When the task
   belongs to a phase of `docs/implementation-plan.md`, add that phase's "done when"
   conditions. Steps 4 to 6 work through these items in order, and you mark each one
   when it is done. If a step of a skill does not apply to this project, say in one
   sentence which step you skipped and why.
4. Do the work. Where a skill's advice conflicts with a decision record, the decision
   record holds: for example, interface advice that assumes a UI framework is applied
   as plain HTML, CSS and TypeScript (ADR-0011). If the work turns out to need a decision
   record to change, pause the change, load `engineering:architecture`, name it as in
   step 2, and write the new record before continuing.
5. Check the result in Chrome with the Chrome DevTools MCP tools whenever the change
   affects what the extension does in the browser: rulesets, stylesheets, the service
   worker, the popup, the settings page or the picker.
   - Start by confirming that `install_extension` is in the tool list. The plugin's
     extension tools depend on its `--categoryExtensions` flag, which is lost when the
     plugin is updated. If the tool is missing, load
     `chrome-devtools-mcp:troubleshooting`, and if it stays missing, report that and
     which checks could not be run.
   - Build, install the built folder with `install_extension` (or `reload_extension`
     after a rebuild), and open the pages the task concerns. For rule work these are
     the home page and article page of each affected site in `rules/targets.json`.
   - Confirm blocked requests with the network request tools, hidden boxes with a page
     snapshot or screenshot and computed styles, and the popup and settings page by
     operating them.
   - For a speed check, record a performance trace of the same page with the extension
     on and off and compare them.
6. Before saying the work is done, run the project's checks that exist at this point
   and that the change can affect (type check, lint, unit tests, build with its
   rule-budget and "no network code" checks) and read their output. A change to
   documents only has no such checks; say so. State what was verified and how, and
   name anything that could not be verified, including a check that does not exist
   yet.
</workflow>

<skill_map>
engineering
- Changing a decision, taking a fallback written in a decision record, or choosing
  between options the records leave open (for example the converter fallback of
  ADR-0002, limiting `generic.css` to target sites, a per-site script for leftovers
  that CSS cannot reach): `engineering:architecture`, and write the result as a new
  numbered record in `docs/adr/`.
- Designing or changing a module boundary, the stored state, the message contract, the
  reconciler, the compiler pipeline or the rule file format: `engineering:system-design`,
  and update `docs/system-design.md` to match.
- Writing or updating documentation: `docs/rule-authoring.md`, `docs/site-notes/<site>.md`,
  `docs/checklists/<site>.md`, `docs/release-runbook.md`, the README in Turkish and
  English, the privacy statement, the store listing text: `engineering:documentation`.

chrome-devtools-mcp
- Any in-browser work: finding the ads on a target site, installing the built
  extension, checking blocked requests and hidden boxes, operating the popup, the
  settings page and the picker, running a per-site checklist:
  `chrome-devtools-mcp:chrome-devtools`.
- A browser tool fails, a page or the extension cannot be reached, or
  `install_extension` is missing: `chrome-devtools-mcp:troubleshooting`.
- Comparing page-load speed with the extension on and off, or looking into a page that
  loads more slowly with it on: `chrome-devtools-mcp:debug-optimize-lcp`.
- Checking the popup, the settings page or the picker's confirmation bar for keyboard
  use, focus states, labels and colour contrast: `chrome-devtools-mcp:a11y-debugging`.

ui-ux-pro-max
- Designing, building, reviewing or fixing the popup, the settings page or the element
  picker's interface: `ui-ux-pro-max:ui-ux-pro-max`.
- Defining or changing the colours, spacing and type shared by those three interfaces
  as CSS variables, including light and dark themes and the badge colour:
  `ui-ux-pro-max:design-system`.
- Creating or changing the extension icon: `ui-ux-pro-max:design`.
- Creating the Chrome Web Store promotional images: `ui-ux-pro-max:banner-design`.

For a topic this map does not list, check the session's skill list for a skill from
these three plugins that fits. If one fits, load it and say so. If none fits, do the
task without a skill and say in one sentence that no skill covered it.
</skill_map>

<behaviors_to_avoid>
- Starting without loading the skill: writing code first and loading the skill
  afterwards, or relying on what you remember of a skill from earlier in the session
  instead of loading it for this task.
- Following only a skill's first steps: completing the early items of a checklist and
  leaving the later ones, such as the review or verification steps at its end, without
  saying so.
- Judging a task too small for a skill: a one-line rule, a label change or a small
  stylesheet edit still matches its line in the map. A wrong selector can hide real
  content on a news site, so small rule changes get the same in-browser check as large
  ones.
- Dropping the workflow as the session gets long: the tenth task of a session follows
  the same six steps as the first. If you notice that recent tasks were done without
  the one-line list of loaded skills, return to step 1 for the current task.
- Reporting a change as working from the build output alone, when it affects the
  browser and step 5 was not run.
</behaviors_to_avoid>

## Briefing a subagent

A subagent starts with its own fresh context and does not inherit this conversation or
this file's workflow. When you use one, its task text carries what it needs: the
project path, the documents to read (`PRD.md`, the phase of
`docs/implementation-plan.md` with its "done when" conditions, the relevant section of
`docs/system-design.md`, the decision records involved), the exact names of the skills
it should load with the Skill tool, the files it may change, and what done looks like,
including which checks to run and what to report back. Say whether the subagent runs
the in-browser check of step 5 itself or leaves it to you; if it runs it, put the
`install_extension` check and the pages to open in its task text.

## Scope

This workflow applies to tasks that change the project's code, rules, build or
documents. It also applies to the tasks in the skill map that change nothing: looking
for ads on a target site, running a per-site checklist, a speed comparison, an
accessibility check, an interface review. For those, steps 1 to 3 apply and the
findings are the result; steps 5 and 6 apply only if something was changed. Answering
a question, explaining something or reading files does not need it.
