## Why

Kotivalo is installable as an app (manifest, service worker, the richer install dialog's screenshots), but nothing tells a user so (#230). Chrome shows only an icon or a menu item, iOS Safari never offers it, and Firefox has no reliable install on desktop. On an iPhone, push reminders and change notifications (#193, #198) work only in the installed app, so not installing means not getting them. The app offers nothing of its own: no `beforeinstallprompt` or `appinstalled` handling and no guide page.

## What Changes

- **A quiet link on the sign-in page**, under the email form: _Käytä Kotivaloa sovelluksena_. On Chromium it opens the browser's install dialog (`prompt()`), on an iPhone or iPad the install instructions. It is the best moment on iOS, where the installed app keeps its own storage: installing before signing in means signing in once, not twice. Hidden when Kotivalo runs installed or the browser offers no way to install. No dismissal: it is a link, not a card.
- **Install instructions for iPhone and iPad**, a dialog: tap Share, choose _Lisää Koti-valikkoon_, open Kotivalo from the home screen and sign in there once more. In an in-app browser (Gmail, Outlook, Facebook) it says to open the page in Safari first.
- **An install card on the flats list**, below the flats, never on an empty list and never as a modal: shown when the user has at least one flat, Kotivalo isn't running installed, there is a way to install on this device, and the card wasn't dismissed on this device in the last 28 days (`localStorage`). On a phone it installs (Chromium) or opens the instructions (iOS); on a computer it shows a QR code to continue on the phone, where receipts are photographed.
- **An _Sovellus_ section on the account page**, always there: _Käytössä sovelluksena_ when installed; otherwise an install button, the iOS instructions, or the browser menu hint, by device; on a computer also the QR code. It links to the guide page.
- **The push switch's "can't show notifications" note** links to the install instructions on an iPhone or iPad.
- **Logging**: `pwa.install_prompt_answered` (accepted or dismissed) and `pwa.installed`, through `clientLog`, with no other fields. No per-session or per-visit event: the privacy notice says Kotivalo has no analytics, and a funnel over 7 days of logs and a few users would tell little.
- **Privacy notice**: the cookies paragraph also says what the browser keeps on the device (the dismissed card, the last flat of the new entry form), none of it sent to Kotivalo. Not a new kind of personal data processed by Kotivalo; `TERMS_VERSION` is not raised.
- **User guide**: a page _Asenna Kotivalo puhelimeen_ in fi/sv/en, with the app's own card, section and iOS instructions captured (the iOS ones with an iPhone user agent). The system's own install dialog and share sheet can't be captured by Playwright and are described in words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `installable-app`: offering to install (sign-in link, flats list card, account section), the iOS instructions, the QR code, the install log lines.
- `account`: the account page lists the _Sovellus_ section.
- `reminders`: on an iPhone or iPad the "can't show notifications" note links to the install instructions.
- `privacy`: the notice says what the browser keeps on the device.

## Impact

- **Tables**: none. The dismissal lives in the browser's `localStorage`; the server stores nothing new.
- **UI screens**: sign-in (email step), flats list, account page, the push switch in the account page's _Ilmoitukset_ section, a new instructions dialog. The Design canvas has no screen for any of the new parts; they follow the existing card and section styles.
- **Code**: an install store in `src/lib/` (keeps `beforeinstallprompt` from before hydration, `appinstalled`, standalone detection, device detection from the user agent), started from the client entry; components in a new `src/features/install/`; `PropertyList.tsx`, `AccountPage.tsx`, `SignInPage.tsx`/`EmailStep.tsx`, `ReminderSection.tsx`; privacy content fi/sv/en and `PRIVACY_DATE`; `docs/privacy/record-of-processing.md` (device storage note).
- **Dependency**: `uqr` (QR code as SVG, no dependencies, runs in the browser and Workers).
- **Messages**: fi/sv/en through the translate skill; the iOS menu names (_Jaa_, _Lisää Koti-valikkoon_) are Apple's own strings and need a source in each language.
- **Guide**: a new page with its capture script; `docs/guide` index and the account page's link.
- **Not included**: `related_applications` in the manifest (only if a Play version is ever made); a per-account record of "has installed", which would stop the card in iOS Safari for users who installed (iOS keeps the installed app's storage apart, so Safari can't tell) but would be a new column; dismissal is the answer for now.
