ALTER TABLE `email_codes` ADD `sent_at` integer;--> statement-breakpoint
ALTER TABLE `email_codes` ADD `window_started_at` integer;--> statement-breakpoint
ALTER TABLE `email_codes` ADD `sends_in_window` integer DEFAULT 0 NOT NULL;