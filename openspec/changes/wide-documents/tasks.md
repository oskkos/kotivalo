## 1. A document and its file beside the documents

- [x] 1.1 `components/PdfPreview.tsx`, used by `DocumentDetails.tsx` and `TransactionDetails.tsx` from `lg`, and a larger image. Message for the frame's name in fi, sv and en. Verify: component tests
- [x] 1.2 `?group=` in the routes, `shownGroup()` in `kinds.ts`; `components/DetailsPanel.tsx`, shared with the entries; `DocumentsPage.tsx` with `selected`, *Lisää dokumentti* at the top from `lg`; the details route loads the list too. Verify: component tests
- [x] 1.3 Playwright: the scenarios of the three new requirements and the changed one of "The documents page"
- [x] 1.4 Guide `dokumentit.mdx` and `tulot-ja-menot.mdx` in three languages, `docs/agents/current-state.md`

## 2. Archive

- [ ] 2.1 CI green on the last push; the `pr-review` skill run and its findings handled
- [ ] 2.2 `openspec archive wide-documents` as the PR's last commit
