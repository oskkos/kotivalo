# installable-app Specification

## Purpose
Installing Kotivalo as an app from the browser: the web app manifest and what the browser's install dialog shows. The manifest's icons, the service worker and the offline page predate the specs and are not written up here.
## Requirements
### Requirement: Screenshots and a description for the install dialog
The web app manifest (`/manifest.webmanifest`) SHALL describe Kotivalo for the browser's richer install dialog:
- a `description` in Finnish, saying what Kotivalo does, and `lang` set to `fi`
- at least one screenshot for phones (`form_factor: "narrow"`), taken at 390 × 844
- at least one screenshot for desktops (`form_factor: "wide"`), taken at 1280 × 800
- for each screenshot, its `src`, its `sizes` equal to the image's own width and height in pixels, its `type` and a Finnish `label` for screen readers

Every screenshot SHALL be served by the app as an image. The screenshots SHALL be taken from the built app with the user guide's demo data by `pnpm screenshots:generate` and committed, not taken by hand; they show only fictional people, addresses and Business IDs.

#### Scenario: The manifest describes the app
- **WHEN** a browser fetches `/manifest.webmanifest`
- **THEN** it has a Finnish `description`, `lang` `fi`, at least one screenshot with `form_factor` `narrow` and at least one with `form_factor` `wide`, each with a `label`

#### Scenario: The screenshots load
- **WHEN** a browser fetches each screenshot's `src` from the manifest
- **THEN** each responds with status 200 and the content type `image/png`

#### Scenario: A screenshot's size matches the manifest
- **WHEN** `public/screenshots/flats-list.png` is listed with `sizes` `780x1688`
- **THEN** the PNG's own width is 780 and its height 1688; a listed size that differs from the file fails the test

### Requirement: How Kotivalo can be installed on a device
Kotivalo SHALL work out in the browser, after the page has loaded, three things about the device, and SHALL render none of the install offers on the server, so that the server and the browser render the same page:
- **installed**: Kotivalo runs as an installed app (the display mode is `standalone`, or Safari's `navigator.standalone` is true), or `appinstalled` fired on this page. No install offer is shown anywhere.
- **the platform**, from the user agent: _iOS_ (an iPhone, iPad or iPod, or a Mac with more than one touch point, an iPad in desktop mode), _Android_, or else _computer_.
- **the browser's install dialog**: the browser fired `beforeinstallprompt` and Kotivalo kept the event. Installing calls its `prompt()` once; after the user answers, the event is used up.

On iOS, installing opens the install instructions ("Install instructions for iPhone and iPad"). On Android and on a computer, installing opens the browser's install dialog when there is one. On a computer Kotivalo also offers to continue on the phone ("Continuing on the phone with a QR code"). An Android browser without the dialog (Firefox, or Chrome where Kotivalo is already installed) gets only the account page's hint to look for installing in the browser's menu.

`beforeinstallprompt` may fire before the page hydrates, so it SHALL be kept from the client entry, before React renders.

#### Scenario: A kept install prompt
- **WHEN** Chrome on Android fires `beforeinstallprompt` on a page of Kotivalo before it has hydrated
- **THEN** once hydrated the browser's install dialog is available, and the event's default handling is prevented

#### Scenario: Installing with the browser's prompt
- **WHEN** the browser's install dialog is available, the user installs from an offer and accepts the dialog
- **THEN** `prompt()` is called once, and after `appinstalled` the offers are gone and the device counts as installed

#### Scenario: Running installed
- **WHEN** Kotivalo is opened with the display mode `standalone`
- **THEN** the device counts as installed and no install offer is shown, also when `beforeinstallprompt` fires

#### Scenario: An iPad in desktop mode
- **WHEN** the user agent says `Macintosh` and the device has 5 touch points
- **THEN** the platform is iOS

#### Scenario: A computer
- **WHEN** the user agent is Firefox on Windows
- **THEN** the platform is computer and there is no browser install dialog

#### Scenario: Android without an install prompt
- **WHEN** the user agent is Firefox on Android
- **THEN** the platform is Android and there is no browser install dialog

### Requirement: Install instructions for iPhone and iPad
On iOS, installing SHALL open a dialog, _Asenna Kotivalo iPhoneen tai iPadiin_, with three steps, each with its icon: tap ⋯ and then _Jaa_ in Safari, or the share icon when Safari shows it in the toolbar; choose _Lisää Koti-valikkoon_ (the add icon) and then _Lisää_; then open Kotivalo from the home screen. The steps follow Apple's iPhone User Guide for Safari. Under the steps it SHALL say that the installed app signs in on its own, so the user signs in there once more, and SHALL link to the guide page on installing. When the page is open in a browser inside another app (the user agent has no `Safari/` token, or carries an in-app browser's marker such as `FBAN`, `FBAV`, `Instagram` or `GSA`), the dialog SHALL instead say to open the page in Safari first, from the app's menu (_Avaa Safarissa_ or _Avaa selaimessa_), and show the steps after that. The dialog SHALL close with _Sulje_.

#### Scenario: The instructions in Safari
- **WHEN** Annika, on an iPhone in Safari, opens the install instructions
- **THEN** the dialog shows the steps _Jaa_, _Lisää Koti-valikkoon_ and opening Kotivalo from the home screen, says she signs in once more in the installed app, and links to the guide

#### Scenario: The instructions in an in-app browser
- **WHEN** Annika opens a link to Kotivalo from the Facebook app on her iPhone (user agent with `FBAN`) and opens the install instructions
- **THEN** the dialog first says to open the page in Safari from the app's menu, then shows the steps

#### Scenario: Closing the instructions
- **WHEN** Annika selects _Sulje_ in the install instructions
- **THEN** the dialog closes and the page is as it was

### Requirement: Offering to install on the sign-in page
The sign-in page's email step SHALL show a link, _Käytä Kotivaloa sovelluksena_, under the form, when Kotivalo is not installed and the platform is iOS, or Android with the browser's install dialog. On Android it SHALL open the browser's install dialog; on iOS the install instructions. It SHALL NOT be shown on the code step, on a computer, or on Android without the dialog. It SHALL have no dismissal and store nothing.

#### Scenario: The link with an install prompt
- **WHEN** a visitor opens `/sign-in` in Chrome on Android, which fires `beforeinstallprompt`
- **THEN** the email step shows _Käytä Kotivaloa sovelluksena_ under the form, and selecting it calls the event's `prompt()`

#### Scenario: The link on an iPhone
- **WHEN** a visitor opens `/sign-in` on an iPhone in Safari and selects _Käytä Kotivaloa sovelluksena_
- **THEN** the install instructions open

#### Scenario: No link when installed
- **WHEN** a visitor opens `/sign-in` in Kotivalo running installed
- **THEN** the email step has no _Käytä Kotivaloa sovelluksena_ link

#### Scenario: No link on a computer
- **WHEN** a visitor opens `/sign-in` in Firefox on Windows
- **THEN** the email step has no _Käytä Kotivaloa sovelluksena_ link

### Requirement: The install card on the flats list
The flats list SHALL show a card, _Kotivalo sovelluksena_, after the flats and before the archived flats, when all of these hold: Kotivalo is not installed, the user has at least one flat on the list, the platform is iOS, a computer, or Android with the browser's install dialog, and the card was not dismissed on this device in the last 28 days. It SHALL NOT be shown on the empty list, nor as a dialog. On Android its button _Asenna_ opens the browser's install dialog; on iOS its button _Näytä ohje_ opens the install instructions; on a computer it shows the QR code ("Continuing on the phone with a QR code") instead of a button, because receipts are photographed with the phone. Its close button _Ei nyt_ SHALL hide it and remember the day on this device (`localStorage`, nothing sent to the server); from 28 days after that day the card SHALL be shown again. Installing hides it at once.

#### Scenario: The card after the first flat
- **WHEN** Annika, in Chrome on Android that fired `beforeinstallprompt`, adds her first flat and returns to `/`
- **THEN** the card _Kotivalo sovelluksena_ is shown after her flat, with _Asenna_

#### Scenario: No card on an empty list
- **WHEN** Annika, in Chrome on Android that fired `beforeinstallprompt`, opens `/` with no flats
- **THEN** no install card is shown

#### Scenario: Dismissing the card
- **WHEN** Annika selects _Ei nyt_ on the card on 2026-12-14 and reloads `/`
- **THEN** the card is not shown

#### Scenario: The card comes back after 28 days
- **WHEN** the card was dismissed on this device on 2026-12-14
- **THEN** it is not shown on 2027-01-10, and is shown again on 2027-01-11

#### Scenario: Accepting the install hides the card
- **WHEN** Annika selects _Asenna_ on the card and accepts the browser's dialog
- **THEN** the card is gone

#### Scenario: The card on an iPhone
- **WHEN** Annika, on an iPhone in Safari with one flat, selects _Näytä ohje_ on the card
- **THEN** the install instructions open

#### Scenario: The card on a computer
- **WHEN** Annika opens `/` with one flat in Firefox on Windows
- **THEN** the card shows a QR code for Kotivalo's address and says to scan it with the phone

#### Scenario: No card when installed
- **WHEN** Annika opens `/` with one flat in Kotivalo running installed
- **THEN** no install card is shown

### Requirement: The app section on the account page
The account page SHALL have a section _Sovellus_ that is always shown and says, by device:
- installed: _Käytät Kotivaloa sovelluksena._
- Android with the browser's install dialog: what installing gives (Kotivalo on the home screen with its own icon, opening without the browser's bars) and a button _Asenna Kotivalo_ that opens the dialog
- Android without it: the same text and the hint to look for _Asenna sovellus_ or _Lisää aloitusnäytölle_ in the browser's menu
- iOS: the same text, that notifications work on an iPhone or iPad only in the installed app, and a button _Näytä ohje_ that opens the install instructions
- computer: the QR code ("Continuing on the phone with a QR code"); when the browser has an install dialog, also the button _Asenna tälle tietokoneelle_

Every state except installed SHALL link to the guide page on installing, in the user's language.

#### Scenario: The section when installed
- **WHEN** Annika opens `/account` in Kotivalo running installed
- **THEN** the section _Sovellus_ says she uses Kotivalo as an app, with no install button

#### Scenario: The section with an install prompt
- **WHEN** Annika opens `/account` in Chrome on Android that fired `beforeinstallprompt` and selects _Asenna Kotivalo_
- **THEN** the event's `prompt()` is called

#### Scenario: The section on an iPhone
- **WHEN** Annika opens `/account` on an iPhone in Safari and selects _Näytä ohje_
- **THEN** the install instructions open

#### Scenario: The section on a computer that can install
- **WHEN** Annika opens `/account` in Chrome on Windows that fired `beforeinstallprompt`
- **THEN** the section shows the QR code and the button _Asenna tälle tietokoneelle_

#### Scenario: The section in Firefox on Android
- **WHEN** Annika opens `/account` in Firefox on Android
- **THEN** the section says to look for installing in the browser's menu and links to the guide

### Requirement: Continuing on the phone with a QR code
On a computer, the QR code SHALL encode Kotivalo's address, the origin of the page with the path `/` and nothing else, never a session, code or user id, drawn as an SVG in the browser with an accessible name saying what it opens. Beside it a text SHALL say to scan it with the phone's camera to open Kotivalo there and sign in.

#### Scenario: The QR code holds only the address
- **WHEN** the QR code is drawn on `https://kotivalo.app/account` for a signed-in user
- **THEN** it encodes `https://kotivalo.app/` and nothing else

#### Scenario: The QR code has a name
- **WHEN** a screen reader reaches the QR code
- **THEN** it reads a name saying the code opens Kotivalo on the phone

### Requirement: Install outcomes in the logs
The browser SHALL log, through `clientLog` at `info`, `pwa.install_prompt_answered` with `outcome` `accepted` or `dismissed` when the user answers the browser's install dialog opened from an offer, and `pwa.installed` when `appinstalled` fires. The lines SHALL carry no other fields. Kotivalo SHALL NOT log page views, visits, offers shown or whether a session runs installed.

**No Playwright test:** the lines are the calls to `clientLog`, asserted in a component test; a Playwright test would read the same calls back from `/api/log` and fire `appinstalled` itself.

#### Scenario: Accepting the install is logged
- **WHEN** the user accepts the browser's install dialog opened from the card
- **THEN** `clientLog` gets `pwa.install_prompt_answered` with `outcome: "accepted"` and no other fields

#### Scenario: Dismissing the browser's dialog is logged
- **WHEN** the user dismisses the browser's install dialog opened from the sign-in link
- **THEN** `clientLog` gets `pwa.install_prompt_answered` with `outcome: "dismissed"`

#### Scenario: The installed event is logged
- **WHEN** the browser fires `appinstalled`
- **THEN** `clientLog` gets `pwa.installed` with no fields

#### Scenario: Showing an offer is not logged
- **WHEN** the card is shown and not used
- **THEN** `clientLog` gets no line

