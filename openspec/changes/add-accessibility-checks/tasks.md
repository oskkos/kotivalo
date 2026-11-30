## 1. Form field boundaries at 3:1 in both schemes

- [x] 1.1 `src/theme/tokens.ts`: rename `colors.inputBorder` to `controlBorder` (`#E6D8C2`), add `colors.fieldBorder` (`#998872`), set `colors.switchTrack` to `#9484A3`. In `darkColors`, replace `inputBorder` with `fieldBorder` and `controlBorder` (both `#8E7BA6`), and set `switchTrack` to `#7E6A96`. Update the comments.
- [x] 1.2 `src/theme/theme.ts` and `roles.ts`: the palette role `line.input` becomes `line.control`, plus a new `line.field` in both schemes. `MuiOutlinedInput` uses `line.field`; `MuiButton.outlined` and `MuiChip.outlined` use `line.control`. Update the palette augmentation and `roles.test.ts`.
- [x] 1.3 Components: `CodeField.tsx` uses `roles.line.field`; `PropertyList.tsx` and `FlatTaxPage.tsx` use `roles.line.control`; `server/email/layout.ts` uses `colors.controlBorder`.
- [x] 1.4 `theme.test.ts`, describe "Contrast in both colour schemes": add "Light form field boundaries reach 3:1" and "The switch's off track reaches 3:1 in both schemes"; the dark boundary tests read `darkColors.fieldBorder`.
- [x] 1.5 CLAUDE.md "UI and theme": the role list gets `line.field` / `control` instead of `input`, and form field boundaries are 3:1 in both schemes. CONCEPT.md §6: tick the input border question and say what was chosen.
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/theme src/server/email src/features/authentication`, and `pnpm test:e2e e2e/appearance.spec.ts e2e/sign-in.spec.ts`. Look at a light form (the new flat form) and the sign-in code step in the browser: the field borders are visibly darker, and buttons and chips are unchanged.

## 2. The axe helper and what fails the check

- [ ] 2.1 Add `@axe-core/playwright` as a dev dependency (`pnpm add -D -w`).
- [ ] 2.2 `e2e/support/axe.ts`:
  - `byImpact(violations)` returns `{ blocking, reported }`, with serious and critical in `blocking`
  - `analyzeAccessibility(page)` runs `AxeBuilder` with the default rules and returns `byImpact` of the result
  - `checkAccessibility(page, testInfo, label)` attaches `reported` as JSON (`axe <label>`) and asserts `blocking` empty with `expect.soft`; the message names each rule, its help text and up to three targets
- [ ] 2.3 `e2e/accessibility.spec.ts`, describe "Which axe findings fail the check", on pages made with `page.setContent()`:
  - "An unnamed button fails the check": `analyzeAccessibility` gives a blocking `button-name`
  - "A skipped heading level is only reported": `checkAccessibility` passes, and the test's attachments include one that names `heading-order`
- [ ] 2.4 CLAUDE.md: add `axe.ts` (`checkAccessibility`) to the list of e2e helpers.
- [ ] 2.5 `docs/guide/not-in-guide.json`: add both `accessibility` requirements, with the reason "A check of the app's own pages in CI; nothing for a user to do". Run `pnpm guide:check`; if it refuses entries for requirements not yet in the main specs, move this task to the archive group.
- [ ] 2.6 Run `pnpm lint`, `pnpm typecheck`, `pnpm test:e2e e2e/accessibility.spec.ts` and `pnpm check:traceability`.

## 3. axe scans of the pages in both schemes

- [ ] 3.1 `e2e/accessibility.spec.ts`, describe "Automated accessibility check of the pages". Each test runs its walk once with `emulateMedia({ colorScheme: 'light' })` and once with `'dark'`, signs in its own account and builds its data with the e2e helpers:
  - "The signed-out pages pass axe": sign-in (email step, code step), `/welcome` for a new account, `/offline`
  - "The flats pages pass axe": empty list, list with a flat, new flat form, details, edit form, sharing page, archive dialog open
  - "The tenancy pages pass axe": Tenancy page with a running tenancy, new tenant form, end form, a fee form, the rent change form, an ended tenancy's deposit return form, the record payment dialog open
  - "The money pages pass axe": entries list with an expense, new entry form, entry details, rent payments page, a month's payments, charge amounts, charges by month, usage charges page, new usage charge form, documents page, new document form
  - "The tax and account pages pass axe": year summary, the _Kenen luvut_ sheet open, form 7H page, account page
- [ ] 3.2 Fix any serious or critical finding in the components, each with the fix in this commit. If a fix is more than a few lines, or it changes what a user sees, stop and ask before going on.
- [ ] 3.3 Run `pnpm lint`, `pnpm typecheck`, `pnpm test:e2e e2e/accessibility.spec.ts` (note its run time in the PR description) and `pnpm check:traceability`.

## 4. The manual check once per milestone

- [ ] 4.1 `.github/ISSUE_TEMPLATE/accessibility-check.md`: the flows from design.md, each with the keyboard only, TalkBack (Android Chrome) and VoiceOver (iOS Safari), with checkboxes for focus order, a visible focus, names read aloud, focus inside dialogs and back after them, and errors announced. Add the label `accessibility`.
- [ ] 4.2 README: a short "Accessibility" section that names the contrast tests, the axe check (`pnpm test:e2e e2e/accessibility.spec.ts`), what axe can't find, and the template to open when a milestone closes.
- [ ] 4.3 Open an issue for the segmented choice's selected state (colour alone, 1.5:1 yellow on sand), labelled `accessibility`, and link it from the PR.

## 5. Full checks, review and archive

- [ ] 5.1 Run `pnpm test`, `pnpm test:e2e`, `pnpm check:traceability` and `pnpm guide:check`; all pass.
- [ ] 5.2 Run the `pr-review` skill and fix its findings.
- [ ] 5.3 `openspec archive add-accessibility-checks` as the PR's last commit (`docs(openspec): archive add-accessibility-checks`).
