## Context

`add-several-tenants` planned to drop the old columns in two deploys: first the code that doesn't use them, then the drop. CI applies migrations before the new Worker is live, so the version being replaced runs against the migrated database for a moment.

Who uses the columns today:

- The version from PR #368 names them in every read of tenancies, and writes the first tenant's details to them on every add and correction.
- Only a version older than #368 stores a tenancy without tenant rows. That could have happened in the moment between migration 0039 and its deploy.

## Goals / Non-Goals

**Goals:**
- The columns and the code that uses them are gone in one change
- No tenancy loses its tenant

**Non-Goals:**
- Keeping the version being replaced working during the deploy
- Being able to roll back to a version older than this change

## Decisions

### 1. One deploy, with a short break

The migration drops the columns in the same change that removes them from the code. Between the migration and the new version, the live version answers every read of tenancies with an error: the flats list, a flat's pages, the year summary and the reminders among them. The user decided this on 2026-12-30, after the risk was explained.

*Alternative:* two deploys, with the columns emptied first and dropped later. It avoids the break, but `tenant_name` is `NOT NULL` without a default, so it needs the column dropped and added again with one, a follow-up issue and another deploy in between. The user found that too much for three columns.

### 2. The migration first fills in, then drops

1. Insert a tenant for each tenancy that has no rows, dividing the name as migration 0039 did: the same statement with `WHERE NOT EXISTS`. Most likely it inserts nothing.
2. Drop `tenant_name`, `tenant_phone` and `tenant_email`, as `pnpm db:generate` writes them, each with `-- breaking-ok:` and the reason (`scripts/migrations/breaking.test.ts`).

The drop of all three was tried on a scratch SQLite database with every migration applied: the rows of `tenancy_tenants` stayed. It still has to be tried with Wrangler on local D1 (task 1.3).

### 3. A tenancy without rows reads with no tenants

`groupTenants` loses the fallback and keeps the left join. After the migration every tenancy has a tenant, and the tenancy and its tenants are written in one batch. If a row were ever missing, the tenancy would still be listed, with an empty name, and its rent and payments would stay in the sums. An inner join would hide it instead.

### 4. Tests

The tests of migration 0039 go with the removed requirement. In their place a Workers test adds the three columns back to its own database, stores tenancies without rows, runs the new migration's insert and drops the columns again. It also checks that a tenancy with rows gets no second tenant. It has no scenario, since it covers a one-time step.

`splitName` has no caller left in the app. It moves to `src/test/tenants.ts`, whose `tenantNamed` uses it.

Raw inserts in tests stop naming `tenant_name`. Where a test expects the tenant's name, it inserts the row in `tenancy_tenants`.

## Risks / Trade-offs

- **[The live version fails until the new one is live]** → Accepted by the user. Merge when the app is quiet, and not close to the daily jobs (03:00 and 10:00 UTC), because the reminders read tenancies. The monitor may open an alert for the errors.
- **[The smoke test rolls back to a version that needs the columns]** → Accepted by the user. If the new version fails, the automatic rollback brings back a version that can't read tenancies. The way out is forward: a fix, or a hand-written migration that adds the columns back (`tenant_name` with the default `''`), after which the version from #368 works, since it reads the tenant rows.
- **[The deploy fails after the migration]** → The same as above: run the deploy again or fix forward.
- **[Something is lost that wasn't copied]** → The insert runs first and the test covers it. The daily database backups are kept for 30 days.

## Migration Plan

One deploy: the migration, then the new version. Before the merge, check that #368 works in production. After it, check that the deploy job is green and that the flats list opens.

## Open Questions

None.
