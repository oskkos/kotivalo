CREATE TABLE `recurring_amount_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`kind` text NOT NULL,
	`financing_charge_id` text,
	`month` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`financing_charge_id`) REFERENCES `financing_charges`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `recurring_amount_exceptions_maintenance_idx` ON `recurring_amount_exceptions` (`property_id`,`month`) WHERE "recurring_amount_exceptions"."kind" = 'maintenance_charge';--> statement-breakpoint
CREATE UNIQUE INDEX `recurring_amount_exceptions_financing_idx` ON `recurring_amount_exceptions` (`financing_charge_id`,`month`) WHERE "recurring_amount_exceptions"."financing_charge_id" is not null;--> statement-breakpoint
CREATE TABLE `tenancy_rent_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`tenancy_id` text NOT NULL,
	`month` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`tenancy_id`) REFERENCES `tenancies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tenancy_rent_exceptions_month_idx` ON `tenancy_rent_exceptions` (`tenancy_id`,`month`);