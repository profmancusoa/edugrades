CREATE TABLE `classi` (
	`id` integer PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`anno` integer NOT NULL,
	`data_pagellino` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `classi_nome_anno_unique` ON `classi` (`nome`,`anno`);--> statement-breakpoint
CREATE TABLE `corsi` (
	`id` integer PRIMARY KEY NOT NULL,
	`classe_id` integer NOT NULL,
	`materia` text NOT NULL,
	FOREIGN KEY (`classe_id`) REFERENCES `classi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `corsi_classe_id_materia_unique` ON `corsi` (`classe_id`,`materia`);--> statement-breakpoint
CREATE TABLE `impostazioni` (
	`chiave` text PRIMARY KEY NOT NULL,
	`valore` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `iscrizioni` (
	`id` integer PRIMARY KEY NOT NULL,
	`studente_id` integer NOT NULL,
	`classe_id` integer NOT NULL,
	`dal` text NOT NULL,
	`al` text,
	`bes_dal` text,
	FOREIGN KEY (`studente_id`) REFERENCES `studenti`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`classe_id`) REFERENCES `classi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `iscrizioni_studente_id_classe_id_unique` ON `iscrizioni` (`studente_id`,`classe_id`);--> statement-breakpoint
CREATE TABLE `note` (
	`id` integer PRIMARY KEY NOT NULL,
	`iscrizione_id` integer NOT NULL,
	`corso_id` integer NOT NULL,
	`data` text NOT NULL,
	`tipo` text NOT NULL,
	`testo` text NOT NULL,
	FOREIGN KEY (`iscrizione_id`) REFERENCES `iscrizioni`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`corso_id`) REFERENCES `corsi`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `prove` (
	`id` integer PRIMARY KEY NOT NULL,
	`corso_id` integer NOT NULL,
	`titolo` text NOT NULL,
	`data` text NOT NULL,
	`quadrimestre` integer NOT NULL,
	`tipo` text NOT NULL,
	FOREIGN KEY (`corso_id`) REFERENCES `corsi`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "prove_quadrimestre" CHECK("prove"."quadrimestre" in (1, 2))
);
--> statement-breakpoint
CREATE TABLE `studenti` (
	`id` integer PRIMARY KEY NOT NULL,
	`cognome` text NOT NULL,
	`nome` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `voti` (
	`id` integer PRIMARY KEY NOT NULL,
	`prova_id` integer NOT NULL,
	`iscrizione_id` integer NOT NULL,
	`valore` real NOT NULL,
	`data` text NOT NULL,
	`schemi` integer,
	FOREIGN KEY (`prova_id`) REFERENCES `prove`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`iscrizione_id`) REFERENCES `iscrizioni`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "voti_valore" CHECK("voti"."valore" between 1 and 10 and "voti"."valore" * 2 = cast("voti"."valore" * 2 as integer))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `voti_prova_id_iscrizione_id_unique` ON `voti` (`prova_id`,`iscrizione_id`);--> statement-breakpoint
CREATE TABLE `voti_finali` (
	`id` integer PRIMARY KEY NOT NULL,
	`corso_id` integer NOT NULL,
	`iscrizione_id` integer NOT NULL,
	`periodo` text NOT NULL,
	`valore` real NOT NULL,
	FOREIGN KEY (`corso_id`) REFERENCES `corsi`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`iscrizione_id`) REFERENCES `iscrizioni`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `voti_finali_corso_id_iscrizione_id_periodo_unique` ON `voti_finali` (`corso_id`,`iscrizione_id`,`periodo`);