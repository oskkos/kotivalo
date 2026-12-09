## 1. The Plus mark component

- [x] 1.1 `src/components/PlusMark.tsx`: `PlusMark` (`size`, `surface: 'default' | 'hero'`, optional `label`; the heavier drawing under 24 px; colours from `roles`) and `PlusLine` (the mark at 20 px, decorative, beside its text)
- [x] 1.2 Message `plus_mark_label` (*Kotivalo Plus*) in fi, sv and en
- [x] 1.3 Component tests (`PlusMark.test.tsx`): named with a label, hidden without one, the small drawing under 24 px, the hero roof colour
- [x] 1.4 `theme.test.ts`: the mark's pairs at 3:1 in both schemes (scenario "The mark keeps its contrast in both schemes")

## 2. The mark in the app

- [x] 2.1 `PlusCard`: the mark before *Kotivalo Plus* with Plus (named), the upgrade line as a `PlusLine` without it
- [x] 2.2 `ReminderSection`: the Plus note as a `PlusLine`
- [x] 2.3 `FreeLimitNotice` and `ReadOnlyBand`: the *Kotivalo Plussassa ei ole asuntorajaa* line as a `PlusLine`
- [x] 2.4 `PlanChip`: the covered chip as a light chip with the 16 px mark before *Plus*
- [x] 2.5 `ReasonAlert` and `plusLine(reason)` in `lib/reasons.ts`: the Plus line for `free_flat_limit` and `storage_quota_full`; new message `plus_storage_line`; `reason_free_flat_limit` without its last sentence; fi, sv and en (translate skill for sv/en)
- [x] 2.6 Component tests for each place (the existing `PlusCard`, `ReminderSection`, `ChooseActiveFlat`, form and `ReasonAlert` tests), the storage alert scenario in Vitest
- [x] 2.7 Playwright: `test.describe('The Plus mark in the app')` with the card, the reminders note, the new flat page, the band, the chip, the refused restore and the Swedish name scenarios, in the existing Plus specs' setup (`setPlus`)

## 3. The guide's mark and check

- [x] 3.1 `docs/guide/src/components/Plus.astro`: the mark, the word Plus and the link to the Plus page in the page's language, the name from the messages through `uiText()`
- [x] 3.2 The sidebar badge's CSS in `src/styles/theme.css` (`.plus-badge`), light and dark
- [x] 3.3 A test in `docs/guide/lib/` that `Plus.astro`'s paths equal `PlusMark`'s, and one for the link per language
- [x] 3.4 `scripts/guide/check.ts`: `plusMarks()` with `plus-mark-missing`, `plus-link` and `PLUS_MARK_EXEMPT`; Vitest in `check.test.ts` per scenario of "Plus features are marked in the guide", the sidebar scenario on the frontmatter
- [x] 3.5 Pages in fi, sv and en (generate-user-guides skill): `<Plus />` in place of the Markdown links in *Asunnot*, *Tulot ja menot*, *Dokumentit*, *Muistutukset* and *Aloitus*, a mark on the refused restore in *Asunnot*, the sidebar badge on *Muistutukset*; texts that described the yellow chip updated; `pnpm guide:check`, `pnpm guide:capture`, `GUIDE_STRICT=1 pnpm guide:build`

## 4. Finish

- [ ] 4.1 `pnpm check:traceability`, the full `pnpm test` and `pnpm test:e2e`
- [ ] 4.2 Review with the `pr-review` skill
- [ ] 4.3 `openspec archive add-plus-mark` as the PR's last commit
