ALTER TABLE `vendor_profiles` ADD `hours` text DEFAULT '"always"' NOT NULL;--> statement-breakpoint
ALTER TABLE `vendor_profiles` ADD `hours_set_at` integer;--> statement-breakpoint
ALTER TABLE `vendor_profiles` ADD `offers_delivery` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `vendor_profiles` ADD `offers_pickup` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `vendor_profiles` ADD `paused` integer DEFAULT false NOT NULL;