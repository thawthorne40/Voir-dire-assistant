CREATE TABLE `trials` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`members` text NOT NULL,
	`title` text NOT NULL,
	`rev` integer NOT NULL,
	`body` text NOT NULL,
	`activity` text NOT NULL
);
