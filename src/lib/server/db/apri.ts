import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as schema from './schema.ts';

/** Apre il database, creandolo se manca, e applica le migrazioni nuove. */
export function apri(percorso: string) {
	if (percorso !== ':memory:') mkdirSync(dirname(percorso), { recursive: true });
	const client = new Database(percorso);
	client.pragma('foreign_keys = ON');
	const db = drizzle(client, { schema });
	migrate(db, { migrationsFolder: 'drizzle' });
	return db;
}

export type Db = ReturnType<typeof apri>;
