CREATE TABLE `building_contacts` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text,
	`phone` text,
	`on_call_phone` text,
	`email` text,
	`website_url` text,
	`fault_report_url` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `building_contacts_property_idx` ON `building_contacts` (`property_id`);--> statement-breakpoint
CREATE TABLE `building_notes` (
	`property_id` text PRIMARY KEY NOT NULL,
	`sauna` text,
	`laundry` text,
	`waste` text,
	`parking` text,
	`other` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade
);
