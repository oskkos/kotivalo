CREATE TABLE `plus_subscriptions` (
	`user_id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`granted_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `property_access` ADD `kept_active_at` integer;
--> statement-breakpoint
UPDATE `property_access` SET `kept_active_at` = `created_at` WHERE `role` = 'owner';
