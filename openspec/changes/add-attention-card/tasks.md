## 1. The rules of what needs attention

- [x] 1.1 `src/features/attention/items.ts`: the types (`AttentionItem` per kind, `AttentionInput`) and `attentionItems(input)`: the deposit, unpaid rent (one item per tenancy, from January of the previous year), tenancy ending (14 days, no next tenancy), no charges, treatment not set and housing company details missing, for flats not archived and `canRecordIn`; ordered by kind, date and street address (design.md, decisions 1–4)
- [x] 1.2 `attentionRows(items)` and `ATTENTION_ROWS_SHOWN` (5): rows one by one, or a group per kind found on two or more flats (decision 6)
- [x] 1.3 `attentionPath(item)`: each kind's page, with the rent payments page's year for several months
- [x] 1.4 Vitest `items.test.ts`: every scenario of "What needs attention", "A deposit not returned needs attention", "Unpaid rent needs attention", "A tenancy ending needs attention", "Missing flat details need attention" and "Grouping what needs attention", named after the spec
- [x] 1.5 `pnpm check:changed`, commit `feat(attention): work out what needs attention across the flats`

## 2. Loading it for the signed-in user

- [x] 2.1 `src/features/attention/attention.server.ts`: `getAttention(deps)` reads the flats with access, the plan summary, `loadTenancyData`, the charges with treatments and the deposit returns, with a fixed number of queries (decision 7), and returns the items with today
- [x] 2.2 `functions.ts`: the server function `getAttention`, checking the session
- [x] 2.3 Workers tests `attention.server.test.ts` against local D1: a free owner's items, a member with and without recording rights, a read-only flat over the free tier's limit, an archived flat, and the number of queries for 90 flats
- [x] 2.4 `docs/agents/current-state.md`: the attention feature, its files and functions
- [x] 2.5 `pnpm check:changed`, commit `feat(attention): load what needs attention for the flats list`

## 3. The card, the row and the dialog on the flats list

- [x] 3.1 `AttentionList.tsx` (rows, groups with `aria-expanded`, each item a link through `attentionPath`), `AttentionCard.tsx` (from 1200 px) and `AttentionRow.tsx` with its `Dialog` (narrower), shown by CSS (decision 8); component tests for the group opening and the dialog closing on an item
- [x] 3.2 Messages in `messages/fi.json` first, then `sv.json` and `en.json` with the `translate` skill, using the term bank's words; the `term-critic` review if the term bank changes
- [x] 3.3 `PropertyList.tsx`: the slot `attention`, the card under `summary` in the right column and the row after `summary`; the right column when either is shown (layout, "The flats list on wide screens", "The flats grid on wide screens")
- [x] 3.4 `src/routes/index.tsx`: load `getAttention` in parallel with the list's other loaders and pass the card and the row
- [x] 3.5 Playwright `e2e/attention.spec.ts` (mobile and, for the card, a 1280 × 800 viewport): "The attention card on wide screens", "The attention row on narrow screens", and a browser test for each requirement of the `attention` spec; the changed layout scenarios in `e2e/wide-screen.spec.ts`; existing flats list tests at 1280 px whose layout the card changes get flats with charges and housing company details
- [x] 3.6 Run the Playwright specs added or edited locally, then `pnpm check:changed`, commit `feat(attention): show what needs attention on the flats list`

## 4. The user guide

- [x] 4.1 With the `generate-user-guides` skill: a part on *Vaatii huomiota* in `docs/guide/src/content/docs/asunnot.mdx` and its `sv/` and `en/` pages, citing the `attention` requirements (`pnpm guide:hash attention`) and the changed `layout` hashes; the capture script `docs/guide/capture/asunnot.capture.ts` takes the card
- [x] 4.2 `pnpm guide:check`; capture `asunnot` locally with a fresh `GUIDE_DEMO_TAG` and look at the Finnish, Swedish and English screenshots
- [x] 4.3 Commit `docs(guide): describe what needs attention on the flats list`

## 5. Review and archive

- [ ] 5.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [ ] 5.2 Run the `pr-review` skill and handle its findings
- [ ] 5.3 `openspec archive add-attention-card` as the PR's last commit, `docs(openspec): archive add-attention-card`
