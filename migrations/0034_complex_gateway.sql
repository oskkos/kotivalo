CREATE TABLE `charge_invoice_names` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`name` text NOT NULL,
	`financing_charge_id` text,
	`usage_charge_id` text,
	FOREIGN KEY (`property_id`) REFERENCES `properties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`financing_charge_id`) REFERENCES `financing_charges`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usage_charge_id`) REFERENCES `usage_charges`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "charge_invoice_names_one_charge" CHECK(("charge_invoice_names"."financing_charge_id" is null) <> ("charge_invoice_names"."usage_charge_id" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `charge_invoice_names_property_name_idx` ON `charge_invoice_names` (`property_id`,`name`);--> statement-breakpoint
CREATE TABLE `charge_invoice_readings` (
	`document_id` text PRIMARY KEY NOT NULL,
	`reading` text NOT NULL,
	`pages` integer NOT NULL,
	`model` text NOT NULL,
	`read_at` integer NOT NULL,
	`reviewed_at` integer,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `property_documents`(`id`) ON UPDATE no action ON DELETE cascade
);
