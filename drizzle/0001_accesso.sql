CREATE TABLE `accesso` (
	`id` integer PRIMARY KEY NOT NULL,
	`sale` text NOT NULL,
	`impronta` text NOT NULL,
	CONSTRAINT "accesso_una_riga" CHECK("accesso"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE `sessioni` (
	`impronta` text PRIMARY KEY NOT NULL,
	`scade` integer NOT NULL
);
