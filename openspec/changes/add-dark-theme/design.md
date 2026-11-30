## Context

- **The theme:** `src/theme/theme.ts` builds one light MUI theme per language from `src/theme/tokens.ts`.
- **Direct token use:** 55 component files import `colors` from the tokens directly, about 350 uses.
  - Most are borders (`cardBorder`, `divider`), tints as backgrounds (`yellowTint`, `lavenderTint`) and plum as a header card.
  - Components also use palette paths such as `bgcolor: 'primary.main'`, 14 of them for the plum header cards.
- **Brand names hide roles:** the same brand colour plays several roles. Plum is the text, the header card and the primary button. Cream is the background and the text on plum. One dark value per brand colour is therefore not enough.
- **Language as the model:** the language works the way the appearance should:
  - stored on the account (`user.locale`, a Better Auth additional field)
  - mirrored in a cookie (`kotivalo_locale`, `features/authentication/locale-cookie.server.ts`)
  - set at sign-in and put back by `_authed.tsx` when it drifts
- **Own colours outside MUI:**
  - the offline page (`server/pwa/offline-page.server.ts`) has its own CSS from the tokens
  - so do emails (`server/email/layout.ts`) and the PDF (`features/year-summary/pdf-render.ts`)
- **The docs sites:** they share `docs/guide/src/styles/theme.css`, whose accent colours are on `:root` and so also apply in Starlight's dark theme.

## Goals / Non-Goals

**Goals:**

- A dark scheme that meets the same contrast rules, with no flash of the wrong scheme on load.
- Colours by role, so that each role can have its own dark value, and a lint rule that keeps components on the roles.
- The appearance choice stored on the account and following the user, like the language.
- Correct dark mode on the documentation sites.

**Non-Goals:**

- Fixing the light scheme's form field border (1.4:1), which is #87's.
- Automated accessibility checks (axe), also #87's.
- Dark emails, a dark PDF, dark guide screenshots or a dark manifest.
- Dark versions of every canvas screen. The canvas's row _Tumma tila (#154)_ covers six main screens and the account page's _Ulkoasu_ choice, enough to review the palette.

## Decisions

### MUI colour schemes with CSS variables

Build the theme with `createTheme({ cssVariables: { colorSchemeSelector: 'data-color-scheme' }, colorSchemes: { light: { palette }, dark: { palette } } })`. MUI then writes both palettes as CSS variables (`--mui-palette-*`) under `[data-color-scheme='light']` and `[data-color-scheme='dark']` on `<html>`, and the server renders one HTML page for both. `themeFor(locale)` stays: each language's theme gets the same colour schemes.

Alternatives:

- **Two themes, one chosen in React.** The server can't know `prefers-color-scheme`, so a `system` user would get the light page and then a flash.
- **`colorSchemeSelector: 'media'`.** No flash, but the user's own choice of `light` or `dark` couldn't override the device.

### Palette roles instead of brand colours

The palette gets roles, each with a light and a dark value. The tokens keep the brand names, plus a `darkColors` object with the dark values. The theme maps both onto the roles:

| Role | Light | Dark | Today in components |
| --- | --- | --- | --- |
| `background.default` | cream `#FFF7EA` | `#1A1024` | `colors.cream` as a page |
| `background.paper` | white `#FFFFFF` | `#2B1B3D` | `colors.white`, cards |
| `text.primary` | plum | cream `#FFF7EA` | `colors.plum` as text |
| `text.secondary` | plumMuted | `#D4C6E2` | `colors.plumMuted` |
| `text.subtle` (new) | plumSubtle | `#B7A7C9` | inactive navigation |
| `text.disabled` | placeholder | `#A898BA` | placeholders |
| `primary` | plum, cream text | lavender `#CDBEDD`, plum text | contained buttons, the switch |
| `hero` (new) `main` / `contrastText` / `muted` / `tint` | plum / cream / onPlumMuted / onPlumTint | `#3D2A55` / cream / `#E9DDF2` / `#55406F` | `bgcolor: 'primary.main'` header cards, `ImageViewer` |
| `accent` | yellow, plum text | yellow, plum text | unchanged |
| `tint.yellow` · `lavender` · `green` · `late` · `sand` | as today | `#4A3A1C` · `#3A2950` · `#1E3A2B` · `#5A2A26` · `#3A2950` | chips, notes, the segmented control |
| `line.card` · `input` · `divider` · `dashed` · `late` · `yellow` · `switchTrack` | as today | `#45335C` · `#8E7BA6` · `#3A2950` · `#7E6A96` · `#A8584A` · `#8A6A2A` · `#55406F` | borders |
| `error.main` / `light` / `border` | as today | `#FF9B8C` / `#45202A` / `#8A4048` | errors |

- **Why lavender buttons:** a plum button would vanish on a plum background in the dark scheme. Lavender keeps plum text at 9:1, and yellow stays the accent (the bottom bar's New entry button, selected options).
- **How components use the roles:** through `sx` palette paths (`bgcolor: 'tint.yellow'`, `borderColor: 'line.card'`), or, where a colour sits inside a string or an object value, through `roles` from `src/theme/roles.ts` (`` `1px solid ${roles.line.card}` ``), the same CSS variables as constants (`theme.vars.palette.*` inside the theme's own component overrides). Either way they resolve to the variable of the scheme in use, and `roles.test.ts` checks them against the theme.
- **Rejected: a CSS variable per brand colour.** Swapping each brand colour for a CSS variable of the same name (`colors.plum` → `var(--plum)`) can't work, because the same brand colour needs a different dark value in each role.
- **ESLint keeps components on the roles:** `@typescript-eslint/no-restricted-imports` (its own rule id, so it adds to the import boundaries) forbids importing `colors` and `darkColors` from `#/theme/tokens` (sizes such as `radii` stay allowed) outside `src/theme/`, `server/email/`, `pdf-render.ts`, `offline-page.server.ts` and their tests.

### The appearance is stored like the language

- **On the account:** `user.color_scheme` (text, `system` · `light` · `dark`, default `system`), as a Better Auth additional field with `input: false`, like `locale`. It is read and written in `features/account/`.
- **In a cookie:** `kotivalo_color_scheme` (path `/`, a year, `SameSite=Lax`), set by a `color-scheme-cookie.server.ts` beside the locale cookie.
  - Sign-in sets it from the account.
  - `_authed.tsx` puts it back when it differs from the account. Unlike the language, this doesn't redirect: the theme can change in the browser, so the page only applies the account's scheme with `setMode`.
- **No localStorage:** MUI's `ThemeProvider` gets `storageManager={null}`, so MUI never writes `localStorage` and the cookie is the only per-device record. With MUI's default `localStorage` storage, the device would keep an old choice that differs from the account, and the server couldn't read it.
- **The server function:** `setAccountColorScheme` validates with `z.enum(['system','light','dark'])` (a refused value is thrown by the validator, as with `setAccountLanguage`: the page never sends one), stores the choice, sets the cookie and logs `account.color_scheme_changed` with the user id.
  - The account page then calls `setMode(choice)` from `useColorScheme()` and updates the `theme-color` meta, so the page changes without a reload.

### Rendering the right scheme first

- **Reading the cookie:** `__root.tsx` reads it with a `createIsomorphicFn`: `getCookie` on the server, `document.cookie` in the browser. That avoids a server round trip on client navigation.
  - For `light` or `dark`, `<html>` is rendered with `data-color-scheme` set, and `ThemeProvider` gets `defaultMode` set to it.
  - For `system`, MUI's `InitColorSchemeScript` (`attribute="data-color-scheme"`, `defaultMode="system"`) runs inline at the top of `<body>` and sets the attribute from `matchMedia` before the body paints.
- **`theme-color`:**
  - For `system`, `head()` gives two metas, `#FFF7EA` with `media="(prefers-color-scheme: light)"` and `#1A1024` with `media="(prefers-color-scheme: dark)"`.
  - For a chosen scheme, it gives one meta.

### Outside MUI

- **The logo:** the mark's roof uses `text.primary` through `style={{ stroke: 'var(--mui-palette-text-primary)' }}`. A CSS variable doesn't work in an SVG presentation attribute.
- **The offline page:**
  - Its CSS gets a dark block under `[data-color-scheme='dark']` and the same values under `@media (prefers-color-scheme: dark)` for `:root:not([data-color-scheme])`.
  - Its inline script, which already reads `kotivalo_locale`, also reads `kotivalo_color_scheme` and sets the attribute for `light` or `dark`.
- **Emails and the PDF** keep reading the light tokens, and their tests assert the light colours.

### The documentation sites

- **The stylesheet:** in `theme.css`, the three `--sl-color-accent*` move into `:root[data-theme='light']`, and a new `:root[data-theme='dark']` block maps Starlight's greys, accents and text-accent onto `darkColors`.
- **The test:** `docs/guide/lib/theme.test.ts` reads each block separately.
  - It checks every colour against the token its comment names (`darkColors.x` for the dark block).
  - It checks contrast with `getContrastRatio` from `@mui/material/styles`: Starlight's text colours (`--sl-color-white`, `gray-1`, `gray-2`) and the accent and text-accent at 4.5:1 against `--sl-color-black` in each theme.

### Tests

- **Vitest:**
  - `theme.test.ts`: the pairs of both schemes, the 3:1 dark boundaries, and every role present in both schemes
  - the docs theme test
  - the email and PDF light assertions
  - the account server function in Workers: stored, cookie, log line; the refused value in Playwright, through the real endpoint
- **Playwright** (`e2e/appearance.spec.ts`):
  - `test.use({ colorScheme: 'dark' | 'light' })`, reading `getComputedStyle(document.body).backgroundColor`
  - a context with `javaScriptEnabled: false` and the cookie `dark` for the server-rendered scheme
  - `/assets/*.js` blocked, to show that the inline script alone sets the attribute
  - the account page's choice, and a second browser context for "another device"

## Risks / Trade-offs

- **[MUI 9's colour-scheme API differs from what is described here]** (e.g. `storageManager`, `InitColorSchemeScript` props) → Check it against the installed `@mui/material` in the first theme group before moving components. If the API differs, adapt the mechanism and keep the behaviour in the spec.
- **[Moving 55 files can change the light look]** → The light values of the roles are exactly today's tokens. Each group runs the Playwright specs of the pages it touches. `pnpm screenshots:generate` and the guide capture show any drift.
- **[The dark palette is untested by eye on a real phone]** → The canvas row _Tumma tila (#154)_ is reviewed first. After the theme groups, the user also reviews the main pages in dark mode before the account choice lands. Values can change then without touching the specs, apart from the hex values the scenarios name, which change with them.
- **[A `system` user with JavaScript off gets the light scheme]** → Accepted. The app needs JavaScript anyway.
- **[After a change of appearance on another device, the first page load paints once in the old scheme]** → Accepted. `getSignedInUser()` puts the cookie back, but the shell of that request was already rendered from the old cookie, so the page flips when the signed-in layout applies the account's appearance after hydration. It happens once per change, and later loads render the new scheme from the server. Reloading, as for the language, would cost a second full load instead.
- **[CSS variables make the theme's colour values strings like `var(--mui-palette-…)`]** → Code that computes with colours (alpha, contrast) uses `theme.palette` hex values or the tokens in tests, not `theme.vars`.

## Migration Plan

- **The migration** adds `user.color_scheme` with the default `system`. The running version ignores it, so the migration is safe before the deploy.
- **Rollback:** redeploying the previous version leaves the column unused.

## Open Questions

- Are the hex values right on a real OLED phone? Raised for the user's review after the theme groups.
