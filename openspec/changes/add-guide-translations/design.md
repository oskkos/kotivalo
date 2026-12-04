## Context

The guide (`add-user-guide`, archived 2026-11-29) was built ready for more languages:
- `astro.config.mjs` already has the locales `root` (fi), `sv` and `en`, and Starlight falls back to the Finnish page for a missing one.
- `<Shot>` resolves `<language>/<id>.png`, and `shot()` saves under the Playwright project's name.
- The account page's `guideUrl()` already links to `/sv/` and `/en/` (support spec, "Help and support on the account page").

What is Finnish-only:
- `Ui.astro` imports only `messages/fi.json`.
- The capture has one language project, `fi`. The demo project fills in one account pair with the English e2e helpers and switches it to Finnish. The capture scripts find buttons and fields by Finnish text (`capture/fi.ts` and literals such as `'Muuta asukasmäärää'` in each `*.capture.ts`).
- `pnpm guide:check` (`scripts/guide/check.ts`) checks `<Ui>` keys against `fi.json` only and knows nothing of languages.
- The sidebar labels in `lib/sidebar.ts` are Finnish strings.

The user decided (proposal.md): the Swedish address is `hjalp.kotivalo.app`; the redirects are a Worker of their own; every language's page cites its requirements.

## Goals / Non-Goals

**Goals:**
- **The whole guide in Swedish and English:** all 16 pages, with screenshots of the app in that language.
- **Drift is caught in every language:** a changed requirement makes all three pages stale, and a page can't go missing in one language.
- **The app's words in every language:** UI names from that language's messages, domain words from the term bank.
- **Short addresses:** `guide.kotivalo.app` and `hjalp.kotivalo.app`.

**Non-Goals:**
- **Translated URLs:** `/en/vakuus/`, not `/en/deposit/` (decision 1).
- **Picking the language from the browser** on `ohje.kotivalo.app`: the app's link and the short addresses already land on the right language.
- **The manifest screenshots in other languages:** `pnpm screenshots:generate` stays Finnish.
- **A fluent speaker's review** of the Swedish and English pages: as with the messages, it is a later step (`pnpm terms:report` lists the terms still to check).
- **Moving the guide** to its own domain per language: the short addresses only redirect.

## Decisions

### 1. The same file name in every language

`sv/vakuus.mdx` and `en/vakuus.mdx` beside `vakuus.mdx`. Starlight links the versions of a page by their path under the locale, which gives the language menu, the `hreflang` links and the fallback. Translated slugs would need a slug map of our own for all three.

The cost: English and Swedish URLs use Finnish words. Visitors arrive through the app's link, the sidebar and the short addresses, not by typing paths, so the cost is small.

### 2. Each translation cites the same requirements as its Finnish page

The user chose that every page cites (proposal.md). With the same list in all three, the existing per-page hash check makes a reworded requirement stale in all three pages. Updating the Finnish page alone then fails the check until the translations follow.

`guide:check` pairs the pages by path and compares their `(spec, name)` sets. The coverage check ("User-facing requirements covered by the guide") stays as it is: it is met by the Finnish pages, and the translations then cite the same requirements.

### 3. The pages are translated from the Finnish page with the term bank's words

Claude writes each translation from the current Finnish page:
- `<Ui>` and `<Shot>` tags stay as they are; the `alt` texts and the prose are translated.
- A domain word uses the term bank's `sv.term` / `en.term`. A word the page needs that the bank lacks goes through the `translate` skill, so it gets researched, recorded with sources and reviewed by `term-critic`.

The mechanical part is checked by `guide:check`: no word from a term's `avoid` list in the page's language. It uses the term bank's own `wordPattern()` (`scripts/terms/`), so a pattern means the same in messages and pages. Only the prose is checked: frontmatter, `import` lines and `<Ui>`/`<Shot>` tags are stripped first, because UI names are checked with the messages.

Rejected: checking that every Finnish term on a page has its translation on the translated page, as `usage.test.ts` does per message. Messages pair one to one; a page's paragraphs don't, and a sentence-level match would be guesswork.

At the end, the pages' diff goes to `term-critic` for one review of how they use the terms.

### 4. `<Ui>` and the sidebar by language

- `Ui.astro` imports `fi.json`, `sv.json` and `en.json` and picks the page's language. The Finnish fallback for a missing page stays.
- `guide:check` checks each page's keys against the messages of its folder's language.
- `Shot.astro`'s placeholder text comes from a small map by language. It is only seen locally.
- The sidebar keeps one structure. `starlightSidebar()` gives each group's and the front page's label Starlight's `translations: { sv, en }`, with the texts in `lib/sidebar.ts`.
- `lib/sidebar.test.ts` checks that every language's folder has the pages the sidebar lists.

### 5. A demo account pair per language

Each language project (`fi`, `sv`, `en`) gets its own pair, Annika and Jussi, filled in by a demo project of its own (`demo-fi`, `demo-sv`, `demo-en`). Each pair is filled with the same English e2e helpers as today and then switched to its language. The saved states go to `.auth/<language>/annika.json` and `jussi.json`, and the addresses carry the language (`annika-sv…`).

Rejected: one pair, switched from language to language between projects. Several capture scripts add data of their own (a flat for the one-off month, edits), so a later language's flats list would show the earlier languages' additions. The projects would also have to run in a fixed chain.

The demo data's people, addresses and free texts stay the same in every language. The flats are in Finland, and the free texts are already English today under the Finnish app. `pnpm screenshots:generate` depends on `demo-fi` only.

### 6. Capture scripts find controls by message key

`capture/fi.ts` becomes `capture/ui.ts`:
- `ui(key)` returns the message's text in the running project's language (`test.info().project.name`), read from `messages/<language>.json`.
- `typedDate(y, m, d)` returns the date as the language's forms take it: `d.m.yyyy` in fi and sv, `dd/mm/yyyy` in en.
- The flat helpers (`fillInFlat`, `addFlat`, `flatId`) use these.

The capture scripts replace each Finnish literal with `ui('<key>')`. A message with a variable is rendered with Paraglide's compiled function for that locale (`m.key({…}, { locale })`), so no text is built by hand. Typed values such as `48,5` are accepted in every language (`parseDecimal`).

### 7. A redirect Worker of its own

`kotivalo-guide-redirect`, configured by `docs/guide/wrangler.redirect.jsonc`, has the custom domains `guide.kotivalo.app` and `hjalp.kotivalo.app` and `workers_dev: false`. Its entry, `docs/guide/redirect/worker.ts`, calls the pure `redirectTarget(url)` (`docs/guide/lib/redirect.ts`, Vitest) and returns 302 or 404. The `guide` workflow's deploy job deploys it after the site, with the same token.

Why its own Worker:
- **The guide stays free:** the guide's Worker serves static assets without running a script. Adding a script to it for two hosts would run that script for every guide request, or need `run_worker_first` path rules that can't tell hosts apart.
- **In the repository:** Cloudflare Redirect Rules would live only in the dashboard.

Why 302 and not 301: browsers keep a 301 indefinitely. If the English guide ever moves to `guide.kotivalo.app` itself, a cached 301 back to `ohje.kotivalo.app/en/` would get in the way. The cost of a 302 is one Worker request per visit, which is negligible on the free plan.

The path and query are kept, so `guide.kotivalo.app/vakuus/` opens the English deposit page (decision 1 keeps the paths equal).

### 8. Commit order and when the checks turn on

Translations land topic by topic, one language per commit, so each commit stays reviewable. Until the last page lands, a missing translation must not fail CI, so the pairing check ("The guide in Swedish and English") is the last group to turn on. Starlight's fallback serves Finnish in the meantime.

The other checks (citations, `<Ui>` keys and avoided words per language) apply from the start to every page that exists.

## Risks / Trade-offs

- **[Capture time triples]** (three fills and three walks) → raise the `guide` job's timeout to 45 minutes. If it gets too slow, the languages can become a matrix later, with the screenshots merged before the build.
- **[A message change fails the capture in one language only]** (a Swedish label renamed) → the capture already fails loudly in the `guide` workflow, and the scripts use keys, so a rename breaks only where a key disappears, and `guide:check` catches that too.
- **[Translation quality]** (Claude's Swedish and English with no fluent review yet) → domain words come from the term bank with sources, avoided words are checked, and `term-critic` reviews the diff. A fluent speaker's review stays open, as for the messages.
- **[Three pages to update for every reworded requirement]** → intended: that is how a translation stays current. The `generate-user-guides` skill updates all three in one go.
- **[Custom domain creation]** (`wrangler deploy` creates `guide.kotivalo.app` and `hjalp.kotivalo.app` on the first deploy, as it did for `ohje`) → same token and zone as the guide's Worker. If the token lacks the right, the deploy fails visibly and the domains are added once by hand.

## Migration Plan

Nothing to migrate: no data, no app change. On the merge, the `guide` workflow deploys the site with `/sv/` and `/en/` pages and the redirect Worker. Rollback: revert the PR; delete the `kotivalo-guide-redirect` Worker and its two domains in the dashboard if the redirects should go too.

## Open Questions

None.
