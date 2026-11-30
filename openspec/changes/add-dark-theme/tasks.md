## 1. The appearance on the account

- [x] 1.1 `src/server/db/schema.ts`: `user.color_scheme`, text, not null, default `system`. Run `pnpm db:generate` and commit the migration (it only adds a column).
- [x] 1.2 `platform/auth.server.ts`: `colorScheme` as an additional field (`input: false`, default `system`), read into the session's user as `'system' | 'light' | 'dark'` (unknown values read as `system`). Add the type and a `toColorScheme()` in `src/lib/color-scheme.ts`, with unit tests.
- [x] 1.3 Workers test: a new account's appearance is `system`.

## 2. Colour schemes and palette roles in the theme

- [x] 2.1 Check the installed MUI's API for `colorSchemes`, `cssVariables.colorSchemeSelector`, `InitColorSchemeScript`, `useColorScheme` and `ThemeProvider`'s `storageManager` / `defaultMode`. If it differs from design.md, update design.md in this commit.
- [x] 2.2 `src/theme/tokens.ts`: `darkColors` with the dark values from design.md's table.
- [x] 2.3 `src/theme/theme.ts`:
  - `cssVariables` with the `data-color-scheme` selector
  - `colorSchemes.light` and `.dark` with the roles (`hero`, `tint`, `line`, `text.subtle`, `error.border`) and their palette augmentation
  - the component overrides move to `theme.vars` and the roles
  - `themeFor(locale)` unchanged
- [x] 2.4 `__root.tsx`: `ThemeProvider` with `storageManager={null}` and `defaultMode="light"`, so the app stays light until group 8 turns the dark scheme on.
- [x] 2.5 `theme.test.ts`:
  - describe "Contrast in both colour schemes": "Dark text on every dark surface reaches 4.5:1", "Dark form field boundaries reach 3:1" and "The light scheme keeps its checks"
  - describe "Colours come from the colour scheme": "Every palette role has both values"
  - the existing tests read the light scheme
- [x] 2.6 CLAUDE.md "UI and theme": colour schemes, palette roles, and adding a new pair in both schemes.

## 3. Components on the palette roles: shared components, flats, account, sign-in, sharing, ownership

- [x] 3.1 Move `src/components/` (`BottomNav`, `ImageViewer`, `form/*`), `features/properties/`, `features/account/`, `features/authentication/`, `features/sharing/` and `features/ownership/` from `colors.*` to the roles (design.md's table): header cards to `hero.*` instead of `primary.main`, tints to `tint.*`, borders to `line.*`.
- [x] 3.2 Run the Playwright specs of these pages; the light look is unchanged.

## 4. Components on the palette roles: entries, documents, charges, usage charges

- [x] 4.1 Move `features/transactions/`, `features/documents/`, `features/recurring-amounts/`, `features/usage-charges/` and `routes/_authed/transactions/new.tsx` to the roles.
- [x] 4.2 Run the Playwright specs of these pages.

## 5. Components on the palette roles: tenancies, rent payments, deposits, year summary

- [x] 5.1 Move `features/tenancies/`, `features/rent-payments/`, `features/deposits/` and `features/year-summary/` (not `pdf-render.ts`) to the roles.
- [x] 5.2 Run the Playwright specs of these pages.

## 6. Keeping the tokens out of components

- [x] 6.1 `Logo.tsx`: the roof from `text.primary` through `style` (design.md, "Outside MUI"); `PropertyList`'s large mark keeps lavender.
- [x] 6.2 `eslint.config.js`: `no-restricted-imports` of `#/theme/tokens` outside `src/theme/`, `server/email/`, `features/year-summary/pdf-render.ts`, `server/pwa/offline-page.server.ts` and tests, with a message naming the palette roles. Add a lint fixture test (`scripts/` or `eslint.config.test.ts`): describe "Colours come from the colour scheme", test "A component importing the tokens is refused".
- [x] 6.3 Vitest, describe "Emails and the year summary PDF stay light":
  - "A sign-in code email to a user with the dark appearance", in the email layout test
  - "The year summary PDF of a user with the dark appearance", in the `pdf-document` / `pdf-render` test
- [x] 6.4 CLAUDE.md: the lint rule under "UI and theme".

## 7. The appearance cookie and the server function

- [x] 7.1 `features/account/color-scheme-cookie.server.ts`: `setColorSchemeCookie(scheme)` (`kotivalo_color_scheme`, path `/`, a year, `SameSite=Lax`) and `readColorSchemeCookie()`.
- [x] 7.2 Sign-in sets the cookie from the account (beside `setLocaleCookie`). `getSignedInUser()` puts it back when it differs and returns the account's scheme.
- [x] 7.3 `features/account/functions.ts`: `setAccountColorScheme` with `z.enum(['system','light','dark'])` in `schemas.ts`. It stores the scheme in `account.server.ts`, sets the cookie and logs `account.color_scheme_changed` (`userId`). The same scheme changes nothing.
- [x] 7.4 Workers tests, describe "Choosing the appearance": "A change of appearance is logged", and the cookie set at sign-in and after a drift. "Only the three appearances are stored" is a Playwright test in `e2e/appearance.spec.ts`, through the real endpoint.

## 8. Turning the dark scheme on

- [x] 8.1 `__root.tsx`:
  - the scheme from the cookie through a `createIsomorphicFn`
  - `data-color-scheme` on `<html>` for `light` / `dark`
  - `InitColorSchemeScript` (`defaultMode="system"`) for `system`
  - `defaultMode` from the cookie
  - `theme-color` per design.md (two metas for `system`, one otherwise)
- [x] 8.2 `offline-page.server.ts`:
  - dark CSS under `[data-color-scheme='dark']` and `@media (prefers-color-scheme: dark)`
  - the inline script reads `kotivalo_color_scheme`
  - its unit test checks both blocks
- [x] 8.3 `e2e/appearance.spec.ts`:
  - describe "Following the device's dark mode": all three scenarios
  - describe "No flash of the wrong colour scheme": both scenarios (JavaScript off with the cookie `dark`, and `/assets/*.js` blocked)
  - describe "The offline page and the browser bar follow the scheme": all four scenarios
- [x] 8.4 Open the main pages in dark mode (flats list, flat details, Tenancy page, entry form, year summary, form 7H page, account page) and fix what the roles missed. Then ask the user to review the dark palette before group 9.

## 9. The appearance choice on the account page

- [x] 9.1 `AccountPage.tsx`: the _Ulkoasu_ choice (`ChoiceField`-style toggle buttons, as the language choice). On choice, `setAccountColorScheme`, then `setMode()` from `useColorScheme()` and the `theme-color` meta updated; no reload.
- [x] 9.2 `_authed.tsx`: apply the account's scheme with `setMode` when `getSignedInUser()` reports a drift.
- [x] 9.3 Messages: `account_appearance`, `account_appearance_system`, `account_appearance_light` and `account_appearance_dark`. Finnish first (Ulkoasu · Järjestelmän mukaan · Vaalea · Tumma), Swedish and English with the translate skill.
- [x] 9.4 Component test in `AccountPage.test.tsx`: the current scheme selected.
- [x] 9.5 Playwright in `e2e/appearance.spec.ts`, describe "Choosing the appearance":
  - "Choosing dark on a light device"
  - "Choosing light on a dark device"
  - "The appearance follows the user to another device" (a second browser context)
  - "Back to the device's choice"
- [x] 9.6 Playwright in `e2e/account.spec.ts`: "Opening the account page from the flats list" also checks the appearance choice with Järjestelmän mukaan selected.

## 10. The documentation sites' dark mode

- [x] 10.1 `docs/guide/src/styles/theme.css`: the accent colours into `:root[data-theme='light']`, and a `:root[data-theme='dark']` block from `darkColors` (comments name `darkColors.<token>`).
- [x] 10.2 `docs/guide/lib/theme.test.ts`, describe "The documentation sites' dark mode":
  - "Links in the guide's dark theme are readable"
  - "The accent colours apply to the light theme only"
  - every colour checked against its scheme's token
  - text and accent at 4.5:1 against each theme's background
- [x] 10.3 `pnpm guide:build` and `pnpm docs:build` pass.

## 11. The user guide

- [x] 11.1 With the `generate-user-guides` skill: the account page's guide page describes _Ulkoasu_ and cites "Choosing the appearance" and the modified "The account page" (`pnpm guide:hash`). The other appearance requirements go in `docs/guide/not-in-guide.json` with a reason, unless the skill puts them on a page.
- [x] 11.2 `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build` pass. The screenshots stay light.

## 12. Full checks

- [x] 12.1 `pnpm check:traceability`, the full `pnpm test` and `pnpm test:e2e`, `pnpm lint` and `pnpm typecheck` pass.
- [x] 12.2 `pnpm screenshots:generate`, if the look of the light pages changed; commit any changed PNGs. (Not needed: the light values of the roles are the same tokens, and the full Playwright run passed.)

## 13. Archive

- [ ] 13.1 `openspec archive add-dark-theme` as the PR's last commit (`docs(openspec): archive add-dark-theme`).
