## Why

Kotivalo checks its text contrast in both colour schemes, but nothing else about accessibility (#87). The light scheme's form field border (`#E6D8C2`) is 1.4:1 on a white card, well below WCAG 2.2's 3:1 for the boundary of a form field (1.4.11, open in CONCEPT.md §6). And no automated check catches a missing label, a broken heading order or an unnamed button before it reaches production.

A trial run of axe on 18 pages (sign-in, the flats list, a flat's details, the main forms, the year summary, the account page) found no violations in either scheme. That makes now the cheap moment to add the check: it starts green and keeps new pages from regressing. axe does not check non-text contrast, so the border has to be fixed and tested separately, which is why it missed the border.

## What Changes

- **Form field boundaries reach 3:1 in both schemes:**
  - A new palette role `line.field` for the boundaries of form fields: the outlined text input and the sign-in code boxes. Light `#998872` (3.43:1 on white, 3.23:1 on cream), dark `#8E7BA6` (the dark scheme's value today).
  - The role `line.input` is renamed `line.control` and keeps its colours (`#E6D8C2` light, `#8E7BA6` dark). Outlined buttons, outlined chips, the round icon buttons and the email's code box and footer rule use it. WCAG doesn't ask 3:1 of them, because their text or icon identifies them, so they keep their softer look.
  - The switch's off track goes from `#D9CCE3` (1.5:1 on white) to `#9484A3` in the light scheme and from `#55406F` (1.8:1 on the card) to `#7E6A96` in the dark one. No page shows a switch today, but the theme styles one, so the next form that adds one starts at 3:1.
  - `theme.test.ts` checks these boundary pairs in both schemes, as it already does for the dark field border.
- **axe in Playwright** (`@axe-core/playwright`): one e2e spec scans the main pages, forms and a few open dialogs in the light and the dark scheme, with axe's default rules (WCAG 2.x A and AA, and its best practices). A serious or critical violation fails the test. Moderate and minor ones are attached to the test's report and don't fail it.
- **A manual check once per milestone:** an issue template with a keyboard and screen reader checklist (TalkBack on Android, VoiceOver on iOS) for the main flows, opened when a milestone closes. It is a process, not code, so it has no spec requirement.
- CONCEPT.md §6: the input border question is closed.

Not in this change: the segmented choice (`ChoiceField`) shows the selected option by colour alone (yellow on the sand track, 1.5:1). Fixing that needs a design decision (a second cue on the selected option), so it gets its own issue.

## Capabilities

### New Capabilities

- `accessibility`: the automated axe check of the main pages, forms and dialogs in both colour schemes, and what fails it.

### Modified Capabilities

- `appearance`: "Contrast in both colour schemes" also requires 3:1 for form field boundaries and the switch's off track in the light scheme, not only in the dark one.

## Impact

- **Tables:** none.
- **UI screens:** every form with a text field (the field border gets darker in the light scheme) and the sign-in code step (the code boxes). No Design canvas screen changes: the canvas draws the old border, and this change departs from it on purpose (CONCEPT.md §6 asked for a darker border). Outlined buttons, chips and icon buttons look the same.
- **Code:**
  - `src/theme/tokens.ts`, `theme.ts`, `roles.ts`, `theme.test.ts`, `roles.test.ts`
  - `features/authentication/CodeField.tsx`, `features/properties/PropertyList.tsx`, `features/year-summary/FlatTaxPage.tsx` (role names)
  - `src/server/email/layout.ts` (token name)
  - a new `e2e/accessibility.spec.ts` with a helper in `e2e/support/axe.ts`
  - `.github/ISSUE_TEMPLATE/accessibility-check.md`
  - CLAUDE.md ("UI and theme", the e2e helpers), README (the manual check), CONCEPT.md §6
- **Dependencies:** `@axe-core/playwright` (dev only, MPL-2.0), in the group that first uses it.
- **CI:** the `e2e` job runs the new spec with the others. The trial took about 30 s per scheme on one worker.
- **User guide:** no page changes. The new requirement goes into `docs/guide/not-in-guide.json`, and the guide's screenshots pick up the new border when CI captures them.
- **Related:** #154 (dark theme, which set the dark field border), #109 (UI polish).
