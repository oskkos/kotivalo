---
name: generate-user-guides
description: Write or update Kotivalo's user guide (docs/guide) in Finnish, Swedish and English from the OpenSpec specs. A page is MDX with `<Ui key>` names from the messages and `<Shot id>` screenshots, with a Playwright capture script beside it, and cites the requirements it describes with hashes. Use when a change alters user-facing behaviour, when `pnpm guide:check` reports stale or uncovered requirements, or when the user asks for a guide page.
---

Kotivalo's user guide is **a script**: MDX pages in Finnish (the root), Swedish (`sv/`) and English (`en/`) and Playwright capture scripts. CI turns it into the site (`ohje.kotivalo.app`, with `hjalp.kotivalo.app` and `guide.kotivalo.app` redirecting to `/sv/` and `/en/`) and takes the screenshots from the real app, so this skill never takes or commits screenshots. The specs are the source of truth: a page never claims what no requirement says.

The machinery is described in `openspec/specs/user-guide/spec.md` and its design in `openspec/changes/archive/2026-11-29-add-user-guide/design.md` and, for the languages, the archived `add-guide-translations/design.md`.

## Commands

- `pnpm guide:check` (`--json` for a machine summary): the pages' requirement hashes against the specs, and the requirements no page covers. Fails on stale, unknown, unquoted or malformed hashes, uncovered, contradictory and reason-less entries, on a `<Ui key>` that the page's language's messages don't have as one fixed text, on a word the term bank lists as `avoid` in the page's language (outside the frontmatter and the `<Ui>`/`<Shot>` tags), and on the pairing: a Finnish page without its `sv/` or `en/` page, a translation without a Finnish page, or a translation citing other requirements than its Finnish page; reports as pending what an active change leaves to do.
- `pnpm guide:hash [spec]`: the frontmatter entries (`spec`, `name`, `hash`) for a spec's requirements, as the check computes them (active changes' texts included).
- `pnpm guide:capture`: builds the app and walks the capture scripts in each language, saving `docs/guide/src/assets/shots/<language>/<id>.png` (gitignored). Run it to look at the screens you write about; `pnpm guide:capture --project=sv` runs one language with its demo project. Read a PNG with the Read tool. Always give it a `GUIDE_DEMO_TAG`: a fresh one for the session's first run (`$(date +%m%d%H%M)`) and the same one for its reruns, because old demo accounts hang on the terms page after a terms change. How long it takes and how to notice a hang: CLAUDE.md, "Commands".
- `GUIDE_STRICT=1 pnpm guide:build`: the site as CI builds it. A missing screenshot, an unknown `<Ui key>` or a malformed `requirements` list fails it. `pnpm guide:dev` serves it.

## Arguments

`/generate-user-guides [scope] [--check]`

- **scope** (optional): a spec, a requirement name or a page. Omitted: the delta, from `pnpm guide:check --json`.
- **--check**: report only. Run `pnpm guide:check`, triage, write nothing.

## What to do

1. **Find the work.** Run `pnpm guide:check --json`.
   - `stale`: a cited requirement changed. Reread the requirement, then rewrite what the page says about it.
   - `uncovered`: no page cites it and `docs/guide/not-in-guide.json` doesn't list it. Add it to a page, or list it with a reason if a user can't act on it (a limit, an access check, logging, a migration).
   - `pending`: an active change adds a requirement no page covers, or renames, removes or modifies one a page cites (the report names the hash to cite). Update the pages in the change's own commits: the archive commit fails if any is left.
   - **A clean delta is not "done".** It only covers requirements a page already cites; a new feature is `uncovered` or `pending`. Say which you triaged.
2. **Write the page in all three languages and its capture script together.**
   - Page: `docs/guide/src/content/docs/<slug>.mdx`, from `templates/page.mdx`, then `sv/<slug>.mdx` and `en/<slug>.mdx` with the same file name, sections, `requirements`, `<Ui>` keys and `<Shot>` ids (imports one folder deeper, `alt` texts and prose translated, links to `/sv/…` and `/en/…`). Update all three in the same commit: a reworded requirement makes all three stale. Write the Finnish first; task-oriented, one page per task (see the table in design.md, decision 9). A new page also goes in the sidebar, `docs/guide/lib/sidebar.ts`, under its topic, with its Swedish and English group label if the group is new, and in the front page's list (`index.mdx` and its translations); a unit test fails while the sidebar and the pages differ.
   - Script: `docs/guide/capture/<slug>.capture.ts`, one file per page. It runs once per language as Annika (the project gives her signed-in state; Oskari's is `authFiles(language()).oskari` from `capture/paths.ts`), walks the page's steps with the helpers in `e2e/support/` or its own locators, finding every control by its message with `ui('<key>')` and typing dates with `typedDate()` (`capture/ui.ts`), never by Finnish text, and saves each screenshot once with `await shot(page, '<id>')`. An id is unique across all scripts.
   - A page that deletes, ends or archives something does it to data of its own (a flat or tenancy the script adds), never to the demo data other pages show.
3. **Cite the requirements.** Put each in the page's frontmatter `requirements` with the hash from `pnpm guide:hash <spec>`. Never write a hash by hand.
4. **Use the app's words.** Name buttons, fields, headings and menus with `<Ui key="message_key" />`; find the key in `messages/fi.json`. In Swedish and English, domain words come from the term bank (`i18n/terms.json`: `sv.term`, `en.term`, never an `avoid` word); a word the page needs that the bank lacks goes through the `translate` skill. Tax terms marked `showOriginal` get the Finnish original in brackets, as the app shows them. A message with a variable or plural forms can't be a `<Ui>`; write the name out or use a similar fixed message.
5. **Check.** `pnpm guide:check`, then capture only the pages whose capture script you wrote or changed (`pnpm guide:capture docs/guide/capture/<slug>.capture.ts`); look at the Swedish and English screenshots of those too. The `guide` workflow captures every page and runs `GUIDE_STRICT=1 pnpm guide:build` in CI; run the strict build locally only after a full capture, since it fails on any missing screenshot. Look at the screenshots you wrote about; an empty or odd screen is a fault in the script or the demo data.
6. **Commit** with the change's code: `docs(guide): …`, in the group that alters the behaviour.

## Writing rules

- **Say no date, amount or name that depends on the day or the demo data.** The demo data is relative to today and changes between runs.
- **Describe what a requirement says, not more.** If the UI does something no requirement states, say nothing or raise the gap.
- **Short and in order.** Numbered steps for a task, a sentence for what happens after, a screenshot where seeing helps.
- **Fictional names only** in anything the capture types: the demo people, addresses and Business ID are not real.
- **The same page in three languages.** A translation says what the Finnish page says, no more and no less; the `term-critic` agent reviews a diff of translated pages for how they use the terms.

## Leaving requirements out

`docs/guide/not-in-guide.json` is `[{ "spec", "name", "reason" }]`. A reason says why a user can't act on it. A requirement may not be both cited and listed. When in doubt, cite it: an undocumented user-facing behaviour is the worse mistake.
