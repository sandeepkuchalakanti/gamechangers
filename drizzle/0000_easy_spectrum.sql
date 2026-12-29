CREATE TABLE `candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`title` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`location` text NOT NULL,
	`skills` text NOT NULL,
	`stage` text NOT NULL,
	`availability` text NOT NULL,
	`notes` text NOT NULL,
	`owner` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_recruiter` ON `candidates` (`owner`);