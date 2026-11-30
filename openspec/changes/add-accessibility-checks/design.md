## Context

- **Contrast:** `src/theme/theme.test.ts` checks text pairs in both schemes and the dark form field border. The light border `colors.inputBorder` (`#E6D8C2`) feeds the palette role `line.input`, and that one role is used by several things:
  - the outlined text input (`MuiOutlinedInput`'s notched outline)
  - outlined buttons (`MuiButton.outlined`) and outlined chips (`MuiChip.outlined`)
  - the round icon buttons on the flats list (+) and the form 7H page (copy)
  - the sign-in code boxes (`CodeField.tsx`)
  - the email's code box and footer rule (`server/email/layout.ts`, through `colors.inputBorder`)
- **The switch:** `MuiSwitch` is styled in the theme with `line.switchTrack` (`#D9CCE3` light, `#55406F` dark), but no page renders a switch today.
- **Checkboxes and radios** (tenancy form, ownership change form, the _Kenen luvut_ sheet) use MUI's default unchecked colour, `text.secondary`, which already passes 4.5:1.
- **Accessibility tests:** none beyond the contrast unit tests. A throwaway axe run (`@axe-core/playwright` 4.14, default rules) over 18 pages in both schemes found 0 violations. Some results came back as "incomplete" (axe couldn't decide, typically colour contrast over layered backgrounds); those need a person and are not failures.

## Goals / Non-Goals

**Goals:**

- Form field boundaries at 3:1 in both schemes, with unit tests that keep them there.
- An axe scan of the main pages, forms and dialogs in both schemes that blocks CI on serious and critical findings.
- A repeatable manual keyboard and screen reader check.

**Non-Goals:**

- The segmented choice's selected state (colour only, 1.5:1). It needs a design decision, so it gets its own issue.
- Fixing axe's "incomplete" results or the moderate and minor findings. They are reported, not required.
- Scanning every route. Pages left out (the financing charge forms, the treatment form, document and usage charge edit forms) share their components with scanned ones.
- Desktop layouts (#74). The scan runs at the phone size only, like the rest of e2e.

## Decisions

### Split the role: `line.field` for form fields, `line.control` for the rest

The role `line.input` becomes two roles:

| Role           | Used by                                                       | Light                 | Dark      |
| -------------- | ------------------------------------------------------------- | --------------------- | --------- |
| `line.field`   | outlined text input, sign-in code boxes                       | `#998872` (new)       | `#8E7BA6` |
| `line.control` | outlined buttons and chips, the round icon buttons, the email | `#E6D8C2` (unchanged) | `#8E7BA6` |

Tokens: `colors.inputBorder` is renamed `controlBorder`, and `colors.fieldBorder` is added. In `darkColors`, `inputBorder` becomes `fieldBorder` and `controlBorder`, both with today's value.

- **Why split:** WCAG 1.4.11 asks 3:1 of what identifies a component. A text field is identified by its border. A button or a chip is identified by its text or icon. Darkening every outline would make buttons and chips noticeably heavier for no accessibility gain. The user chose to keep them soft.
- **Why rename `line.input`:** keeping the name `input` for buttons and chips while the inputs move to another role would mislead the next reader. There are 4 uses outside the theme, so the rename is small.
- **Why `#998872`:** a darker shade of the same warm beige, so the forms keep their look. It gives 3.43:1 on white and 3.23:1 on cream. Lavender greys (`#9484A3`) were considered; the user chose the warm one.
- **The email** stays on `controlBorder`, the old soft colour: its code box and rule are decoration, not form fields, and emails stay light.

### The switch's off track

`line.switchTrack` becomes `#9484A3` in the light scheme (3.45:1 on white, 3.24:1 on cream) and `#7E6A96` in the dark one (3.31:1 on the card, 3.84:1 on the page, the same value as `line.dashed`).

- A lavender grey rather than the field beige, because the switch's on track is plum and the off track was lavender.
- No page shows a switch yet. Fixing the theme now costs two values and a test, so the first switch starts compliant.

### Tests for the boundaries

`theme.test.ts`, describe "Contrast in both colour schemes":

- "Light form field boundaries reach 3:1": `colors.fieldBorder` on `colors.white` and `colors.cream`.
- "The switch's off track reaches 3:1 in both schemes": the four pairs.

The existing "Dark form field boundaries reach 3:1" reads `darkColors.fieldBorder`.

### The axe check in Playwright

- **Helper** `e2e/support/axe.ts`:
  - `checkAccessibility(page, testInfo, label)` waits for hydration, runs `new AxeBuilder({ page }).analyze()` with the default rules, then sorts the violations by impact with a pure function `byImpact(violations)` into `blocking` (serious, critical) and `reported` (moderate, minor, or no impact).
  - `reported` findings go into a `testInfo.attach('axe <label>', …)` JSON attachment.
  - `blocking` findings are asserted empty with `expect.soft(…, label).toEqual([])`, so one test run lists every failing page and not just the first. The assertion message gives the rule id, its help text and the first three targets of each finding.
- **Both schemes:** each test runs its walk twice, with `page.emulateMedia({ colorScheme })` set to `light`, then `dark`. The user's appearance stays `system`, so the device setting decides. This is the same mechanism `e2e/appearance.spec.ts` uses.
- **Spec** `e2e/accessibility.spec.ts`:
  - `test.describe('Automated accessibility check of the pages')` with one test per scenario. Each test signs in its own account and builds its data with the existing helpers (`addFlat`, `addTenant`, `logEntry`, `recordPayment`, `addEndedTenancy`, `addUsageCharge`, `addDocument`). Each test is independent, so the five run in parallel.
  - Dialogs and sheets (the archive dialog, the record payment dialog, the _Kenen luvut_ sheet) are scanned while they are open, then closed.
- **"Which axe findings fail the check"** is tested in the same file, against a page made with `page.setContent()`, with no app and no sign-in:
  - an unnamed button, which must produce a blocking `button-name`
  - an `h1` followed by an `h3` inside `<main>`, with `lang` and a `<title>`, which gives only `heading-order` (moderate)

  These tests go through `checkAccessibility`'s sorting (`byImpact`), with the assertion step skipped in the failing case: `analyzeAccessibility` returns `{ blocking, reported }` and `checkAccessibility` asserts on it.
- **Default rules, not WCAG tags only:** the trial ran the defaults (WCAG 2.x A and AA plus best practices) with no violations, so the stricter set costs nothing. It also makes the "only reported" scenario testable: most moderate rules are best practices.
- **No exclusions** at the start. If a third-party widget ever needs one, it goes in the helper with a comment that names the rule and the reason.

### The manual check

- **The checklist:** `.github/ISSUE_TEMPLATE/accessibility-check.md`. When a milestone closes, someone opens an issue from it. It lists the flows to walk:
  - sign in, add a flat, add a tenant, record a payment, log an entry with a receipt, read the year summary and copy a value, change the language and the appearance
  - each with the keyboard only (desktop browser), with TalkBack (Android Chrome) and with VoiceOver (iOS Safari)
  - the things to look for: focus order, a visible focus, names read aloud, dialogs trapping focus and returning it, error messages announced
- **Where it's mentioned:** the README gets a short "Accessibility" section that names both the automated check and the template.
- **No spec requirement:** it is a process, and the traceability check couldn't test it.

## Risks / Trade-offs

- **[Run time]** About 30 s per scheme for 18 pages on one worker; the full set is about 35 pages. The five tests run in parallel with the rest of e2e. → Acceptable. If CI time grows noticeably, scan the dark scheme only on the pages whose colours differ, since axe's rules apart from contrast don't depend on the scheme.
- **[axe updates]** A Renovate minor update of `axe-core` can add rules that flag existing pages. → The weekly Renovate PR runs e2e, so a new finding blocks that PR, not `develop`. Fix it there or pin.
- **[False confidence]** axe finds roughly a third to a half of WCAG issues. It misses non-text contrast, focus order and how a screen reader reads the page. → The boundary unit tests cover non-text contrast and the manual check covers the rest. The README says so.
- **[Look]** The darker field border is a visible change on every form, and it departs from the Design canvas. → It was CONCEPT.md §6's open question, and the user chose the colour. The canvas can be updated later; it isn't the source of truth.
- **[Flaky scans]** Scanning during a transition (a dialog opening, a MUI ripple) can report transient contrast. → Scan after `waitForHydration` and after the dialog's heading is visible. Playwright's own retries in CI absorb the rest.
