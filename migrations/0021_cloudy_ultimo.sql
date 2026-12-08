ALTER TABLE `transactions` ADD `improvement_deduction` text;--> statement-breakpoint
UPDATE `transactions` SET `improvement_deduction` = 'ten_year' WHERE `category` = 'improvement';
