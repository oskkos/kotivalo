## 1. The file on the page

- [ ] 1.1 `components/PdfPreview.tsx`, used by `DocumentDetails.tsx` and `TransactionDetails.tsx` from `lg`, and a larger image. Message for the frame's name in fi, sv and en. Verify: component tests
- [ ] 1.2 Playwright: the scenarios of "A document's file on the page on wide screens" and "A PDF receipt on the page on wide screens"
- [ ] 1.3 Guide `tulot-ja-menot.mdx` in three languages

## 2. The documents beside the open one

- [ ] 2.1 `?group=` in the routes, `shownGroup()` in `kinds.ts`. Verify: `kinds.test.ts`, `DocumentsPage.test.tsx`
- [ ] 2.2 `DocumentsPage.tsx` with `selected`, *Lisää dokumentti* at the top from `lg`; the details route loads the list too. Verify: component tests
- [ ] 2.3 Playwright: the scenarios of "A document beside the documents on wide screens" and the changed one of "The documents page"
- [ ] 2.4 Guide `dokumentit.mdx` in three languages, `docs/agents/current-state.md`

## 3. Archive

- [ ] 3.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [ ] 3.2 `openspec archive wide-documents` as the PR's last commit
