import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as a from './accesso.ts';
import { apri, type Db } from './db/apri.ts';
import { accesso, sessioni } from './db/schema.ts';

let db: Db;
const PASSWORD = 'cavallo-batteria';
const GIORNO = 24 * 60 * 60 * 1000;
const valida = (codice?: string) => a.controllaSessione(db, codice).valida;

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	db = apri(':memory:');
});
afterEach(() => vi.useRealTimers());

it('si sceglie una volta sola e non è salvata in chiaro', async () => {
	expect(a.haPassword(db)).toBe(false);
	await expect(a.scegliPassword(db, 'corta', 'corta')).rejects.toThrow('8 caratteri');
	await expect(a.scegliPassword(db, PASSWORD, 'altra')).rejects.toThrow('non coincidono');
	const codice = await a.scegliPassword(db, PASSWORD, PASSWORD);
	expect(valida(codice)).toBe(true);
	await expect(a.scegliPassword(db, 'un-altra-password', 'un-altra-password')).rejects.toThrow(
		'già'
	);
	const salvato = JSON.stringify([
		db.select().from(accesso).all(),
		db.select().from(sessioni).all()
	]);
	expect(salvato).not.toContain(PASSWORD);
	expect(salvato).not.toContain(codice);
});

it('entra solo con la password giusta, esce subito', async () => {
	await a.scegliPassword(db, PASSWORD, PASSWORD);
	await expect(a.entra(db, 'sbagliata')).rejects.toThrow('sbagliata');
	const codice = await a.entra(db, PASSWORD);
	expect(valida(codice)).toBe(true);
	expect([valida(undefined), valida(''), valida('inventato')]).toEqual([false, false, false]);
	a.esci(db, codice);
	expect(valida(codice)).toBe(false);
});

it('dopo 5 errori blocca per un minuto anche la password giusta', async () => {
	await a.scegliPassword(db, PASSWORD, PASSWORD);
	const esiti = await Promise.allSettled(Array.from({ length: 8 }, () => a.entra(db, 'x')));
	const motivi = esiti.map((e) => (e.status === 'rejected' ? e.reason.message : ''));
	expect(motivi.filter((m) => m.includes('Troppi'))).toHaveLength(3);
	await expect(a.entra(db, PASSWORD)).rejects.toThrow('Troppi');
	vi.setSystemTime(Date.now() + 61_000);
	expect(valida(await a.entra(db, PASSWORD))).toBe(true);
});

it('la sessione scade dopo 7 giorni senza uso, e si allunga usandola', async () => {
	const codice = await a.scegliPassword(db, PASSWORD, PASSWORD);
	expect(a.controllaSessione(db, codice)).toEqual({ valida: true, rinnovata: false });
	vi.setSystemTime(Date.now() + 6 * GIORNO);
	expect(a.controllaSessione(db, codice)).toEqual({ valida: true, rinnovata: true });
	vi.setSystemTime(Date.now() + 6 * GIORNO);
	expect(valida(codice)).toBe(true);
	vi.setSystemTime(Date.now() + 7 * GIORNO);
	expect(valida(codice)).toBe(false);
});

it('cambiare password scollega gli altri dispositivi', async () => {
	const vecchia = await a.scegliPassword(db, PASSWORD, PASSWORD);
	const nuova = 'nuova-password';
	await expect(a.cambiaPassword(db, { attuale: 'x', nuova, conferma: nuova })).rejects.toThrow(
		'attuale'
	);
	const codice = await a.cambiaPassword(db, { attuale: PASSWORD, nuova, conferma: nuova });
	expect([valida(vecchia), valida(codice)]).toEqual([false, true]);
	await expect(a.entra(db, PASSWORD)).rejects.toThrow('sbagliata');
	await expect(a.entra(db, nuova)).resolves.toBeTruthy();
});
