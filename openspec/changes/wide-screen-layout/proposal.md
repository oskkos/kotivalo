## Why

The UI is designed only for phones (390 × 844). On a laptop the pages stretch across the whole window, which looks unintentional (issue #74). The main use stays on a phone, but co-owners also open Kotivalo on a laptop, for example when preparing the tax return, and the app should look intentional there too.

## What Changes

- Pages get a centred content column on screens 600 px and wider, with three widths from the theme: 560 px for forms, dialogs, the account page, sign-in and the welcome page; 720 px for a flat's pages, the year summary and a flat's form 7H page; and 1040 px for the flats list. Below 600 px the layout stays as it is.
- The flats list shows its cards in a grid on wide screens: two columns on a tablet and three from 1200 px. On a phone it stays one column.
- On screens 900 px and wider, a side navigation rail on the left replaces the bottom bar. It contains the logo, New entry, Flats, Taxes and Account, and is shown on every signed-in page except the welcome page, forms included, with the current section marked. Forms and subpages keep their close or back button. Below 900 px the bottom bar stays as it is, on the flats list and the account page only.
- On screens 900 px and wider, the flat details page shows the items of its menu (the flat's pages, the tenancy actions, *Arkistoi asunto* / *Palauta listalle* and *Poista asunto*) in a panel beside the page instead of behind the menu button. Below 900 px the menu stays.
- A second Playwright project, `desktop` (1280 × 800), runs the wide-screen tests and an accessibility scan of the main pages at that size, so that layout regressions on wide screens are noticed.
- The install dialog's desktop screenshot (1280 × 800, `public/screenshots/`) is taken again with the new layout, and the user guide's pages that cite the changed navigation requirement are updated.
- Phone first: the phone layout stays the reference. There are no separate desktop pages; the same components adapt.
- Not in this change: a list and its details side by side (master–detail), and more information per view beyond the details page's actions panel. Both can come later in their own issues.

## Capabilities

### New Capabilities

- `layout`: how pages adapt to the window width. This covers the breakpoints, the content column and its widths, and the flats grid. The navigation rail and the details page panel stay with their own capabilities.

### Modified Capabilities

- `navigation`: the bottom navigation bar (Flats, New entry, Taxes, Account) applies below 900 px; a new requirement adds the side navigation rail for 900 px and wider.
- `properties`: a new requirement shows the details page's menu items in a panel beside the page on wide screens. The existing "The flat details page" requirement stays as it is.

## Impact

- **Tables:** none. No schema change or migration.
- **Theme:** colours come from the palette roles of both colour schemes, as every component must (ESLint). `src/theme/` gets the breakpoints and the column widths (`form`, `page`, `list`) and the rail width, and dialogs are limited to the form width.
- **New shared components:** `components/Page.tsx`, the page column that replaces each page's own `<Stack sx={{ minHeight: '100dvh' }}>` (about 30 page components in `features/`), and `components/SideNav.tsx`, the rail rendered by the signed-in layout `routes/_authed.tsx`.
- **Changed components:**
  - `components/BottomNav.tsx` is hidden at 900 px and wider.
  - `features/properties/PropertyList.tsx` gets the card grid.
  - `features/properties/FlatDetailsPage.tsx` gets the actions panel, with the menu items shared between the menu and the panel.
- **Messages:** two headings for the actions panel in Finnish, Swedish and English.
- **Tests:** `playwright.config.ts` gets the `desktop` project, which runs only `e2e/wide-screen.spec.ts`, while the `mobile` project ignores that file. The existing mobile tests keep guarding the phone layout.
- **UI screens and the Design canvas:**

  | Screen | Canvas board |
  | --- | --- |
  | flats list, 1280 px | *Leveä · Asunnot* |
  | flat details with the actions panel | *Leveä · Asunnon tiedot* |
  | new flat form | *Leveä · Uusi asunto* |
  | sign-in | *Leveä · Kirjautuminen* |
  | flats list on a tablet, 820 px | *Tabletti · Asunnot* |

  All five are on the row *Leveä näyttö (#74)*. The other forms and subpages, the account page, the welcome page and the dialogs have no wide-screen board; they follow the same rules (the notes on that row).
- **User guide and screenshots:** `docs/guide/` pages citing "The bottom navigation bar" (with the `generate-user-guides` skill), and `public/screenshots/` redrawn with `pnpm screenshots:generate`.
- **Unchanged:** the offline page (`server/pwa/offline-page.server.ts`), which is already a narrow centred column.
