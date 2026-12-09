## Why

Nothing in the app or the user guide marks what needs Kotivalo Plus (#195, part of #89). The Plus card and the chips are text only, and the guide mentions Plus only in running text, so a user can't tell at a glance which features come with Plus, or find in the app what the guide describes as a Plus feature.

## What Changes

- A Plus mark of Kotivalo's own, drawn in the logo's style: the logo's sun under its roof, with a plus in the sun (the Design canvas's *Plus-merkki* board, mark A). Colours from the palette roles in both colour schemes, with a heavier drawing under 24 px. Its accessible name, *Kotivalo Plus*, comes from the messages.
- The mark in the app, as one shared component:
  - the account page's Plus card: before *Kotivalo Plus* with Plus, on the upgrade line without it
  - the *Ilmoitukset* section's note that reminders come with Kotivalo Plus
  - the new flat page at the free tier's limit (`FreeLimitNotice`) and the *Vain luku* band, on a line saying Kotivalo Plus has no flat limit
  - the error alerts `free_flat_limit` and `storage_quota_full`, on a line about what Kotivalo Plus gives; `reason_free_flat_limit` loses its last sentence, which moves to that line
  - the *Plus* chip on a covered flat's card becomes a light chip with the mark before the word, in place of the yellow chip
- The mark in the guide:
  - a `<Plus />` component beside `Ui` and `Shot`: the mark and the word Plus as a link to the *Kotivalo Plus ja ilmaisversio* page in the page's language. It replaces the Markdown links "(katso [Kotivalo Plus ja ilmaisversio](/kotivalo-plus/))" in *Asunnot*, *Tulot ja menot*, *Dokumentit*, *Muistutukset* and *Aloitus*, and marks the restore refused at the free limit in *Asunnot*
  - a Plus badge with the mark in the sidebar on a page about a Plus-only feature (today *Muistutukset sähköpostiin*), from the page's frontmatter `sidebar.badge`
  - the same marks in Finnish, Swedish and English
- `pnpm guide:check` fails on a page that cites a `plus` or `reminders` requirement without a `<Plus />` mark, and on a Markdown link to the Kotivalo Plus page in running text, except on the Kotivalo Plus page itself and the front page's list of pages.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plus`: a new requirement, "The Plus mark in the app": the mark, its places and its accessible name.
- `user-guide`: a new requirement, "Plus features are marked in the guide": the `<Plus />` mark, the sidebar badge and the check.

## Impact

- **Tables:** none. No migration, no new personal data: the privacy notice and `TERMS_VERSION` stay as they are.
- **UI screens:** the account page (*Kotivalo Plus* card, *Ilmoitukset*), the flats list's cards, a read-only flat's details page, the new flat page at the limit, the archive and restore dialogs' `free_flat_limit` alert, and the entry and document forms' `storage_quota_full` alert. Design canvas: the *Plus-merkki* board (mark A and the light chip chosen on 2026-12-09); the other screens have no Plus mark on the canvas.
- **Code:** a new `src/components/PlusMark.tsx` (the mark and the mark-with-line pattern), `PlanChip.tsx`, `PlusCard.tsx`, `FreeLimitNotice.tsx`, `ReadOnlyBand.tsx`, `ReminderSection.tsx`, `ReasonAlert.tsx`; `theme.test.ts` gets the mark's colour pairs.
- **Messages:** `plus_mark_label` (*Kotivalo Plus*), the storage line, and the shortened `reason_free_flat_limit`, in fi, sv and en.
- **Guide:** `docs/guide/src/components/Plus.astro`, the badge's CSS in `src/styles/theme.css`, the five pages in three languages, `scripts/guide/check.ts` and its tests. Screenshots of the changed screens are recaptured by CI.
