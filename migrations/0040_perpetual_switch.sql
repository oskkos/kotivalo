-- A tenancy that has no tenant yet gets one from the old columns, divided at
-- the first space as migration 0039 did. Every tenancy has its rows since
-- add-several-tenants, so this most likely inserts nothing
-- (openspec: drop-old-tenant-columns).
INSERT INTO `tenancy_tenants` (`id`, `tenancy_id`, `position`, `first_name`, `last_name`, `phone`, `email`)
  SELECT lower(hex(randomblob(16))), `id`, 0,
    CASE WHEN instr(trim(`tenant_name`), ' ') = 0 THEN trim(`tenant_name`)
      ELSE substr(trim(`tenant_name`), 1, instr(trim(`tenant_name`), ' ') - 1) END,
    CASE WHEN instr(trim(`tenant_name`), ' ') = 0 THEN NULL
      ELSE nullif(trim(substr(trim(`tenant_name`), instr(trim(`tenant_name`), ' ') + 1)), '') END,
    `tenant_phone`, `tenant_email`
  FROM `tenancies`
  WHERE NOT EXISTS (SELECT 1 FROM `tenancy_tenants` WHERE `tenancy_tenants`.`tenancy_id` = `tenancies`.`id`);--> statement-breakpoint
-- breaking-ok: the code that reads this column is removed in the same change; the insert above has saved its data in tenancy_tenants (design.md, decision 1)
ALTER TABLE `tenancies` DROP COLUMN `tenant_name`;--> statement-breakpoint
-- breaking-ok: the code that reads this column is removed in the same change; the insert above has saved its data in tenancy_tenants (design.md, decision 1)
ALTER TABLE `tenancies` DROP COLUMN `tenant_phone`;--> statement-breakpoint
-- breaking-ok: the code that reads this column is removed in the same change; the insert above has saved its data in tenancy_tenants (design.md, decision 1)
ALTER TABLE `tenancies` DROP COLUMN `tenant_email`;
