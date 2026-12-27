import { sql } from 'drizzle-orm';
import { check, integer, real, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';

// Le date sono testo in formato ISO (2026-10-12): si ordinano e si confrontano come stringhe.

export const studenti = sqliteTable('studenti', {
	id: integer('id').primaryKey(),
	cognome: text('cognome').notNull(),
	nome: text('nome').notNull()
});

export const classi = sqliteTable(
	'classi',
	{
		id: integer('id').primaryKey(),
		nome: text('nome').notNull(),
		anno: integer('anno').notNull(), // 2026 = anno scolastico 2026/27
		dataPagellino: text('data_pagellino')
	},
	(t) => [unique().on(t.nome, t.anno)]
);

/** Uno studente in una classe. Il BES sta qui perché può cambiare di anno in anno. */
export const iscrizioni = sqliteTable(
	'iscrizioni',
	{
		id: integer('id').primaryKey(),
		studenteId: integer('studente_id')
			.notNull()
			.references(() => studenti.id),
		classeId: integer('classe_id')
			.notNull()
			.references(() => classi.id),
		dal: text('dal').notNull(),
		al: text('al'), // vuota = ancora in classe
		besDal: text('bes_dal') // vuota = non BES
	},
	(t) => [unique().on(t.studenteId, t.classeId)]
);

/** Una materia insegnata in una classe. */
export const corsi = sqliteTable(
	'corsi',
	{
		id: integer('id').primaryKey(),
		classeId: integer('classe_id')
			.notNull()
			.references(() => classi.id),
		materia: text('materia').notNull()
	},
	(t) => [unique().on(t.classeId, t.materia)]
);

export const prove = sqliteTable(
	'prove',
	{
		id: integer('id').primaryKey(),
		corsoId: integer('corso_id')
			.notNull()
			.references(() => corsi.id),
		titolo: text('titolo').notNull(),
		data: text('data').notNull(),
		quadrimestre: integer('quadrimestre').notNull(),
		tipo: text('tipo', { enum: ['scritto', 'orale', 'pratico'] }).notNull()
	},
	(t) => [check('prove_quadrimestre', sql`${t.quadrimestre} in (1, 2)`)]
);

export const voti = sqliteTable(
	'voti',
	{
		id: integer('id').primaryKey(),
		provaId: integer('prova_id')
			.notNull()
			.references(() => prove.id),
		iscrizioneId: integer('iscrizione_id')
			.notNull()
			.references(() => iscrizioni.id),
		valore: real('valore').notNull(),
		data: text('data').notNull(), // diversa da quella della prova se è un recupero
		schemi: integer('schemi', { mode: 'boolean' }) // vuoto = non BES
	},
	(t) => [
		unique().on(t.provaId, t.iscrizioneId),
		check(
			'voti_valore',
			sql`${t.valore} between 1 and 10 and ${t.valore} * 2 = cast(${t.valore} * 2 as integer)`
		)
	]
);

export const votiFinali = sqliteTable(
	'voti_finali',
	{
		id: integer('id').primaryKey(),
		corsoId: integer('corso_id')
			.notNull()
			.references(() => corsi.id),
		iscrizioneId: integer('iscrizione_id')
			.notNull()
			.references(() => iscrizioni.id),
		periodo: text('periodo', { enum: ['q1', 'pagellino', 'anno'] }).notNull(),
		valore: real('valore').notNull()
	},
	(t) => [unique().on(t.corsoId, t.iscrizioneId, t.periodo)]
);

export const note = sqliteTable('note', {
	id: integer('id').primaryKey(),
	iscrizioneId: integer('iscrizione_id')
		.notNull()
		.references(() => iscrizioni.id),
	corsoId: integer('corso_id')
		.notNull()
		.references(() => corsi.id),
	data: text('data').notNull(),
	tipo: text('tipo', { enum: ['comunicazione', 'disciplinare'] }).notNull(),
	testo: text('testo').notNull()
});

export const impostazioni = sqliteTable('impostazioni', {
	chiave: text('chiave').primaryKey(),
	valore: real('valore').notNull()
});

/** La password dell'app: una sola riga, mai in chiaro. */
export const accesso = sqliteTable(
	'accesso',
	{
		id: integer('id').primaryKey(),
		sale: text('sale').notNull(),
		impronta: text('impronta').notNull()
	},
	(t) => [check('accesso_una_riga', sql`${t.id} = 1`)]
);

/** Dispositivi collegati. Si salva solo l'impronta del codice che sta nel cookie. */
export const sessioni = sqliteTable('sessioni', {
	impronta: text('impronta').primaryKey(),
	scade: integer('scade').notNull() // millisecondi
});
