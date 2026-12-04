## 1. UI names, screenshots and the sidebar by language

- [x] 1.1 `Ui.astro`: import `fi.json`, `sv.json` and `en.json` and pick the page's language, keeping the Finnish fallback (design.md, decision 4). `Shot.astro`: the placeholder text from a map by language.
- [x] 1.2 `lib/sidebar.ts`: Swedish and English labels for each group and the front page, given to Starlight as `translations`. `lib/sidebar.test.ts` checks that every language folder that exists has the pages the sidebar lists.
- [x] 1.3 Vitest:
  - in `lib/ui-text.test.ts`, describe "UI names in the guide come from the messages": "A button name in Swedish and English"
  - in `lib/sidebar.test.ts`, describe "The guide in Swedish and English": "The sidebar in Swedish"
  - in `lib/shots.test.ts`, describe "Screenshots in the guide": "A screenshot in Swedish"
- [x] 1.4 `pnpm guide:build` passes locally with the Finnish pages alone.

## 2. The drift check in every language

- [x] 2.1 `scripts/guide/check.ts` and `scripts/check-guide.ts`: read the pages of every language folder (`sv/`, `en/` and the root). Check each page's citations and its `<Ui>` keys against the messages of its own language. Reports name the page with its folder.
- [x] 2.2 The avoided-words check (decision 3): strip the frontmatter, `import` lines and `<Ui>`/`<Shot>` tags. Then match each term's `avoid` patterns for the page's language with the term bank's `wordPattern()` from `scripts/terms/`. Report the page, the word and the term to use.
- [x] 2.3 Vitest in `scripts/guide/check.test.ts`:
  - describe "Guide pages cite their requirements": "A stale translation"
  - describe "Avoided words in the guide": "An avoided Swedish word", "An avoided word in another language", "An avoided English word with its exception"
  - the existing "An unknown key in the drift check" keeps passing
- [x] 2.4 List the three requirements this change adds to `user-guide` in `docs/guide/not-in-guide.json`, with the same kind of reason as the spec's other requirements (they are about the guide itself). If the check refuses a listing of a requirement that only an active change has, do this in the archive commit instead. `pnpm guide:check` passes.

## 3. The redirect Worker

- [x] 3.1 `docs/guide/lib/redirect.ts`: the pure `redirectTarget(url)`, which keeps the path and query, gives `null` for any other host and uses 302 (decision 7). Its entry `docs/guide/redirect/worker.ts` uses plain `Request`/`Response` types and no bindings.
- [x] 3.2 `docs/guide/wrangler.redirect.jsonc`: the Worker `kotivalo-guide-redirect`, the custom domains `guide.kotivalo.app` and `hjalp.kotivalo.app`, and `workers_dev: false`. ESLint and `tsc` cover the new files.
- [x] 3.3 `.github/workflows/guide.yml`: the deploy job also runs `wrangler deploy --config docs/guide/wrangler.redirect.jsonc` after the site.
- [x] 3.4 Vitest in `docs/guide/lib/redirect.test.ts`, describe "Guide addresses in Swedish and English": "The English address", "The Swedish address with a page", "Another host".
- [x] 3.5 README and CLAUDE.md: the two addresses and the redirect Worker, next to `ohje.kotivalo.app`.

## 4. Capture scripts find controls by message key

- [ ] 4.1 `capture/fi.ts` becomes `capture/ui.ts` (decision 6):
  - `ui(key, params?)`: the text in the running project's language, from Paraglide's compiled message with `{ locale }`
  - `typedDate(year, month, day)`: the date as the language's forms take it
  - `fillInFlat`, `addFlat`, `flatId`, `demoFlatId`
- [ ] 4.2 Replace the Finnish literals in every `capture/*.capture.ts` and `manifest.screens.ts` with `ui('<key>')`. The scripts' own typed data (names, addresses) stays.
- [ ] 4.3 `pnpm guide:capture` gives the same Finnish screenshots as before, and `pnpm screenshots:generate` still works.

## 5. Swedish and English capture projects

- [ ] 5.1 `capture/demo.setup.ts`, `demo.ts`, `paths.ts`: a demo account pair per language (decision 5). Each pair is filled with the English e2e helpers and switched to its language, with addresses carrying the language and the states in `.auth/<language>/`. `filled.json` stays per address, and `GUIDE_DEMO_TAG` still gives fresh accounts.
- [ ] 5.2 `playwright.config.ts`: projects `demo-fi`, `demo-sv`, `demo-en`, and `fi`, `sv`, `en`, each language depending on its own demo project. `playwright.manifest.config.ts` depends on `demo-fi` only.
- [ ] 5.3 The `guide` workflow: timeout 45 minutes.
- [ ] 5.4 `pnpm guide:capture` saves `fi/`, `sv/` and `en/` screenshots with the same ids. CLAUDE.md's `pnpm guide:capture` entry says it runs in three languages. The `guide-capture-gotchas` memory is checked for anything the change invalidates.

## 6. Swedish pages: Allmänt (general)

- [ ] 6.1 `sv/index.mdx`, `sv/aloitus.mdx`, `sv/tietosuoja.mdx`, translated from the Finnish pages with the term bank's Swedish terms (decision 3). The same requirements and hashes as the Finnish pages, the same `<Ui>` keys and `<Shot>` ids, the `alt` texts in Swedish. A term missing from the bank goes through the `translate` skill.
- [ ] 6.2 `pnpm guide:check` and, after `pnpm guide:capture`, `GUIDE_STRICT=1 pnpm guide:build` pass.

## 7. Swedish pages: flats

- [ ] 7.1 `sv/asunnot.mdx`, `sv/jakaminen.mdx`, `sv/omistusosuudet.mdx`, as in 6.1.
- [ ] 7.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 8. Swedish pages: costs and papers

- [ ] 8.1 `sv/vastikkeet.mdx`, `sv/kayttomaksut.mdx`, `sv/tulot-ja-menot.mdx`, `sv/dokumentit.mdx`, as in 6.1.
- [ ] 8.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 9. Swedish pages: tenants

- [ ] 9.1 `sv/vuokralainen.mdx`, `sv/vuokrasuhteen-paattyminen.mdx`, `sv/vakuus.mdx`, `sv/vuokranmaksut.mdx`, as in 6.1.
- [ ] 9.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 10. Swedish pages: taxes

- [ ] 10.1 `sv/vuosiyhteenveto.mdx`, `sv/lomake-7h.mdx`, as in 6.1. The form 7H terms in Swedish with the Finnish original in brackets, as the app shows them (`showOriginal` terms).
- [ ] 10.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 11. English pages: general

- [ ] 11.1 `en/index.mdx`, `en/aloitus.mdx`, `en/tietosuoja.mdx`, translated from the Finnish pages with the term bank's English terms (a flat, not an apartment), otherwise as in 6.1.
- [ ] 11.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 12. English pages: flats

- [ ] 12.1 `en/asunnot.mdx`, `en/jakaminen.mdx`, `en/omistusosuudet.mdx`, as in 11.1.
- [ ] 12.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 13. English pages: costs and papers

- [ ] 13.1 `en/vastikkeet.mdx`, `en/kayttomaksut.mdx`, `en/tulot-ja-menot.mdx`, `en/dokumentit.mdx`, as in 11.1.
- [ ] 13.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 14. English pages: tenants

- [ ] 14.1 `en/vuokralainen.mdx`, `en/vuokrasuhteen-paattyminen.mdx`, `en/vakuus.mdx`, `en/vuokranmaksut.mdx`, as in 11.1.
- [ ] 14.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 15. English pages: taxes

- [ ] 15.1 `en/vuosiyhteenveto.mdx`, `en/lomake-7h.mdx`, as in 11.1, with the Finnish originals in brackets as in 10.1.
- [ ] 15.2 `pnpm guide:check` and `GUIDE_STRICT=1 pnpm guide:build` pass.

## 16. Every page in every language

- [ ] 16.1 `scripts/guide/check.ts`: the pairing check (decision 2, "The guide in Swedish and English"), covering:
  - a Finnish page without its `sv/` or `en/` page
  - a translation without a Finnish page
  - different cited requirements, naming each side's extra ones
- [ ] 16.2 Vitest in `scripts/guide/check.test.ts`, describe "The guide in Swedish and English": "A missing translation", "A translation without a Finnish page", "A translation citing other requirements".
- [ ] 16.3 `.claude/skills/generate-user-guides/`: write and update a page in all three languages, translate with the term bank and the `translate` skill, cite the same requirements, and run the capture in every language. CLAUDE.md's `pnpm guide:check` entry names the pairing and avoided-words checks.
- [ ] 16.4 `pnpm guide:check` passes with every page in three languages.

## 17. Review and archive

- [ ] 17.1 The diff of `docs/guide/src/content/docs/sv/` and `en/` to the `term-critic` agent. Its findings fixed in their own commits.
- [ ] 17.2 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:traceability`, `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build` pass. The built site is checked by hand: the language menu moves between the versions of a page, and the screenshots and UI names are in the page's language.
- [ ] 17.3 The `pr-review` skill on the PR.
- [ ] 17.4 `openspec archive add-guide-translations` as the PR's last commit. Afterwards, update the user-guide citations to the archived text if `pnpm guide:check` asks.
