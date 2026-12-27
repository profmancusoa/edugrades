import { eq, lt } from 'drizzle-orm';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ErroreUtente } from './classi.ts';
import type { Db } from './db/apri.ts';
import { accesso, sessioni } from './db/schema.ts';

const GIORNO = 24 * 60 * 60 * 1000;
export const DURATA = 7 * GIORNO;
const TENTATIVI = 5;
const ATTESA = 60_000;

const deriva = promisify(scrypt) as (p: string, sale: string, n: number) => Promise<Buffer>;
const improntaDi = (codice: string) => createHash('sha256').update(codice).digest('hex');

export const haPassword = (db: Db) => !!db.select({ id: accesso.id }).from(accesso).get();

async function giusta(db: Db, password: string) {
	const riga = db.select().from(accesso).get();
	if (!riga) return false;
	const prova = await deriva(password, riga.sale, 64);
	return timingSafeEqual(prova, Buffer.from(riga.impronta, 'hex'));
}

async function prepara(password: string, conferma: string) {
	if (password.length < 8) throw new ErroreUtente('La password deve avere almeno 8 caratteri.');
	if (password !== conferma) throw new ErroreUtente('Le due password non coincidono.');
	const sale = randomBytes(16).toString('hex');
	return { sale, impronta: (await deriva(password, sale, 64)).toString('hex') };
}

/** Il primo accesso in assoluto: si sceglie la password. */
export async function scegliPassword(db: Db, password: string, conferma: string) {
	const riga = await prepara(password, conferma);
	const { changes } = db
		.insert(accesso)
		.values({ id: 1, ...riga })
		.onConflictDoNothing()
		.run();
	if (!changes) throw new ErroreUtente('La password è già stata scelta: ricarica la pagina.');
	return apriSessione(db);
}

/** Cambia la password e scollega tutti i dispositivi, tranne quello che riceve la nuova sessione. */
export async function cambiaPassword(
	db: Db,
	dati: { attuale: string; nuova: string; conferma: string }
) {
	await controlla(db, dati.attuale, 'La password attuale non è giusta.');
	const riga = await prepara(dati.nuova, dati.conferma);
	db.transaction((tx) => {
		tx.update(accesso).set(riga).run();
		tx.delete(sessioni).run();
	});
	return apriSessione(db);
}

// Dopo troppi errori di fila si aspetta: rende inutile provare password a caso.
let errori = 0;
let bloccatoFino = 0;

async function controlla(db: Db, password: string, messaggio: string) {
	if (Date.now() < bloccatoFino)
		throw new ErroreUtente('Troppi tentativi sbagliati. Aspetta un minuto e riprova.');
	// Si conta prima del calcolo, così tentativi contemporanei non sfuggono al limite.
	if (++errori >= TENTATIVI) {
		bloccatoFino = Date.now() + ATTESA;
		errori = 0;
	}
	if (!(await giusta(db, password))) throw new ErroreUtente(messaggio);
	errori = bloccatoFino = 0;
}

export async function entra(db: Db, password: string) {
	await controlla(db, password, 'Password sbagliata.');
	return apriSessione(db);
}

function apriSessione(db: Db) {
	const codice = randomBytes(32).toString('base64url');
	db.delete(sessioni).where(lt(sessioni.scade, Date.now())).run();
	db.insert(sessioni)
		.values({ impronta: improntaDi(codice), scade: Date.now() + DURATA })
		.run();
	return codice;
}

/**
 * Dice se il codice del cookie è valido. I 7 giorni ripartono a ogni uso, ma si riscrive
 * il database al massimo una volta al giorno: in quel caso anche il cookie va rinnovato.
 */
export function controllaSessione(db: Db, codice: string | undefined) {
	if (!codice) return { valida: false, rinnovata: false };
	const impronta = improntaDi(codice);
	const riga = db.select().from(sessioni).where(eq(sessioni.impronta, impronta)).get();
	if (!riga || riga.scade <= Date.now()) return { valida: false, rinnovata: false };
	const rinnovata = riga.scade < Date.now() + DURATA - GIORNO;
	if (rinnovata)
		db.update(sessioni)
			.set({ scade: Date.now() + DURATA })
			.where(eq(sessioni.impronta, impronta))
			.run();
	return { valida: true, rinnovata };
}

export function esci(db: Db, codice: string | undefined) {
	if (codice)
		db.delete(sessioni)
			.where(eq(sessioni.impronta, improntaDi(codice)))
			.run();
}
