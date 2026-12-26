## 1. The guidance

- [x] 1.1 Reread the Tax Administration's statement on reusing its content and record its address in design.md; if it doesn't allow this use, stop and ask the user.
- [x] 1.2 `scripts/tax-guidance.ts` with its parsing in `scripts/tax-help/guidance.ts`: fetches the three pages, finds the catalogue's sections by document and anchor, splits them into sentences and writes `features/tax-help/guidance/text.json` with the date read; `--check` compares and names what changed (design.md, decisions 1 and 8). `pnpm tax-guidance` and `pnpm tax-guidance:check` in `package.json` and CLAUDE.md; `knip.json` if needed.
- [x] 1.3 `guidance/catalogue.ts`: the sections used with their descriptions (from `valinta.mjs`), the two always included, and the sentences of the depreciation section.
- [x] 1.4 Vitest under `Keeping the guidance up to date`: `A changed section fails the check`, `Unchanged guidance passes`, `A page that can't be read fails the check`, with small saved pages; every catalogue entry has text, and ids are unique.
- [x] 1.5 `.github/workflows/tax-guidance.yml`, weekly and by hand, read-only permissions; `scripts/ci/workflows.test.ts` still passes. README, "Alerts", names it.

## 2. Asking the provider

- [x] 2.1 Check in Mistral's documentation that zero data retention covers chat completions with `mistral-small-2603` and `mistral-large-4-0`, that both are generally available, and their prices; ask the user to confirm the organization's setting. Stop if it isn't covered.
- [x] 2.2 `server/ai/ai.ts`: `AskRequest`, `Asked` and `ask`; `platform/ai.server.ts`: the Mistral adapter and the capture with `x-test-question` and `capturedQuestions` (design.md, decision 5). CLAUDE.md's AI section names the chat address, the timeouts and the header.
- [x] 2.3 `server/ai/allowance.ts`: the question counters (decision 6).
- [x] 2.4 Workers tests: `A tax question goes to the EU endpoint`, `A tax question's answer times out`, `A tax question's calls log their tokens`; content as a string and as parts, `finish_reason` `length`, the header honoured only by the capture.

## 3. Making an answer

- [x] 3.1 `features/tax-help/instructions.ts`: the two prompts and schemas of `valinta2.mjs`; `answer.ts`: the pure check of decision 4; `schemas.ts`: the question's length. The reasons `tax_question_too_short`, `tax_question_too_long`, `tax_help_not_available`, `tax_help_limit_reached` and `tax_help_unavailable` in `reasons.ts` with their messages.
- [x] 3.2 `ask-tax-question.server.ts` and `functions.ts`: the order of decision 6, the log line `tax_help.question_answered`.
- [x] 3.3 Tests under `How an answer is made from the guidance` (all five scenarios), `What tax questions log`, `The daily limit of tax questions` (`The 11th question of a day`, `Questions and pages are counted apart`, `All users together have a limit of questions`), `Tax questions come with Kotivalo Plus` (`A co-owner's Plus doesn't give questions`), `Asking a tax question` (`A question too long`) and `When a tax question fails` (`An answer cut off is not shown`).

## 4. Ready questions

- [x] 4.1 `content/ready.fi.ts`: the 12 questions and answers with their quotes. Then `ready.sv.ts` and `ready.en.ts` with the words of the term bank; missing terms through the `translate` skill.
- [x] 4.2 Vitest under `Ready tax questions`: `Every ready quote is in the guidance`; the same ids and quotes in every language.
- [ ] 4.3 Give the user the 12 Finnish answers to read, and correct them.

## 5. The page

- [x] 5.1 Messages in fi, then sv and en with the `translate` skill.
- [x] 5.2 `TaxHelpPage.tsx`, the form, the answer, the ready questions and the Plus line, and the route `year-summary/ask` (decision 10), not yet linked from anywhere. `list-reads` or the router test if they ask for it.
- [x] 5.3 Component tests: `Markup in an answer is plain text`, the three results without an answer, the focus after an answer, the quotes' language.
- [x] 5.4 Playwright in `e2e/tax-help.spec.ts`, each `describe` and `test` named after its requirement and scenario: every scenario of `The tax help page`, `Asking a tax question`, `What an answer shows` and `When there is no answer` that a browser can test, `A free user opens a ready question`, `A free user sees the Plus line instead of the form`, `The limit on the page`, `The provider fails`. Helpers in `e2e/support/tax-help.ts`, listed in its README.
- [x] 5.5 The page in the axe scan with an answer, a ready question opened and without Plus, both colour schemes. The scan of the tax pages may need splitting to stay within its time.

## 6. Privacy, terms and what Plus includes

- [x] 6.1 `privacy.{fi,sv,en}.ts` and `PRIVACY_DATE`; `terms.{fi,sv,en}.ts`, `TERMS_VERSION` 6 and `TERMS_DATE`; `docs/privacy/record-of-processing.md`. Tests `The privacy notice names the tax questions` and `The terms state that a tax answer is not advice`.
- [x] 6.2 The account page's Plus card, the Plus mark's line and the purchase page's seventh benefit, with their changed scenarios and `Tax questions are a benefit`, `The tax help's Plus line is marked`.
- [x] 6.3 CONCEPT.md §4.6: tax questions are part of Plus; the screen list gets the page.

## 7. Turning it on, the guide and the docs

- [ ] 7.1 The card at the top of the Taxes page. Playwright under `The tax help card on the Taxes page`: both scenarios.
- [ ] 7.2 With the `generate-user-guides` skill: a new page `kysy-verotuksesta.mdx` in three languages with its capture script, in the sidebar under the tax pages; `kotivalo-plus.mdx` and `tietosuoja.mdx` with the new hashes; the requirements a user can't act on in `not-in-guide.json`. `pnpm guide:check`, and capture the new page with a fresh `GUIDE_DEMO_TAG`.
- [ ] 7.3 `docs/agents/current-state.md`, and README on updating the guidance and running the evaluation.

## 8. Evaluating the answers

- [ ] 8.1 `scripts/tax-help/evaluate.ts` and `questions.ts` (decision 7), as `pnpm tax-help:evaluate`, in CLAUDE.md. A Vitest test of its scoring.
- [ ] 8.2 Ask the user for questions of their own (about 20), added before the descriptions are changed. Tell the cost and ask before the run; run it three times.
- [ ] 8.3 Give the user the answers and the result; fix the wrong ones and rerun those. Record the result in design.md.

## 9. Review and archive

- [ ] 9.1 `pnpm check:traceability` before the archive. After the last push read CI (`gh pr checks`), fix every failure in one go and push once.
- [ ] 9.2 Run the `pr-review` skill; spec questions go to the user.
- [ ] 9.3 On staging, the user asks questions with the real models on a phone, also one in Swedish and one about a holiday home.
- [ ] 9.4 `openspec archive add-tax-help` as the PR's last commit.
