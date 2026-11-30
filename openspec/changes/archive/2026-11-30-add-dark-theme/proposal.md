## Why

Kotivalo is light only. On a phone in dark mode it is the one bright screen, often opened in the evening when the day's rent and receipts get recorded (#154). The two documentation sites already switch to dark mode, but with the light theme's plum accents on a near-black background: links and the current page in the sidebar are at about 1.1:1 and 2.2:1, where text needs 4.5:1.

## What Changes

- **A dark palette from the brand colours**, next to the light one in `src/theme/tokens.ts`:
  - a deep plum background (`#1A1024`) with plum cards (`#2B1B3D`) and lighter plum header cards (`#3D2A55`)
  - cream text and lavender secondary text
  - lavender primary buttons with plum text, yellow kept as the accent
  - a dark counterpart for every tint, line and error colour
- **Every text and surface pair checked in both schemes** in `src/theme/theme.test.ts`:
  - 4.5:1 for text, 3:1 for icons and form field boundaries in the dark scheme
  - the light scheme's form field border (1.4:1 today) is #87's to fix, and this change doesn't touch it
- **Colours by role, not by brand name.** The theme gets palette roles (header card, tints, lines) with a light and a dark value, through MUI's colour schemes and CSS variables. Components use these roles instead of importing `colors` from `tokens.ts`, and ESLint keeps it that way. Then "plum" as text, "plum" as a header card and "plum" as a button can each get their own dark value.
- **Follows the device's dark mode** (`prefers-color-scheme`) by default. The server renders one page and the browser picks the scheme before the first paint, so there is no flash of the wrong colours.
- **A choice on the account page:** _Ulkoasu_ with Laitteen mukaan · Vaalea · Tumma (Utseende / Appearance in Swedish and English):
  - It is stored on the account, as the language is, and also in the cookie `kotivalo_color_scheme`, so the server renders the chosen scheme.
  - It follows the user to their other devices, and the change applies at once, without a reload.
- **Pages with their own colours get dark values:**
  - the header cards, the bottom navigation, chips, the logo's roof, `ImageViewer`
  - the offline page, which follows the cookie or the device
  - `theme-color` in both schemes (`<meta name="theme-color" media="(prefers-color-scheme: dark)">`)
- **What stays light:**
  - emails, because email clients handle dark mode their own way
  - the year summary PDF
  - the guide's screenshots
  - the manifest's `theme_color` and `background_color`, because a web app manifest has one value for each
- **The documentation sites:**
  - In `docs/guide/src/styles/theme.css` (shared with `docs/developer`), the accent colours move into the light block, and a dark block gets the dark tokens.
  - `docs/guide/lib/theme.test.ts` checks contrast in both themes.

## Capabilities

### New Capabilities

- `appearance`: the light and dark colour schemes, following the device or the user's choice, rendered without a flash; the contrast rules for both schemes; what stays light (emails, PDF); the offline page and `theme-color`; the documentation sites' dark mode.

### Modified Capabilities

- `account`: the account page also shows the appearance choice, next to the language choice.

## Impact

- **Tables:** `user` gets `color_scheme` (text, `system` · `light` · `dark`, default `system`), with a migration and a Better Auth additional field, read and written like `locale`. Adding a column with a default keeps the running version working.
- **UI screens:**
  - every screen, through the theme
  - the account page gets the _Ulkoasu_ choice (Design canvas: _Tili · ulkoasu_, light and dark)
  - the Design canvas's row _Tumma tila (#154)_ shows the dark scheme on the flats list, a flat's details, the tenancy, the entry form, the year summary and the account page
- **Code:**
  - `src/theme/` (tokens, colour schemes, palette roles)
  - `__root.tsx` (`InitColorSchemeScript`, the scheme from the cookie, `theme-color`)
  - the 55 component files that import `colors` today
  - `features/account/` (the choice and its server function)
  - sign-in and the signed-in layout (the cookie follows the account, as `kotivalo_locale` does)
  - `server/pwa/offline-page.server.ts`
  - `eslint.config.js` (no brand colours from `#/theme/tokens` in components)
  - `docs/guide/src/styles/theme.css` and its test
- **Messages:** _Ulkoasu_ and the three options in fi / sv / en.
- **No new dependencies:** MUI's colour schemes are part of `@mui/material`.
- **Related:** #87 (input border contrast, automated accessibility checks), #109 (UI polish).
