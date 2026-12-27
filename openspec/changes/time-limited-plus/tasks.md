## 1. A grant can have an end

- [ ] 1.1 Add the nullable `expiresAt: instant('expires_at')` to `plusSubscriptions`, run `pnpm db:generate` and commit the migration; update the table's comment and `schema.server.test.ts`
- [ ] 1.2 Add the delete of ended grants to `cleanupStatements()` and `plus` to `CleanupCounts`, with Workers tests for the scenarios "A grant ends in the first cleanup after its end", "A grant whose end is ahead stays" and "A grant without an end stays"; update the cleanup's existing log assertions
- [ ] 1.3 Make the Plus insert in `billingRepository.sync()` replace a grant with an end (design decision 2), with a Workers test for "Paid Plus replaces a grant with an end"; "Plus granted by hand outlives the subscription" still passes
- [ ] 1.4 Return the end from the plan repository and write it in the data export, with a test for "The data export has the end of the grant"
- [ ] 1.5 Update the privacy notice in Finnish, Swedish and English with `PRIVACY_DATE`, `docs/privacy/record-of-processing.md` (1.6) and `docs/agents/current-state.md`
- [ ] 1.6 List "Plus granted for a limited time" in `docs/guide/not-in-guide.json` with the reason, and run `pnpm guide:check` and `pnpm check:changed`

## 2. The command `pnpm plus:grant`

- [ ] 2.1 Move `Run`, `wranglerError()` and `parseWranglerOutput()` from `scripts/funnel/` to `scripts/wrangler.ts` with their tests
- [ ] 2.2 Add `scripts/plus-grant/arguments.ts`, `query.ts` and `run.ts` and the entry `scripts/plus-grant.ts` (design decision 3), with unit tests for the arguments and the output, a failed run included
- [ ] 2.3 `scripts/plus-grant/query.server.test.ts`: the statement against a migrated local D1, for the scenarios of "Granting Plus with a command"
- [ ] 2.4 The package script `plus:grant`, the entry in `knip.json`, the README section "Granting Plus by hand" (the command first, then granting without an end and removing) and the command in CLAUDE.md
- [ ] 2.5 List "Granting Plus with a command" in `docs/guide/not-in-guide.json` with the reason, and run `pnpm guide:check` and `pnpm check:changed`

## 3. Review and archive

- [ ] 3.1 After the last group is pushed and CI is green, run the `pr-review` skill and settle its findings
- [ ] 3.2 `openspec archive time-limited-plus` as the PR's last commit
