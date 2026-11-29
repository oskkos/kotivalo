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

