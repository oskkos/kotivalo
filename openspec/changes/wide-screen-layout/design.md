## Context

Every page component builds its own root, `<Stack sx={{ minHeight: '100dvh' }}>`. There are 33 of them in `features/` and `routes/_authed/transactions/new.tsx`. None has a maximum width, so on a laptop the content, the sticky save bars and the bottom bar span the whole window. The theme (`src/theme/theme.ts`) uses MUI's default breakpoints but defines no widths.

`BottomNav` is rendered by the flats list and the account page themselves. The flat details page has a menu (`Menu` with `MenuLink` items) in its header. Playwright has one project, `mobile` (390 × 844).

The wide-screen look was decided on the Design canvas, on the row *Leveä näyttö (#74)* (proposal.md, Impact).

## Goals / Non-Goals

**Goals:**

- One place for the breakpoints and the widths (the theme), and one component for the page column, so new pages get the wide-screen layout by default.
- Server rendering and hydration stay consistent: what differs by width is decided by CSS media queries, not by JavaScript that measures the window.
- The phone layout stays exactly as it is; the existing mobile Playwright suite proves it.

**Non-Goals:**

- Master–detail views and new information per view (other than the details page's actions panel).
- A wide-screen design for each subpage; they follow the column rules.
- Changing the offline page, which is already a centred column of 340 px.

## Decisions

### 1. Breakpoints and widths in the theme

- **Breakpoints:** the theme states MUI's breakpoints explicitly (`sm` 600, `md` 900, `lg` 1200) so that they are documented where the widths are.
- **Widths:** a typed `layout` key on the theme (module augmentation of `Theme` and `ThemeOptions`): `layout.column = { form: 560, page: 720, list: 1040 }` and `layout.sideNav = 104`. Components read them with `theme.layout`, never as literals.
- **Dialogs:** `MuiDialog` gets `paper: { maxWidth: layout.column.form }` in the theme, so every dialog is at most the form width without changes in features. `ImageViewer` is `fullScreen` and is not affected.
- **Alternative considered:** `tokens.ts`. It is for colours, radii and shadows that have no theme slot, while breakpoints already live in the theme, so the widths sit next to them.

### 2. `components/Page.tsx` replaces each page's root

- **What it renders:** `<Page width="form" | "page" | "list">` renders the `Stack` the pages have today (`minHeight: 100dvh`) with `width: 100%`, `maxWidth: theme.layout.column[width]` and `mx: auto`.
- **Spacing stays in the pages:** each page keeps its own inner padding and header, so the column's width includes the page's margins and the phone layout doesn't change (below 600 px every column is wider than the window).
- **Sticky bars:** the save bars (`position: sticky; bottom: 0`) sit inside the column, so they are column-wide without changes.
- **Width per page:**
  - `form`: every form (`DepositReturnForm` included), the account page, sign-in (`EmailStep`, `CodeStep`) and the welcome page
  - `page`: the details page, every other page under `/properties/$propertyId` except its forms, `YearSummaryPage` and `FlatTaxPage`
  - `list`: `PropertyList`
- **Alternative considered:** wrapping `<Outlet />` in `_authed.tsx` in one column. It can't give pages different widths, and sign-in is outside `_authed`.

### 3. The side navigation lives in the signed-in layout

- **Where it is rendered:** `_authed.tsx`'s `component` becomes an `AuthedLayout`: a flex row of `SideNav` and the outlet.
- **`SideNav`:**
  - It is `display: { xs: 'none', md: 'flex' }`, `position: sticky; top: 0; height: 100dvh` and `width: theme.layout.sideNav`.
  - It is a `nav` with the same accessible name as the bottom bar (`m.nav_label()`).
  - Below `md` it is not displayed, so the accessibility tree never has two navigations.
- **Current section:** worked out from `useLocation().pathname`: `/transactions/new` gives New entry, paths under `/year-summary` give Taxes, `/account` gives Account, and everything else gives Flats.
- **Welcome page:** on `/welcome` the layout renders no `SideNav`.
- **The bottom bar:**
  - `BottomNav` gets `display: { md: 'none' }`.
  - Its item grid is centred with `maxWidth: layout.column.form`, so on a tablet the three items stay together.
  - Pages keep rendering it as today.
- **Colours:** palette roles only (`text.primary`, `line.card`, the accent role of the New entry button, …), never `#/theme/tokens`, so both colour schemes work; the ESLint rule enforces it.
- **Icons:** the icons and the New entry button are shared with `BottomNav` (move `Icon` and the two paths to a small shared module) so both bars look the same.
- **Alternative considered:** `useMediaQuery` to render one bar or the other. It renders the phone bar on the server and swaps it after hydration (a flash, and a hydration mismatch with `noSsr`). CSS display needs neither.

### 4. Flats grid

- **The grid:** `PropertyList`'s `ul` becomes a CSS grid: one column below `sm`, and `repeat(auto-fill, minmax(300px, 1fr))` from `sm`. That gives two columns at 820 px and three at 1280 px (a 1040 px column minus margins).
- **The rent summary card** keeps its content. From `md` it lays out in a row (amount, progress bar, count), as on the canvas board *Leveä · Asunnot*. This is visual only, so the spec doesn't name it.
- **The archived section and its cards** use the same grid.

### 5. Details page actions: one list of items, two renderings

- **One list of items:** the menu items are built once, in `flatActions(props)` in the feature folder. It returns the visible items in order, as links (`to`, `params`) or actions (`onSelect`), each with its group: `pages`, `actions` or `danger`. It holds the owner and tenancy conditions that are now inline in the `Menu`.
- **Menu:** the header's `Menu` maps the list to `MenuLink` and `MenuItem`, with a `Divider` before `danger`.
- **Panel:** a new `FlatActionsPanel` maps it to `List` with `ListItemButton` in two cards with the headings *Asunnon sivut* and *Toiminnot*.
- **Layout:** the page becomes a flex row that wraps, containing the main column (`flex: 999 1 560px`, `maxWidth: layout.column.page`) and the panel (`flex: 1 1 260px`). From `md` the menu button is `display: none` and the panel is shown; below `md` it's the other way round. The whole row is at most `layout.column.list` wide, so the details page uses `Page width="list"` with the main column limited inside it.
- **Why a pure list:** a test can check the visibility rules once (`flatActions.test.ts`), and both renderings follow them.
- **Messages:** two new messages, `flat_details_pages` (*Asunnon sivut*) and `flat_details_actions` (*Toiminnot*), in Finnish, Swedish and English with the translate skill.

### 6. A `desktop` Playwright project for the wide-screen tests only

- **The projects:**
  - `playwright.config.ts` adds `desktop`: Chromium, 1280 × 800, not mobile, no touch, `deviceScaleFactor` 1, `testMatch: /wide-screen\.spec\.ts/`.
  - `mobile` gets `testIgnore` for that file.
- **Tablet scenarios** set their own viewport with `test.use({ viewport: { width: 820, height: 1180 } })` inside their describe.
- **Accessibility:** the desktop tests run `checkAccessibility(page, testInfo, label)` (`e2e/support/axe.ts`) on the flats list, the details page with its panel, a form and the year summary, because the side navigation and the panel exist only at this size.
- **Checks:** the tests measure with `boundingBox()`, and check that the page doesn't scroll sideways with `document.documentElement.scrollWidth <= innerWidth`. There are no screenshots, because font rendering differs between machines.
- **Why not run the whole suite on both projects:** it would double the e2e time on CI for little gain. The behaviour is the same, only the layout differs.
- **Traceability:** requirements whose scenarios run on the desktop project get their Playwright test there. "The phone layout below 600 px" gets one in the mobile project.

## Risks / Trade-offs

- [Some page doesn't get `Page` and still stretches.] → The desktop smoke test opens the main pages. A grep in review: no `minHeight: '100dvh'` remains outside `Page`.
- [The side navigation and the details page's two-column row get cramped between 900 and about 1000 px.] → The panel wraps below the page when there is no room (`flex-wrap`). The canvas board shows 1280 px, and 900 px is checked by hand.
- [A hidden duplicate (the menu button or the panel) leaves an element that tests find twice.] → CSS `display: none` removes it from the accessibility tree. Playwright's role queries only see the visible one.
- [Long requirement texts.] → `openspec validate` warns about length on three requirements. The existing specs have the same pattern, and `--strict` is not used in CI.

## Migration Plan

UI only, with no data or migration. The deploy goes out as usual; a rollback is reverting the commits.
