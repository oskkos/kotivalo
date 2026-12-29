## REMOVED Requirements

### Requirement: Existing tenancies get their tenant
**Reason**: The one-time migration has run, and the version that stored a tenancy without tenant rows is no longer live. This change's migration gives a tenant to any tenancy still without one and drops the old columns.
**Migration**: None for users. "The tenants of a tenancy" covers every stored tenancy.
