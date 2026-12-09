## Context

Kotivalo Plus (#89) landed as text: the account page's plum *Kotivalo Plus* card, a yellow *Plus* chip on a covered flat's card (`PlanChip.tsx`), the *Vain luku* band, the new flat page at the limit (`FreeLimitNotice.tsx`), the *Ilmoitukset* note (`ReminderSection.tsx`) and the reasons `free_flat_limit` and `storage_quota_full` shown by `ReasonAlert`. The guide (`docs/guide/`) mentions Plus in running text with a Markdown link to *Kotivalo Plus ja ilmaisversio*.

The mark was drawn on the Design canvas's *Plus-merkki* board on 2026-12-09, and the user chose mark A (the logo's sun under its roof, a plus in the sun) and a light chip for covered flats. The board shows the mark's sizes, its colours on each surface in both schemes and the places it goes.

## Goals / Non-Goals

**Goals:**
- One mark, one component, the same drawing in the app and the guide.
- Colours from palette roles, so the dark scheme works without a second component.
- The guide's marks enforced by `pnpm guide:check`, so they follow the specs.

**Non-Goals:**
- Buying Plus or a link from the mark to a purchase page (#185).
- Marking the Plus page in the guide or the Plus card's own title for a free user (*Ilmaisversio*).
- Changing the app icons, favicon or email logo.

## Decisions

### 1. The mark is an inline SVG component in `src/components/PlusMark.tsx`

`LogoMark` in `components/Logo.tsx` draws the sun and the roof as an inline SVG coloured with `roles` (CSS variables in `style`). `PlusMark` does the same with the plus added, so it follows the colour scheme with no JavaScript and renders the same on the server and in the browser.

- `size` (px). Under 24 px it draws the heavier variant from the board: a bigger sun (r 22) and roof and plus strokes of 8 and 7 units, because the 6-unit roof is a 1.5 px line at 16 px.
- `surface`: `default` (page and cards: roof `text.primary`), `hero` (the plum header card: roof `hero.contrastText`). The sun is `accent.main` and the plus `accent.contrastText` on every surface.
- `label`: when given, the SVG is `role="img"` with that name; otherwise `aria-hidden`. Callers pass `m.plus_mark_label()` where the mark stands alone.

Alternatives: an MUI icon (`WorkspacePremium`) was rejected by the user in favour of a mark of our own; an `<img>` of a static SVG can't follow the colour scheme.

The yellow-surface variant on the board (plum sun, yellow plus) isn't built: the chip that needed it became a light chip.

### 2. A `PlusLine` for "the mark, then a sentence about Plus"

Five places show the same pattern, so `components/PlusMark.tsx` also exports `PlusLine`: the mark at 20 px, decorative, and the text beside it, aligned to the first line. The line is plain text in the flow of its card or alert, so its colour comes from the surface around it.

- `FreeLimitNotice` and `ReadOnlyBand`: `m.plus_free_limit_plus()` (*Kotivalo Plussassa ei ole asuntorajaa.*), the band gaining the line.
- `ReminderSection`: `m.reminder_plus_note()` as a `PlusLine`.
- `PlusCard`: with Plus, a 30 px mark with `surface="hero"` before the title; without Plus, the upgrade line (`plus_card_upgrade`) as a `PlusLine` on the hero surface.
- `ReasonAlert`: a map from reason to Plus line in `lib/reasons.ts` (`plusLine(reason)`: `free_flat_limit` → *Kotivalo Plussassa ei ole asuntorajaa.*, `storage_quota_full` → a new `plus_storage_line` with the formatted 5 GB). `reason_free_flat_limit` drops its last sentence, which the line now says, so the text isn't said twice.

Alternative: putting the mark inside the reason messages: messages are text, and the mark is an element.

### 3. The covered chip becomes light

`PlanChip`'s `covered` chip changes from `accent.main` background to `background.paper` with a `line.control` border, the mark at 16 px (decorative) and the word *Plus* (`plus_covered_chip`), matching the board. The *Vain luku* chip stays as it is.

### 4. Contrast in `theme.test.ts`

The mark's identifying parts get named pairs at 3:1 (icons), in both schemes: the roof `text.primary` on `background.default` and `background.paper`, `hero.contrastText` on `hero.main`, and the plus `accent.contrastText` on `accent.main`. Most already pass as text pairs; naming them keeps the mark's contrast from depending on another test's reason. The sun is decoration, as in the logo, and isn't checked against the page.

### 5. The guide's `<Plus />` and the badge

- `docs/guide/src/components/Plus.astro`: the same SVG paths, copied from `PlusMark` (the guide can't import React components and the drawing is a few lines), coloured with the guide's CSS variables (`--sl-color-text` for the roof, the brand yellow and plum from `theme.css`), the word Plus from the messages' `plus_covered_chip`, the name `plus_mark_label` through `uiText()` in the page's language, and a link to `kotivalo-plus/` under the page's locale (`/`, `/sv/`, `/en/`; a fallback page uses Finnish, as `Ui` does).
- The sidebar badge: Starlight's frontmatter `sidebar: { badge: { text: 'Plus', class: 'plus-badge' } }`. The mark is drawn by CSS in `theme.css` (`.plus-badge::before` with the SVG as a mask on the text colour, and the sun as a second layer), so the badge follows the guide's light and dark themes.
- A test in `docs/guide/lib/` keeps the guide's paths the same as `PlusMark`'s (one exported path constant read by both would cross the app/guide boundary; a test comparing the two strings doesn't).

### 6. The check

`scripts/guide/check.ts` gets a `plusMarks(pages)` pass, pure over the parsed pages like the others:
- a page whose `requirements` include `spec: plus` or `spec: reminders` and whose body has no `<Plus` → `plus-mark-missing`
- a Markdown link whose target is `kotivalo-plus/` under any locale → `plus-link`
- exempt: the slug `kotivalo-plus` and `index`, in every language (a constant `PLUS_MARK_EXEMPT`)

Today the first rule catches *Muistutukset* only; the second catches *Asunnot*, *Tulot ja menot*, *Dokumentit*, *Muistutukset* and *Aloitus*, which is exactly the set the issue names plus the account card's description.

## Risks / Trade-offs

- [The storage line tells a Plus holder whose 5 GB is full that Plus has 5 GB] → acceptable: it is true and says what the limit is; the form doesn't know the plan, and passing it would add a read for one sentence.
- [The guide's copy of the SVG drifts from the app's] → the path test in decision 5.
- [Screenshots in the guide change (account page, flats list, band)] → captured by CI; no committed shots.
- [A requirement hash cited by `kotivalo-plus.mdx` changes] → none does: the change only adds requirements.

## Migration Plan

No data. Deploys with the app; the guide deploys with its workflow. Rollback is a revert.

## Open Questions

- Swedish and English for `plus_storage_line` and the shortened `reason_free_flat_limit` need a fluent speaker's review, like the other Plus texts.
