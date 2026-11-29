## Context

Kotivalo is an installable app (#60): `public/manifest.webmanifest` with icons, the service worker `public/sw.js` and an offline page. Chrome shows its richer install dialog, with pictures and a description, only when the manifest has screenshots: phone screenshots for phones and a `form_factor: "wide"` screenshot for desktops.

The user guide (add-user-guide) built what taking the screenshots needs:
- two demo accounts with presentable, fictional data filled in through the app's own forms (`docs/guide/capture/demo.setup.ts`)
- a Playwright config that builds the app and serves it with `vite preview` (`docs/guide/playwright.config.ts`)
- a local rerun that reuses the saved sessions, and `GUIDE_DEMO_TAG` for fresh demo accounts

The app is laid out for phones only; #74 adds a desktop layout later. The user chose a real desktop screenshot of the app as it is (proposal.md).

## Goals / Non-Goals

**Goals:**
- **The richer install dialog:** phone and desktop screenshots, labels and a description in the manifest.
- **Redrawn by a command:** the screenshots come from the built app with the demo data, never by hand.
- **Checked by tests:** the manifest and the committed files can't drift apart unnoticed.

**Non-Goals:**
- **A desktop layout:** #74. Its change redraws the wide screenshot.
- **Other languages:** the manifest is not localised (one file for every visitor), so the screenshots and description are Finnish.
- **Redrawing in CI:** see decision 1.
- **Writing up the rest of the installable app** (icons, service worker, offline page) as requirements.

## Decisions

### 1. Committed screenshots, redrawn by `pnpm screenshots:generate`

The PNGs are in `public/screenshots/` and committed, like the icons from `pnpm icons:generate`.

**Alternative considered:** capturing them in the deploy job. That makes every deploy build the app twice, fill in the demo data through the UI and depend on it: a broken capture would stop a deploy. The screenshots change only when the main screens do, so a command run then is enough. The cost is that a screen change can leave a screenshot slightly out of date until someone reruns the command; the redraw is one command, and CLAUDE.md says when to run it.

### 2. A Playwright config of its own, sharing the guide's demo setup

- **The shared part:** `docs/guide/capture/base-config.ts` holds what the guide's config and the new one share: the `webServer`, the phone `use` options and the `demo` setup project. `docs/guide/playwright.config.ts` is rewritten on top of it with no change in behaviour.
- **The new config:** `docs/guide/playwright.manifest.config.ts` has the `demo` project and a project `manifest`, which runs `capture/manifest.screens.ts` with Annika's saved session (Jussi's for the year summary) and `locale: 'fi-FI'`.
- **Kept apart from the guide:**
  - The new file isn't a `*.capture.ts`, so the guide's `fi` project and its screenshot id scan don't see it.
  - The new config has no global setup, so running it doesn't empty the guide's shots folder.
- **The command:** the root script `screenshots:generate` runs `playwright test --config docs/guide/playwright.manifest.config.ts`.

### 3. The screens and sizes

| File | Form factor | Viewport × scale | Pixels | Screen |
| --- | --- | --- | --- | --- |
| `flats-list.png` | narrow | 390 × 844 × 2 | 780 × 1688 | the flats list with this month's rent |
| `flat-details.png` | narrow | 390 × 844 × 2 | 780 × 1688 | Koivukatu's details page |
| `tenancy.png` | narrow | 390 × 844 × 2 | 780 × 1688 | Koivukatu's Tenancy page |
| `year-summary.png` | narrow | 390 × 844 × 2 | 780 × 1688 | Jussi's year summary of last year |
| `desktop-flats-list.png` | wide | 1280 × 800 × 1 | 1280 × 800 | the flats list |

- **The screen:** each is the top of the screen as on the phone, not a full-page image: the dialog shows it like a phone screen.
- **Chrome's limits:** each side between 320 and 3840 px, and the long side at most 2.3 times the short one. 1688 / 780 is 2.16.
- **PNG:** as Playwright writes it. Five files of a few hundred kilobytes each; they are loaded only by the install dialog, and the service worker doesn't cache them.
- **This month's rent:** the demo data pays the rent up to the month before, for the guide. Before the shots, `manifest.screens.ts` records Koivukatu's rent for this month unless it is already paid, so the first pictures a new user sees don't lead with overdue rent. Afterwards it deletes this month's payments again, also after a failed run, because a local database is shared with the guide's capture, which shows this month unpaid; the demo data never pays this month, so each such payment is from a manifest run. The guide's capture checks that the month is unpaid before its shot, so a payment left by an interrupted run fails the capture instead of giving a wrong picture.
- **The year summary:** opened with `?year=<last year>`, so it shows a full year of figures. It is Jussi's, the co-owner of Koivukatu only: Annika's leads with Satamakatu's unrecorded rent and missing housing company details, which the guide's deposit page needs.

### 4. The manifest's text

- **The description:** "Valoa vuokranantajan arkeen. Kotivalo kokoaa vuokra-asuntojen vuokrat, vuokralaiset, kulut ja kuitit yhteen ja laskee jokaisen omistajan veroilmoituksen lomakkeen 7H luvut."
- **The labels:** one short Finnish sentence each, e.g. "Asuntolista ja tämän kuun vuokrat".
- **The rule on UI text:** it covers the app's messages; the manifest has always been a static file outside Paraglide, so its text stays there, as the issue says.

### 5. Tests

- **Vitest** (`src/manifest.test.ts`, `unit` project) reads the manifest and the PNG files from disk:
  - the description, the language and both form factors, each screenshot with a label
  - each listed size equal to the PNG's own width and height, read from its header
  - Chrome's limits from decision 3
- **Playwright** (`e2e/install.spec.ts`) fetches the served manifest and each screenshot: status 200 and `image/png`.

The capture itself is not run in CI (decision 1), so a capture script that breaks is noticed the next time someone runs the command.

## Risks / Trade-offs

- **[Screenshots go out of date]** → A screen change doesn't fail any test. CLAUDE.md lists `pnpm screenshots:generate` with when to run it, next to `pnpm icons:generate`; #74 and UI changes to the four screens rerun it.
- **[A stretched desktop screenshot]** → The user chose it; #74's change replaces it.
- **[A dated screenshot]** → The demo data is relative to the day the command runs, so the month names in a screenshot show when it was taken. Nobody reads them as current data in an install dialog.
- **[Repository size]** → About 1–2 MB of PNGs per redraw in Git history. Acceptable at this rate of change.

## Migration Plan

No data changes. The manifest and the files go live with the deploy; browsers pick up the new manifest when they next fetch it.
