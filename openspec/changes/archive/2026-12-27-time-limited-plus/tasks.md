## 1. A grant can have an end

- [x] 1.1 Add the nullable `expiresAt: instant('expires_at')` to `plusSubscriptions`, run `pnpm db:generate` and commit the migration; update the table's comment and `schema.server.test.ts`
- [x] 1.2 Add the delete of ended grants to `cleanupStatements()` and `plus` to `CleanupCounts`, with Workers tests for the scenarios "A grant ends in the first cleanup after its end", "A grant whose end is ahead stays" and "A grant without an end stays"; update the cleanup's existing log assertions
- [x] 1.3 Make the Plus insert in `billingRepository.sync()` replace a grant with an end (design decision 2), with a Workers test for "Paid Plus replaces a grant with an end"; "Plus granted by hand outlives the subscription" still passes
- [x] 1.4 Return the end from the plan repository and write it in the data export, with a test for "The data export has the end of the grant"
- [x] 1.5 Update the privacy notice in Finnish, Swedish and English with `PRIVACY_DATE`, `docs/privacy/record-of-processing.md` (1.6) and `docs/agents/current-state.md`
- [x] 1.6 List "Plus granted for a limited time" in `docs/guide/not-in-guide.json` with the reason, and run `pnpm guide:check` and `pnpm check:changed`

## 2. The statement in the README

- [x] 2.1 Add the statement for a grant with an end to the README, "Granting Plus by hand", and run it against a migrated local D1: a new grant, a repeated one, a paid subscription and an unknown address

## 3. Review and archive

- [x] 3.1 After the last group is pushed and CI is green, run the `pr-review` skill and settle its findings
- [x] 3.2 `openspec archive time-limited-plus` as the PR's last commit
