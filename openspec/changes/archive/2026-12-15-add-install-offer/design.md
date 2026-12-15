## Context

Kotivalo is an installable PWA: `public/manifest.webmanifest` with icons and screenshots, `public/sw.js` registered from `__root.tsx` (`registerServiceWorker()`, builds only), and the offline page. Nothing in the app offers installing. Push reminders (#193) and change notifications (#198) need the installed app on iOS; `src/lib/push.ts` reports `unsupported` there and `ReminderSection.tsx` shows `reminder_push_unsupported`, which already tells the user to add Kotivalo to the home screen.

There is no user-agent detection in the app yet, and no `beforeinstallprompt` or `appinstalled` handling. `localStorage` is used once, for the new entry form's last flat (`routes/_authed/transactions/new.tsx`). The privacy notice says Kotivalo uses only necessary cookies and has no analytics.

Playwright's `mobile` project is desktop Chromium's user agent at 390 × 844 (`isMobile`), so by user agent every existing e2e test and the guide's capture run as a _computer_.

## Goals / Non-Goals

**Goals:**

- Offer installing where it helps, never as a modal and never on an empty first screen: the sign-in page (best on iOS: one sign-in instead of two), the flats list card, the account page's lasting section, and the push switch's iOS note.
- One small browser-side model of "how can this device install" that every offer reads, so they never disagree.
- Server and browser render the same page: offers appear only after hydration.

**Non-Goals:**

- Knowing in iOS Safari that the user already installed (iOS keeps the installed app's storage apart from Safari's). Dismissal is the answer; a per-account flag would be a new column.
- `related_applications`, a Play Store version, `getInstalledRelatedApps()`.
- Measuring a funnel: offers shown, visits, sessions in standalone.
- Offline data. The installed app still needs a connection.

## Decisions

### 1. Catching `beforeinstallprompt` with an inline head script

The event can fire before the app's modules have loaded and React has hydrated; a listener in a `useEffect` misses it. A short inline script in `__root.tsx`'s `<head>` (beside `InitColorSchemeScript`) listens for `beforeinstallprompt` (calls `preventDefault()` and keeps the event on `window.__kotivaloInstall`) and `appinstalled` (sets a flag there). It is a fixed string, no user data, so no escaping concerns.

Alternative: a custom client entry (`src/client.tsx`). Rejected: module scripts are deferred and still may run after the event.

### 2. An install store in `src/lib/install.ts`

A small external store, read with `useSyncExternalStore` (server snapshot: `undefined`, so SSR renders no offer):

```ts
type InstallState = {
  installed: boolean          // display-mode standalone, navigator.standalone, or appinstalled
  platform: 'ios' | 'android' | 'computer'
  inAppBrowser: boolean       // iOS only
  canPrompt: boolean          // a kept beforeinstallprompt
}
install.prompt(): Promise<'accepted' | 'dismissed'>   // calls prompt(), uses the event up, logs
```

It adopts what the head script kept, keeps listening for later events, and logs `pwa.install_prompt_answered` and `pwa.installed` (decision 7). It is subscribed to `matchMedia('(display-mode: standalone)')` changes too.

The platform rules are a pure function, `platformOf(userAgent, maxTouchPoints)`, in `src/lib/install-platform.ts`, unit-tested with a table of real user agent strings (Safari iPhone, iPadOS desktop mode, Chrome iOS `CriOS`, Facebook `FBAN`, Gmail/Google app `GSA`, Chrome/Firefox/Samsung Android, Chrome/Edge/Firefox Windows and macOS). In-app on iOS: no `Safari/` token or a known marker. User-agent sniffing is crude; the cost of a wrong guess is an offer that doesn't fit, which the user can close.

### 3. What each offer shows

A pure function `offerFor(state, place)` (`features/install/offer.ts`) returns what a place shows, so the matrix is unit-tested in one table and the components only render it:

```
                 installed  iOS          Android+dialog  Android, none   computer (+dialog)
 sign-in link    –          instructions prompt          –               –
 flats card      –          instructions prompt          –               QR
 account section "in use"   instructions prompt          menu hint       QR (+ install button)
 push note link  –          instructions –               –               –
```

### 4. Components in `src/features/install/`

- `InstallInstructionsDialog.tsx`: the iOS steps with share, add and home screen icons drawn inline like the navigation's (`NavIcon`; `@mui/icons-material` is not a dependency), the in-app variant, the "sign in once more" line, the guide link; closes with _Sulje_. Dialog width from the theme (form).
- `InstallLink.tsx`: the sign-in page's text link, rendered by `EmailStep.tsx` under the form.
- `InstallCard.tsx`: the flats list card, passed to `PropertyList` as a slot (like `summary` and `notices`) and rendered after the flats, before `ArchivedSection`, so it never pushes the list down when it appears after hydration.
- `AppSection.tsx`: the account page's _Sovellus_ section, after `ReminderSection`.
- `QrCode.tsx`: `uqr`'s `renderSVG(origin + '/')`, colours from palette roles (dark modules on `background.paper`, also in the dark scheme, because scanners need contrast; the code gets a light quiet zone), `role="img"` with an `aria-label`.
- `ReminderSection.tsx`'s unsupported note gets the link on iOS, opening the same dialog.

### 5. Dismissal in `localStorage`

Key `kotivalo.installCardDismissed`, value the ISO date of dismissal. Shown again when `today >= dismissed + 28 days` (a pure `dismissalOver(dismissed, today)`, unit-tested at 27 and 28 days). Unreadable storage (Safari private mode throws) counts as not dismissed and a failed write is ignored: the card closes for the page's life either way. Nothing goes to the server, so no column, migration or repository.

### 6. QR code with `uqr`

`uqr` is ESM, has no dependencies, renders an SVG string and runs in the browser. It encodes `location.origin + '/'` only. Rendered in the browser (the card and section are client-only anyway). Alternative: `qrcode` (larger, Node-shaped). Alternative: a committed SVG of `https://kotivalo.app/`. Rejected: local and preview origins would point to production.

### 7. Logging

Two `info` lines through `clientLog`: `pwa.install_prompt_answered` with `outcome` and `pwa.installed`. No `place` field, no lines for shown offers, sessions or dismissals. The privacy notice's "no analytics" stays true: these are events of something the user did, like the server's data change lines. Signed-in lines get the user id from the session, as every client line does (CLAUDE.md, browser logging).

### 8. Tests in a browser

- Platforms by `test.use({ userAgent })` in `e2e/install.spec.ts`.
- `beforeinstallprompt` simulated with `addInitScript`: an `Event('beforeinstallprompt')` with stubbed `prompt()` and `userChoice` resolving to the outcome the test chooses, dispatched after load; `appinstalled` dispatched by the stub on `accepted`. A helper `e2e/support/install.ts` (listed in its README).
- Standalone simulated by an init script that overrides `matchMedia` for `(display-mode: standalone)`, because `page.emulateMedia` has no display mode.
- The 28-day rule by setting the stored date in `localStorage` before load and the page clock (`page.clock`).

### 9. Keeping the card out of the other tests and the guide

As a _computer_, every existing e2e test with a flat would now see the QR card on `/`. That is real behaviour and the other specs don't assert on its absence, so they are left as they are; only an axe scan of `/` meets it, which the card has to pass anyway. The guide's demo setup and `pnpm screenshots:generate` dismiss it once (the demo accounts' saved storage state keeps `localStorage`), so the flats list's shots don't change; only the install guide page's capture clears it.

## Risks / Trade-offs

- **iOS menus change** (iOS 26 moved Share behind "…" in Safari's compact layout, as far as known) → the steps can go stale. The dialog names Apple's own labels; checking them on a real iPhone is a task, and the guide says that the share button may sit in the "…" menu.
- **Apple's strings in sv/en** (_Lägg till på hemskärmen_, _Add to Home Screen_) need a source; the translate skill records them in the term bank, or marks them `proposed` for the fluent-speaker check.
- **Already installed, opened in iOS Safari** (e.g. from a reminder email) → the card and link still show. Dismissal covers the card; the sign-in link is small. A per-account flag can come later if it annoys.
- **User agent sniffing** is unreliable, especially for in-app browsers → the wrong offer, never a broken page; the account section always has a guide link.
- **Chrome may not fire `beforeinstallprompt`** (engagement heuristics, already installed) → no Android offer; the account page's menu hint still helps.
- **The QR card on every computer** with a flat until dismissed → one "Ei nyt" for people who never use a phone; 28 days later it comes back once more. Acceptable, revisit if it annoys.
- **The inline head script** is the second one in the document; if a CSP with nonces is ever added, both need it.
