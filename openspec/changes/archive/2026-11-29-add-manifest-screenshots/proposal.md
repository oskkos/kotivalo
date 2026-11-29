## Why

Chrome shows a plain install dialog for Kotivalo, with only the icon and the name, and DevTools (Application → Manifest) warns that the richer dialog needs screenshots. With screenshots and a description in the manifest, installing shows pictures of the app and what it does, like an app store (#62). The user guide's demo data and capture (`docs/guide/capture`, from add-user-guide) now make the screenshots cheap to take from the real app and to redraw when the screens change.

Decided with the user on 29.11.2026:
- **The desktop screenshot** is the app as it is at 1280 × 800, although the layout for wide screens (#74) is not done yet.

## What Changes

- **Screenshots in `public/manifest.webmanifest`:**
  - four phone screenshots (`form_factor: "narrow"`), taken at 390 × 844: the flats list, a flat's details, the Tenancy page and the year summary
  - one desktop screenshot (`form_factor: "wide"`), taken at 1280 × 800: the flats list
  - each with `sizes`, `type` and a Finnish `label` for screen readers
- **A Finnish `description`** in the manifest, and `lang: "fi"`. The manifest isn't localised, as the issue says.
- **Generated, not taken by hand:** `pnpm screenshots:generate` signs in the guide's demo accounts, fills in their data if needed and saves the screenshots to `public/screenshots/`. The PNGs are committed, like the icons from `pnpm icons:generate`, and redrawn when the main screens change.
- **The user guide:** unchanged. The new requirement is listed in `docs/guide/not-in-guide.json`, because the browser shows the pictures and the user does nothing with them.
- **Not included:** a desktop layout (#74), screenshots in Swedish or English, and redrawing the screenshots in CI.

## Capabilities

### New Capabilities

- `installable-app`: installing Kotivalo as an app. This change adds its first requirement, the screenshots and description the install dialog shows. The manifest's icons, the service worker and the offline page predate the specs and are not written up here.

### Modified Capabilities

None.

## Impact

- **Tables:** none.
- **App code:** none. `public/manifest.webmanifest` and the new `public/screenshots/*.png` are static files served as they are.
- **UI screens:** the browser's install dialog only. No Design canvas screen; the screenshots show the existing screens as built.
- **New code outside the app:**
  - `docs/guide/capture/manifest.screens.ts` and its Playwright config, sharing the guide's demo setup and web server
  - the root script `screenshots:generate`
- **Dependencies:** none.
- **CI:** no new job. The screenshots are committed, and a test checks that the manifest and the files agree.
- **Free plans:** five PNG files served by the Worker's static assets, which are free on the Workers Free plan.
