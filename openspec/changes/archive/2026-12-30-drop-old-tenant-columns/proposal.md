## Why

Since `add-several-tenants` (#365, PR #368) a tenancy's tenants are rows of `tenancy_tenants`. The old columns `tenancies.tenant_name`, `tenant_phone` and `tenant_email` were kept only so that a rollback of that deploy would work. They hold a second copy of a tenant's personal data. Every tenancy read also carries a fallback that no stored tenancy should need any more.

## What Changes

- A migration gives any tenancy that still has no tenant rows its tenant from the old columns, and then drops the three columns.
- The tenancy reads no longer fall back to the old columns, and adding or correcting a tenancy no longer writes them.
- Test fixtures that store a tenancy with raw SQL stop naming `tenant_name`.
- The record of processing no longer mentions the old columns.
- **BREAKING** during the deploy: the version being replaced can't read or store tenancies from the moment the migration has run until the new version is live, nor after a rollback to it. The user has accepted this instead of splitting the drop over two deploys (design.md, decision 1).

After the deploy nothing changes for a user. No screen is touched, so there is no matching Design canvas screen, no new message and no guide page to update.

**Tables altered:** `tenancies` (drops `tenant_name`, `tenant_phone` and `tenant_email`). `tenancy_tenants` may get rows; its schema doesn't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: the requirement "Existing tenancies get their tenant" is removed. It describes a one-time migration that has been done, and reading data of a version that is no longer live.

## Impact

- `src/server/db/schema.ts` and a migration
- `src/features/tenancies/tenant.repository.server.ts` (`legacyTenantColumns`, `groupTenants`) and `tenancy.repository.server.ts` (`firstTenantColumns`, the insert and the correction)
- `src/lib/tenant-names.ts`: `splitName` moves to the test helpers, its only user left
- About 15 test files with raw inserts, `docs/agents/current-state.md`, `docs/privacy/record-of-processing.md` and `docs/guide/not-in-guide.json`
