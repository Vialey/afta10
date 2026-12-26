CREATE TABLE `order_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`sender_id` text,
	`sender_role` text NOT NULL,
	`body` text NOT NULL,
	`original` text,
	`flagged` integer DEFAULT false NOT NULL,
	`reasons` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sender_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `order_messages_order_idx` ON `order_messages` (`order_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `order_messages_flagged_idx` ON `order_messages` (`flagged`,`created_at`);--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_read_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `vendor_read_at` integer;