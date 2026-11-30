## 1. Breakpoints, widths and the page column

- [x] 1.1 `src/theme/theme.ts`: explicit breakpoints (`sm` 600, `md` 900, `lg` 1200) and a typed `layout` key (`column: { form: 560, page: 720, list: 1040 }`, `sideNav: 104`) with module augmentation of `Theme` and `ThemeOptions`; `MuiDialog` paper `maxWidth: layout.column.form`. Verify: `src/theme/theme.test.ts` checks the widths and breakpoints, `pnpm typecheck`
- [x] 1.2 `src/components/Page.tsx`: `<Page width="form" | "page" | "list">`, the `Stack` with `minHeight: 100dvh`, `width: 100%`, `maxWidth` from the theme and `mx: auto`. Verify: `Page.test.tsx` renders children and applies each width
- [x] 1.3 CLAUDE.md, "UI and theme": the breakpoints, the column widths and `Page` as every page's root

## 2. Pages in the column and the desktop project

- [x] 2.1 Replace each page's root `<Stack sx={{ minHeight: '100dvh' }}>` (and `EmailStep`'s `Box`) with `Page`:
  - `form`: the forms (`DepositReturnForm` included), `AccountPage`, `EmailStep`, `CodeStep`, `WelcomePage`, `transactions/new.tsx`
  - `page`: the flat's subpages, `YearSummaryPage`, `FlatTaxPage`
  - `list`: `PropertyList` and, for now, `FlatDetailsPage`

  Verify: no `minHeight: '100dvh'` left outside `Page.tsx` (grep); the touched component tests still pass
- [x] 2.2 `BottomNav.tsx`: the items' grid centred with `maxWidth: layout.column.form`. Verify: `BottomNav.test.tsx` still passes
- [x] 2.3 `playwright.config.ts`: the `desktop` project (Chromium, 1280 × 800, `deviceScaleFactor` 1, `testMatch` `wide-screen.spec.ts`), and `testIgnore` of that file in `mobile`; CLAUDE.md, "Commands" and "Tests": the project and how to run it (`pnpm test:e2e --project desktop`)
- [x] 2.4 `e2e/wide-screen.spec.ts` with a `noSideScroll(page)` helper and `boundingBox()` widths. Tests for "The content column on wide screens" (the new flat form, the details page column, sign-in, and the archive dialog opened from the menu), each with `checkAccessibility(page, testInfo, label)`. Verify: `pnpm test:e2e e2e/wide-screen.spec.ts`
- [x] 2.5 A mobile Playwright test for "The phone layout below 600 px" (one-column cards, the bottom bar, no sideways scroll) in `e2e/properties.spec.ts`. Verify: `pnpm test:e2e e2e/properties.spec.ts`; `pnpm check:traceability`

## 3. The flats grid

- [x] 3.1 `PropertyList.tsx`: the cards' `ul` (and the archived section's cards) as a grid, one column below `sm` and `repeat(auto-fill, minmax(300px, 1fr))` from `sm`; the rent summary card in a row from `md`. Verify: `PropertyList.test.tsx` still passes
- [x] 3.2 Playwright tests for "The flats grid on wide screens" in `wide-screen.spec.ts`: three per row at 1280 and two at 820 (`test.use` viewport), comparing the cards' `y` and `x`. Verify: `pnpm test:e2e e2e/wide-screen.spec.ts`

## 4. The side navigation

- [x] 4.1 Move `BottomNav`'s `Icon`, the flats, taxes, account and entry icon paths and the New entry button style into a shared module in `components/`, and use it in `BottomNav`. Verify: `BottomNav.test.tsx` still passes
- [x] 4.2 `components/SideNav.tsx`:
  - a `nav` labelled `m.nav_label()`, `display: { xs: 'none', md: 'flex' }`, sticky, full height, `layout.sideNav` wide
  - the logo (to `/`), New entry, Flats, Taxes and Account, coloured with palette roles only
  - the current section from the path (`/transactions/new`, `/year-summary…`, `/account`, otherwise Flats) as `aria-current="page"`

  `BottomNav` gets `display: { md: 'none' }`. Verify: `SideNav.test.tsx` checks the current item for `/`, `/properties/x/transactions`, `/transactions/new`, `/year-summary/x` and `/account`
- [x] 4.3 `routes/_authed.tsx`: `AuthedLayout` (a flex row of `SideNav` and `<Outlet />`), no `SideNav` on `/welcome`. Verify: the existing mobile e2e suites for navigation, welcome and account still pass
- [x] 4.4 Playwright tests in `wide-screen.spec.ts`:
  - "The side navigation on wide screens": the flats list to the account page, a form with its close button, New entry from the details page, a flat's form 7H page under Taxes, the tablet without it, the welcome page without it; `checkAccessibility` on the year summary
  - "A laptop window has no bottom bar" under "The bottom navigation bar"

  Verify: `pnpm test:e2e e2e/wide-screen.spec.ts e2e/navigation.spec.ts`; `pnpm check:traceability`
- [x] 4.5 The user guide: the pages citing "The bottom navigation bar" (`asunnot.mdx`, `index.mdx`, whichever `pnpm guide:check` names) updated with the `generate-user-guides` skill, mentioning the side navigation on a laptop. Verify: `pnpm guide:check`
- [x] 4.6 CLAUDE.md, "Current state" and "Signed-in pages": the side navigation in the signed-in layout

## 5. The details page's actions panel

- [x] 5.1 Messages `flat_details_pages` (*Asunnon sivut*) and `flat_details_actions` (*Toiminnot*) in fi, sv and en with the translate skill, and the term-critic review of the diff. Verify: `pnpm test src/messages.test.ts scripts/terms`
- [x] 5.2 `features/properties/flat-actions.ts`: `flatActions({ owner, canEnd, archived, … })` returns the visible items in order with their group (`pages`, `actions`, `danger`) and their link or action. The header `Menu` in `FlatDetailsPage.tsx` renders from it. Verify: `flat-actions.test.ts` for an owner with a running tenancy, an owner of a vacant flat, a member and an archived flat; `FlatDetailsPage.test.tsx` still passes
- [x] 5.3 `FlatActionsPanel.tsx`: two cards with `ListItemButton` links and buttons from `flatActions`. `FlatDetailsPage` becomes a wrapping row of the main column (`maxWidth: layout.column.page`) and the panel (`display: { xs: 'none', md: 'flex' }`); the menu button gets `display: { md: 'none' }`. Verify: a component test that the panel renders the items and its archive button opens the archive dialog
- [x] 5.4 Playwright tests in `wide-screen.spec.ts` for "The flat's actions beside its details on wide screens" (owner, member, archiving from the panel, the tablet keeps the menu). The archive dialog test from 2.4 now uses the panel; `checkAccessibility` on the details page with the panel. Verify: `pnpm test:e2e e2e/wide-screen.spec.ts e2e/archive-flat.spec.ts e2e/delete-flat.spec.ts`; `pnpm check:traceability`
- [x] 5.5 The user guide's page on the flat details page, if `pnpm guide:check` or its text needs it, with the `generate-user-guides` skill; `docs/guide/not-in-guide.json` or a citation for "The flat's actions beside its details on wide screens" and the `layout` requirements. Verify: `pnpm guide:check`
- [x] 5.6 CLAUDE.md, "Current state": the actions panel on the details page
- [x] 5.7 The install dialog's screenshots redrawn with `pnpm screenshots:generate` (the desktop one at 1280 × 800 shows the new layout) and committed. Verify: `pnpm test src/manifest.test.ts`

## 6. Checks before the review

- [ ] 6.1 Full suites once: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` (both projects), `pnpm check:traceability` and `pnpm guide:check`, all passing
- [ ] 6.2 Check by hand in both colour schemes at 900 px and 1000 px that the details page panel wraps below the page and nothing scrolls sideways; fix if it does
- [ ] 6.3 Review with the `pr-review` skill, then fix and re-review as it runs

## Workflow follow-up

- `openspec archive wide-screen-layout` as the PR's last commit (`docs(openspec): archive wide-screen-layout`)
- Close issue #74 with the PR
