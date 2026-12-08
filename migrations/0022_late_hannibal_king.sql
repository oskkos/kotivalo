CREATE TABLE `sent_reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`property_id` text NOT NULL,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`first_sent_on` text NOT NULL,
	`repeated_on` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sent_reminders_unique_idx` ON `sent_reminders` (`user_id`,`kind`,`subject`);--> statement-breakpoint
CREATE INDEX `sent_reminders_property_idx` ON `sent_reminders` (`property_id`);--> statement-breakpoint
ALTER TABLE `user` ADD `reminder_emails` integer DEFAULT true NOT NULL;