CREATE TABLE `app_user` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text,
	`display_name` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `app_user_email_unique` ON `app_user` (`email`);--> statement-breakpoint
CREATE TABLE `color_palette` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`colors` text DEFAULT '[]' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_palette_user` ON `color_palette` (`user_id`);--> statement-breakpoint
CREATE TABLE `item` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`item_type` text NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`product_line` text,
	`sku` text,
	`barcode` text,
	`description` text,
	`notes` text,
	`primary_image_url` text,
	`storage_location_id` text,
	`quantity_mode` text DEFAULT 'discrete' NOT NULL,
	`quantity_owned` real DEFAULT 1 NOT NULL,
	`quantity_unit` text DEFAULT 'each' NOT NULL,
	`color_family` text,
	`color_name` text,
	`theme_tags` text DEFAULT '[]' NOT NULL,
	`occasion_tags` text DEFAULT '[]' NOT NULL,
	`card_format_tags` text DEFAULT '[]' NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`storage_location_id`) REFERENCES `storage_location`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_item_user_type` ON `item` (`user_id`,`item_type`);--> statement-breakpoint
CREATE INDEX `idx_item_user_brand` ON `item` (`user_id`,`brand`);--> statement-breakpoint
CREATE INDEX `idx_item_user_name` ON `item` (`user_id`,`name`);--> statement-breakpoint
CREATE INDEX `idx_item_storage_location` ON `item` (`storage_location_id`);--> statement-breakpoint
CREATE TABLE `item_relationship` (
	`id` text PRIMARY KEY NOT NULL,
	`source_item_id` text NOT NULL,
	`target_item_id` text NOT NULL,
	`relationship_type` text NOT NULL,
	`is_bidirectional` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`source_item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_item_relationship_unique` ON `item_relationship` (`source_item_id`,`target_item_id`,`relationship_type`);--> statement-breakpoint
CREATE INDEX `idx_relationship_source` ON `item_relationship` (`source_item_id`);--> statement-breakpoint
CREATE INDEX `idx_relationship_target` ON `item_relationship` (`target_item_id`);--> statement-breakpoint
CREATE TABLE `project` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT 'idea' NOT NULL,
	`occasion` text,
	`card_format` text,
	`due_date` text,
	`notes` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_project_user` ON `project` (`user_id`);--> statement-breakpoint
CREATE TABLE `project_item` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`item_id` text NOT NULL,
	`role` text NOT NULL,
	`quantity_required` real,
	`quantity_unit` text,
	`quantity_reserved` real DEFAULT 0 NOT NULL,
	`note` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_project_item_project` ON `project_item` (`project_id`);--> statement-breakpoint
CREATE INDEX `idx_project_item_item` ON `project_item` (`item_id`);--> statement-breakpoint
CREATE TABLE `project_template` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_template_user` ON `project_template` (`user_id`);--> statement-breakpoint
CREATE TABLE `project_template_item` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`item_id` text NOT NULL,
	`role` text NOT NULL,
	`quantity_required` real,
	`quantity_unit` text,
	`note` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `project_template`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_template_item_template` ON `project_template_item` (`template_id`);--> statement-breakpoint
CREATE INDEX `idx_template_item_item` ON `project_template_item` (`item_id`);--> statement-breakpoint
CREATE TABLE `sentiment_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`text_original` text NOT NULL,
	`text_normalized` text NOT NULL,
	`category` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_sentiment_item` ON `sentiment_entry` (`item_id`);--> statement-breakpoint
CREATE INDEX `idx_sentiment_normalized` ON `sentiment_entry` (`text_normalized`);--> statement-breakpoint
CREATE TABLE `shopping_list_item` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text,
	`item_id` text,
	`label` text NOT NULL,
	`desired_quantity` real,
	`quantity_unit` text,
	`reason` text,
	`is_purchased` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `project`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`item_id`) REFERENCES `item`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `storage_location` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`note` text,
	`label_code` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_id`) REFERENCES `storage_location`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_location_user` ON `storage_location` (`user_id`);