ALTER TABLE `tenancies` ADD `rent_account_iban` text;--> statement-breakpoint
ALTER TABLE `tenancies` ADD `rent_account_holder` text;--> statement-breakpoint
ALTER TABLE `tenancies` ADD `reference` text;--> statement-breakpoint
CREATE UNIQUE INDEX `tenancies_reference_idx` ON `tenancies` (`reference`);