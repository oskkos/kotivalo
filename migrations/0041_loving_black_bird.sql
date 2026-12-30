CREATE TABLE `index_figures` (
	`series` text NOT NULL,
	`month` text NOT NULL,
	`figure` integer NOT NULL,
	PRIMARY KEY(`series`, `month`)
);
--> statement-breakpoint
CREATE TABLE `rent_increase_terms` (
	`id` text PRIMARY KEY NOT NULL,
	`tenancy_id` text NOT NULL,
	`review_month` integer NOT NULL,
	`first_year` integer NOT NULL,
	`method` text NOT NULL,
	`percentage` integer,
	`reference_month` text,
	`reference_figure` integer,
	`reference_rent` integer,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`tenancy_id`) REFERENCES `tenancies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "rent_increase_terms_method_values" CHECK(("rent_increase_terms"."method" = 'index' and "rent_increase_terms"."reference_month" is not null and "rent_increase_terms"."reference_figure" is not null and "rent_increase_terms"."reference_rent" is not null and "rent_increase_terms"."percentage" is null)
        or ("rent_increase_terms"."method" = 'percentage' and "rent_increase_terms"."percentage" is not null and "rent_increase_terms"."reference_month" is null and "rent_increase_terms"."reference_figure" is null and "rent_increase_terms"."reference_rent" is null)
        or ("rent_increase_terms"."method" = 'other' and "rent_increase_terms"."percentage" is null and "rent_increase_terms"."reference_month" is null and "rent_increase_terms"."reference_figure" is null and "rent_increase_terms"."reference_rent" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rent_increase_terms_tenancy_id_unique` ON `rent_increase_terms` (`tenancy_id`);--> statement-breakpoint
ALTER TABLE `tenancy_rents` ADD `index_month` text;--> statement-breakpoint
ALTER TABLE `tenancy_rents` ADD `index_figure` integer;