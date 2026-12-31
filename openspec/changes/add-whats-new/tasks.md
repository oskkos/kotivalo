## 1. The entries and the rule for the dot

- [ ] 1.1 `src/features/whats-new/entries.ts`: the type and `ENTRIES` with December 2026 from design.md, decision 9, without imports; compare each text with the app before writing it
- [ ] 1.2 The Finnish messages of the entries and the page (`whats_new_*`), then Swedish and English with the `translate` skill; `texts.ts` with the message functions by id
- [ ] 1.3 `src/features/whats-new/news.ts`: `unseenBig(entries, seen)`, `isNewer(entries, id, seen)` and the entries grouped by month (decisions 3 and 4)
- [ ] 1.4 Vitest: "The entries of what is new" against the messages and the guide's files, "The months are in order", and the scenarios of "The dot for what is new" that need no database, each with a list of its own
- [ ] 1.5 `pnpm check:changed`, commit `feat(whats-new): the entries and what counts as unseen`

## 2. What the user has seen

- [ ] 2.1 `whats_new_seen` on `user` in `schema.ts`, `pnpm db:generate`, the migration committed; the field in `platform/auth.server.ts`, `demo-auth.server.ts` and `AuthUser`
- [ ] 2.2 `user.repository.server.ts`: `setFirstName` stores the newest entry, `anonymiseStatements` clears it, `setWhatsNewSeen`; `planRepository.usesPlus(userId)` in one query
- [ ] 2.3 `whats-new.server.ts` and `functions.ts`: `markWhatsNewSeen`, checking the session, only forward, logging `whats_new.seen` (decision 5); `hasNews` in `getSignedInUser`, false in the demo (decision 4); the `vi.mock` for the new functions in `src/router.test.ts`
- [ ] 2.4 The account file of the data export has the entry (`data-export`, "What is new in the data export")
- [ ] 2.5 The privacy notice in three languages with `PRIVACY_DATE`, and `docs/privacy/record-of-processing.md`
- [ ] 2.6 The test hook `POST /api/test/whats-new?email=…&seen=…` in `test-inbox.server.ts` with its route, 404 when the hooks are closed; CLAUDE.md's list of hooks
- [ ] 2.7 Workers tests: the scenarios of "Opening the page marks what is new as seen" and "A new account has nothing new" on the server, the Plus and covered flat cases, the demo, the deletion, the export, the hook; the query count of `/` in `src/routes/index.server.test.ts` with only a Plus entry unseen
- [ ] 2.8 `docs/agents/current-state.md`; `pnpm check:changed`, commit `feat(whats-new): keep what the user has seen`

## 3. The page, the row and the dot

- [ ] 3.1 The dot in `components/` with its context, given by `SignedInFrame` (decisions 4 and 7), in `BottomNav` and `SideNav` with the accessible name; its contrast in `theme.test.ts`
- [ ] 3.2 `WhatsNewPage.tsx` and the route `_authed/account_.whats-new.tsx`: months, big entries, improvements, the Plus mark, the guide's links, the back button; marking as seen on opening; `sectionFor`
- [ ] 3.3 `WhatsNewRow.tsx` on the account page between the profile and the *Kotivalo Plus* card
- [ ] 3.4 Component tests: the row with an improvement as the newest entry, a month without improvements, the Plus mark's name
- [ ] 3.5 Playwright `e2e/whats-new.spec.ts` (mobile) with a helper `e2e/support/whats-new.ts` listed in its `README.md`: the page, the row, the dot and its clearing, a new account without a dot, the demo; the side navigation's scenarios in `e2e/wide-screen.spec.ts`; the account page's new scenario; the axe scan of the page
- [ ] 3.6 `docs/agents/current-state.md`; the added and edited Playwright specs locally, `pnpm check:changed`, commit `feat(whats-new): a page of what is new, with a dot on the account`

## 4. Every proposal says what is new

- [ ] 4.1 `scripts/news/check.ts`: reading the section and `checkNews()`; `scripts/check-news.ts`; `pnpm news:check` in `package.json` (decision 8)
- [ ] 4.2 Vitest `scripts/news/check.test.ts`: every scenario of "Every proposal says what is new"
- [ ] 4.3 `pnpm news:check` in the `traceability` job of `.github/workflows/ci.yml`
- [ ] 4.4 `openspec/config.yaml`: the section in `rules.proposal`, the entry with its translations on top of the list in `rules.tasks`; CLAUDE.md: the command, and the rule beside the user guide's under "Commits within a change"; `.claude/agents/pr-reviewer.md`: compare the section's size and text with what the pull request does
- [ ] 4.5 `pnpm check:changed`, `pnpm news:check`, commit `ci(whats-new): check that every proposal says what is new`

## 5. The user guide

- [ ] 5.1 With the `generate-user-guides` skill: a part on *Mitä uutta* in `aloitus.mdx` and its `sv/` and `en/` pages, with a screenshot; the changed hashes of the `account`, `navigation`, `plus` and `privacy` requirements on the pages that cite them; "The entries of what is new", "Every proposal says what is new" and "What is new in the data export" in `not-in-guide.json` with reasons
- [ ] 5.2 `pnpm guide:check`; capture `aloitus` locally with a fresh `GUIDE_DEMO_TAG` and look at the three languages
- [ ] 5.3 Commit `docs(guide): what is new in the app`

## 6. Review and archive

- [ ] 6.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [ ] 6.2 Run the `pr-review` skill and handle its findings
- [ ] 6.3 Read `pnpm check:traceability`'s pending lines for this change: none left
- [ ] 6.4 `openspec archive add-whats-new` as the PR's last commit, `docs(openspec): archive add-whats-new`; `pnpm news:check` passes on the archived change
