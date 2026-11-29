## 1. Taking the screenshots

- [x] 1.1 `docs/guide/capture/base-config.ts`: the `webServer`, the phone `use` options and the `demo` project, shared. `docs/guide/playwright.config.ts` rebuilt on it; `pnpm guide:capture` behaves as before.
- [x] 1.2 `docs/guide/playwright.manifest.config.ts` with the `demo` and `manifest` projects, no global setup (design.md, decision 2).
- [x] 1.3 `docs/guide/capture/manifest.screens.ts`: the five screenshots of decision 3 into `public/screenshots/`.
- [x] 1.4 Root script `screenshots:generate`. Run it and commit the PNGs. CLAUDE.md: the command, when to run it, and the installable app bullet.

## 2. The manifest

- [x] 2.1 `public/manifest.webmanifest`: `description`, `lang` and the five screenshots with `sizes`, `type`, `form_factor` and `label` (decision 4).
- [x] 2.2 Vitest in `src/manifest.test.ts`: describe "Screenshots and a description for the install dialog": "A screenshot's size matches the manifest", and the form factors, labels and Chrome's limits.
- [x] 2.3 Playwright in `e2e/install.spec.ts`: the same describe: "The manifest describes the app" and "The screenshots load".

## 3. Left out of the user guide

- [x] 3.1 `docs/guide/not-in-guide.json`: `installable-app` "Screenshots and a description for the install dialog", with the reason that the browser shows them and the user does nothing with them; the guide's install steps don't change.
- [x] 3.2 `pnpm guide:check` passes.

## 4. Verification and archive

- [ ] 4.1 The full `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability`.
- [ ] 4.2 The `pr-review` skill, and its findings handled.
- [ ] 4.3 `openspec archive add-manifest-screenshots` as the PR's last commit.
- [ ] 4.4 After the merge: the user checks Chrome's install dialog on a phone and on a computer, and DevTools' Application → Manifest shows no screenshot warning.
