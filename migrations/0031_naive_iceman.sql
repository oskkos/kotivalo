CREATE TABLE `plus_billing` (
	`user_id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`subscription_id` text,
	`status` text,
	`interval` text,
	`amount` integer,
	`started_at` integer,
	`period_end` integer,
	`ends_at` integer,
	`withdrawn_at` integer,
	`refunded_at` integer,
	`confirmed_subscription_id` text,
	`synced_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plus_billing_customer_id_unique` ON `plus_billing` (`customer_id`);