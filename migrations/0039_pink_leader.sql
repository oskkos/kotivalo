CREATE TABLE `tenancy_tenants` (
	`id` text PRIMARY KEY NOT NULL,
	`tenancy_id` text NOT NULL,
	`position` integer NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text,
	`phone` text,
	`email` text,
	FOREIGN KEY (`tenancy_id`) REFERENCES `tenancies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tenancy_tenants_position_idx` ON `tenancy_tenants` (`tenancy_id`,`position`);--> statement-breakpoint
-- Every existing tenancy gets one tenant from its stored name, divided at the
-- first space (openspec: tenancies, "Existing tenancies get their tenant");
-- `splitName` in src/lib/tenant-names.ts divides the same way.
INSERT INTO `tenancy_tenants` (`id`, `tenancy_id`, `position`, `first_name`, `last_name`, `phone`, `email`)
  SELECT lower(hex(randomblob(16))), `id`, 0,
    CASE WHEN instr(trim(`tenant_name`), ' ') = 0 THEN trim(`tenant_name`)
      ELSE substr(trim(`tenant_name`), 1, instr(trim(`tenant_name`), ' ') - 1) END,
    CASE WHEN instr(trim(`tenant_name`), ' ') = 0 THEN NULL
      ELSE nullif(trim(substr(trim(`tenant_name`), instr(trim(`tenant_name`), ' ') + 1)), '') END,
    `tenant_phone`, `tenant_email`
  FROM `tenancies`;
