## Why

The user guide (`docs/guide/`, `ohje.kotivalo.app`) is in Finnish only, while the app is in Finnish, Swedish and English (#179). A Swedish or English user who opens _Help and support_ on the account page already lands on `ohje.kotivalo.app/sv/` or `/en/`, where Starlight shows the Finnish pages as a fallback. The site's locales, the language folders of the screenshots and the account page's link are ready; the pages, the capture and the checks are not.

## What Changes

- Every guide page gets a Swedish (`sv/`) and an English (`en/`) version with the same slug, the same sections and the same screenshots captured in that language. Domain words follow the term bank (`i18n/terms.json`); the sidebar's group labels and the front page link are translated.
- `<Ui key="…" />` takes the name from `messages/<language>.json` in the page's language (today only `fi.json`), and `<Shot>`'s placeholder text follows the page's language.
- The capture runs in every language: one Playwright project per language (`fi`, `sv`, `en`), each with a demo account pair of its own in that language, and the capture scripts find buttons and fields by the messages of the project's language instead of Finnish text (`capture/fi.ts` becomes language-neutral).
- `pnpm guide:check` covers every language: each page in every language cites its requirements with hashes, a Swedish and an English page cite the same requirements as their Finnish page, every Finnish page has both translations and no translation lacks a Finnish page, `<Ui>` keys are checked against the page's language, and a page uses no word that the term bank lists as avoided in its language.
- Two addresses redirect to the guide in their language: `guide.kotivalo.app` to `ohje.kotivalo.app/en/` and `hjalp.kotivalo.app` to `ohje.kotivalo.app/sv/`, keeping the rest of the path. A small redirect Worker of its own (`kotivalo-guide-redirect`) serves them, deployed by the `guide` workflow; the guide's Worker stays static files only.
- The account page's guide link (`guideUrl()`, support spec "Help and support on the account page") already points to `/sv/` and `/en/` and stays as it is.
- The `generate-user-guides` skill and CLAUDE.md describe writing and updating a page in all three languages.

No tables are added or altered. No app screen changes, so no Design canvas screen applies; the guide's own pages are not on the canvas.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-guide`: the guide is in Finnish, Swedish and English. Citations, UI names and screenshots are per language ("Guide pages cite their requirements", "UI names in the guide come from the messages", "Screenshots in the guide"), and new requirements cover the pages in every language, the term bank's avoided words in the pages, and the redirect addresses `guide.kotivalo.app` and `hjalp.kotivalo.app`.

## Impact

- `docs/guide/src/content/docs/sv/*.mdx` and `en/*.mdx` (new, 16 pages each), `src/components/Ui.astro`, `Shot.astro`, `lib/sidebar.ts` (labels by language), `astro.config.mjs`.
- Capture: `docs/guide/playwright.config.ts`, `capture/base-config.ts`, `demo.setup.ts`, `demo.ts`, `paths.ts`, `fi.ts` (renamed and made language-neutral) and every `*.capture.ts`. The capture's run time roughly triples; the `guide` workflow's timeout grows. `pnpm screenshots:generate` keeps using the Finnish demo accounts.
- The drift check: `scripts/guide/check.ts`, `scripts/check-guide.ts` and their tests; the term bank's avoided words are read with `scripts/terms/`.
- New redirect Worker: a pure `redirectTarget()` with a Vitest test, a thin Worker entry and `docs/guide/wrangler.redirect.jsonc` with the custom domains `guide.kotivalo.app` and `hjalp.kotivalo.app`; the `guide` workflow's deploy job deploys it. Stays on the Workers Free plan (a redirect costs one request).
- Docs: `.claude/skills/generate-user-guides/`, CLAUDE.md, README if it lists the guide's domains.
