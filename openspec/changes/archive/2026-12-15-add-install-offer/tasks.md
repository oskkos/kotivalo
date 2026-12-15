## 1. The install store and the device model

- [x] 1.1 `src/lib/install-platform.ts`: `platformOf(userAgent, maxTouchPoints)` → `{ platform: 'ios' | 'android' | 'computer', inAppBrowser }`, with a unit test table of real user agents (Safari iPhone, iPadOS desktop mode with 5 touch points, Mac without touch, Chrome iOS `CriOS`, Facebook `FBAN`/`FBAV`, Instagram, Google app `GSA`, Chrome/Firefox/Samsung Android, Chrome/Edge/Firefox Windows and macOS)
- [x] 1.2 The inline head script in `__root.tsx` that keeps `beforeinstallprompt` (with `preventDefault()`) and `appinstalled` on `window.__kotivaloInstall`, typed in a `.d.ts`
- [x] 1.3 `src/lib/install.ts`: the external store (`installed`, `platform`, `inAppBrowser`, `canPrompt`) read with `useSyncExternalStore` and `undefined` on the server; adopts the head script's event, listens for later ones and for `(display-mode: standalone)` changes, `navigator.standalone`; `prompt()` uses the event up; unit tests with stubbed events ("How Kotivalo can be installed on a device" scenarios that don't need a page)
- [x] 1.4 Logging in the store: `pwa.install_prompt_answered` with `outcome` and `pwa.installed`, no other fields, nothing when an offer is only shown; tests named after "Install outcomes in the logs" asserting the `clientLog` calls
- [x] 1.5 `src/features/install/offer.ts`: `offerFor(state, place)` for `sign-in`, `flats`, `account`, `push-note` (the matrix in design.md decision 3), and `dismissalOver(dismissedIso, todayIso)` with the 28-day rule (27 days hidden, 28 shown: 2026-12-14 → 2027-01-11); unit tests
- [x] 1.6 Lint, typecheck, `pnpm test src/lib/install* src/features/install`, `pnpm knip`; commit `feat(installable-app): the install store and the device model`

## 2. The instructions dialog and the QR code

- [x] 2.1 Messages in fi first, then sv and en with the translate skill: the dialog title and steps, the in-app variant, the "sign in once more" line, _Sulje_, the link and card texts, _Asenna_, _Näytä ohje_, _Ei nyt_, the account section's states, _Asenna tälle tietokoneelle_, the QR text and its accessible name, _Näin asennat Kotivalon_. Apple's own labels (_Jaa_, _Lisää Koti-valikkoon_, _Avaa Safarissa_) and the Android menu labels get a term bank entry each with a source; term-critic review of the term bank diff
- [x] 2.2 `src/features/install/InstallInstructionsDialog.tsx` (share, add and home screen icons drawn with `NavIcon`, the in-app variant, the guide link from `src/lib/guide.ts` with a page path per language) and its component tests: "The instructions in Safari", "The instructions in an in-app browser", "Closing the instructions"
- [x] 2.3 Add `uqr`; `src/features/install/QrCode.tsx` encoding `location.origin + '/'` only, colours from palette roles with a light quiet zone in both schemes, `role="img"` and its name; component tests "The QR code holds only the address" (decode or compare the rendered data against `uqr`'s encoding of the string) and "The QR code has a name"
- [x] 2.4 Lint (including the no-hard-coded-text rule), typecheck, the component tests, `pnpm test src/messages.test.ts scripts/terms`, `pnpm knip`; commit `feat(installable-app): install instructions and the QR code`

## 3. The sign-in link and the flats list card

- [x] 3.1 `e2e/support/install.ts`: user agents per platform, a stubbed `beforeinstallprompt` with a chosen outcome (and `appinstalled` on `accepted`), standalone by overriding `matchMedia`, setting the dismissal date in `localStorage`; listed in `e2e/support/README.md`
- [x] 3.2 `InstallLink.tsx` under the form in `EmailStep.tsx`; component test for its absence on the code step
- [x] 3.3 `InstallCard.tsx` as a `PropertyList` slot after the flats and before the archived section, from `routes/_authed/index.tsx`; _Ei nyt_ stores the day; client-only render
- [x] 3.4 `e2e/install.spec.ts`: describes "How Kotivalo can be installed on a device", "Offering to install on the sign-in page" and "The install card on the flats list" with their scenarios (the 28-day one with `page.clock`), plus an axe scan of `/` with the card
- [x] 3.5 Lint, typecheck, the touched component tests, `pnpm test:e2e e2e/install.spec.ts`, `pnpm check:traceability`; commit `feat(installable-app): offer installing on the sign-in page and the flats list`

## 4. The account page's app section and the push note

- [x] 4.1 `AppSection.tsx` on the account page after `ReminderSection`, before _Omat tiedot_, with every state of "The app section on the account page"
- [x] 4.2 The iOS link in `ReminderSection.tsx`'s unsupported note, opening the same dialog; `ReminderSection.test.tsx` for the iPhone and computer cases
- [x] 4.3 Playwright in `e2e/install.spec.ts`: "The app section on the account page" scenarios, a "Continuing on the phone with a QR code" describe with "The QR code has a name" (the address scenario stays in Vitest), "A browser that can't receive push reminders" new scenarios (in the spec file that holds that describe now), and "The app section comes after the notifications" with the account page's tests
- [x] 4.4 `docs/agents/current-state.md`: the install offers (store, offers, where they are)
- [x] 4.5 Lint, typecheck, `pnpm test src/features/account src/features/reminders src/features/install`, the touched Playwright specs, `pnpm check:traceability`; commit `feat(installable-app): the app section on the account page`

## 5. The privacy notice

- [x] 5.1 The cookies paragraph in `privacy.fi.ts`, `privacy.sv.ts`, `privacy.en.ts`: the dismissed install card and the last chosen flat kept in the browser on the device, not sent to Kotivalo, still no analytics or advertising; `PRIVACY_DATE`; `TERMS_VERSION` unchanged
- [x] 5.2 `docs/privacy/record-of-processing.md`: a note on device storage (not processed by Kotivalo) and on the two install log lines under logs
- [x] 5.3 Playwright scenario "The notice names the device storage" with the privacy notice tests; lint, typecheck, the privacy tests; commit `docs(privacy): what the browser keeps on the device`

## 6. The user guide

- [x] 6.1 With the `generate-user-guides` skill: a page _Asenna Kotivalo puhelimeen_ (fi) with sv and en, citing the install requirements (`pnpm guide:hash installable-app`): Android, iPhone (the share button may be behind "…"), a computer with the QR code, signing in once more on an iPhone, and that the installed app needs a connection
- [x] 6.2 Its capture script: the account section and the card as a computer and as Android with a stubbed prompt, the iOS instructions with an iPhone user agent; the demo setup and `manifest.screens.ts` dismiss the card so other shots don't change
- [x] 6.3 The guide link of the instructions dialog and the account section points at the new page in each language; `"Install outcomes in the logs"` and the device model requirement go in `docs/guide/not-in-guide.json` if the page doesn't cite them, with a reason
- [x] 6.4 `pnpm guide:check`; capture the page locally (`pnpm guide:capture docs/guide/capture/<page>.capture.ts`) and look at the shots in all three languages; commit `docs(guide): installing Kotivalo`

## 7. Checking on real devices

- [x] 7.1 (Moved after the deploy by the user's decision on 2026-12-15: not yet checked on a device when archived; mismatches are fixed in a follow-up PR.) The user checks on a real iPhone (Safari, and a link opened from Gmail or Facebook) and an Android phone (Chrome) after the PR's preview or deploy: Apple's labels and the place of the share button match the dialog; installing from the card and from the sign-in link works; the installed app shows no offers and asks to sign in once (iPhone). Mismatches are fixed as `fix(installable-app)` commits

## 8. Review and archive

- [x] 8.1 Full `pnpm test`, `pnpm check:traceability`, CI green on the last push
- [x] 8.2 The `pr-review` skill; fixes as `fix(...)` commits
- [x] 8.3 `openspec archive add-install-offer` as the last commit: `docs(openspec): archive add-install-offer`
