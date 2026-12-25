ALTER TABLE `charge_invoice_readings` ADD `pages_asked` integer;--> statement-breakpoint
ALTER TABLE `property_documents` ADD `category` text;--> statement-breakpoint
-- The kinds `financial_statement`, `charge_notice` and `minutes` become the
-- kind `housing_company` with a category, so a document keeps its meaning.
-- This knowingly breaks the version live before the deploy for the length of
-- the deploy (read-housing-company-papers, design.md decision 1): it doesn't
-- know the new kind. Run these statements again after the deploy.
UPDATE `property_documents` SET `category` = CASE `kind` WHEN 'charge_notice' THEN 'charges' ELSE `kind` END WHERE `kind` IN ('charge_notice', 'financial_statement', 'minutes');--> statement-breakpoint
UPDATE `property_documents` SET `kind` = 'housing_company' WHERE `kind` IN ('charge_notice', 'financial_statement', 'minutes');
