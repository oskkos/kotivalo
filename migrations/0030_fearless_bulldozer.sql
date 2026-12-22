CREATE TABLE `usage_charge_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`usage_charge_id` text NOT NULL,
	`month` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`usage_charge_id`) REFERENCES `usage_charges`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `usage_charge_exceptions_charge_month_idx` ON `usage_charge_exceptions` (`usage_charge_id`,`month`);