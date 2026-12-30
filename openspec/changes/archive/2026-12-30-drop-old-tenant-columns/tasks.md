## 1. Drop the old columns

- [x] 1.1 Before starting: the deploy of PR #368 is done and green
- [x] 1.2 `schema.ts`: take out `tenantName`, `tenantPhone` and `tenantEmail`, and correct the comment on `tenancyTenants`. Run `pnpm db:generate`, put the insert of design.md, decision 2, before the generated drops, and write the `breaking-ok` reason above each drop
- [x] 1.3 Check on local D1: `pnpm db:migrate:local` applies the migration to a database with tenancies; their tenants, rents and payments stay; and a second `pnpm db:generate` finds nothing to migrate
- [x] 1.4 `tenant.repository.server.ts`: remove `legacyTenantColumns` and the fallback in `groupTenants`, and correct the file comment. `tenancy.repository.server.ts`: remove `firstTenantColumns` and the three columns from the insert and the correction
- [x] 1.5 Replace `tenancy-tenants-migration.server.test.ts` with a test of the new migration's insert (design.md, decision 4): a tenancy without rows gets its tenant (with a last name, without one, with a phone and an email), and one with rows gets no second tenant
- [x] 1.6 Move `splitName` and its tests from `src/lib/tenant-names.ts` to `src/test/tenants.ts`
- [x] 1.7 Raw inserts in `src/` and `scripts/` tests and `src/test/reminders.server.ts` no longer name `tenant_name`; where the test expects a name, insert the tenant's row
- [x] 1.8 `docs/guide/not-in-guide.json`: remove "Existing tenancies get their tenant". `docs/privacy/record-of-processing.md` and `docs/agents/current-state.md`: remove the old columns
- [x] 1.9 `pnpm check:changed`, `pnpm guide:check`, and `pnpm test:e2e e2e/tenancies.spec.ts`, since every read and write of a tenancy changes; commit `refactor(tenancies): drop the old tenant columns`

## 2. Review and archive

- [x] 2.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [x] 2.2 Run the `pr-review` skill and handle its findings
- [x] 2.3 The PR's description says that the app fails to read tenancies during the deploy, when to merge, and what to do if the new version fails (design.md, "Risks")
- [x] 2.4 `openspec archive drop-old-tenant-columns` as the PR's last commit, `docs(openspec): archive drop-old-tenant-columns`
