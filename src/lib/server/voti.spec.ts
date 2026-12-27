import { beforeEach, expect, it } from 'vitest';
import * as c from './classi.ts';
import { apri, type Db } from './db/apri.ts';
import * as v from './voti.ts';

let db: Db;
let classe: number;
let corso: number;
let provaId: number;
let rossi: number;
let bes: number;
const PROVA = { titolo: 'Verifica 1', data: '2026-10-12', quadrimestre: 1, tipo: 'scritto' };

beforeEach(() => {
	db = apri(':memory:');
	classe = c.creaClasse(db, { nome: '3INFO', anno: 2026, materie: ['TPSI'] });
	for (const cognome of ['Rossi', 'Bianchi'])
		c.aggiungiStudente(db, classe, { cognome, nome: 'Test', dal: '2026-09-01' });
	const attivi = c.dettaglioClasse(db, classe)!.attivi;
	[bes, rossi] = attivi.map((s) => s.id);
	c.impostaBes(db, classe, bes, true);
	corso = v.elencoCorsi(db)[0].id;
	provaId = v.creaProva(db, corso, PROVA);
});
const salva = (iscrizioneId: number, valore: number | null, altro = {}) =>
	v.salvaVoto(db, corso, { provaId, iscrizioneId, valore, ...altro });
const tutti = () => v.griglia(db, corso)!.voti;

it('scrive, corregge e cancella un voto senza duplicarlo', () => {
	expect(salva(rossi, 7.5)).toEqual({ valore: 7.5, data: '2026-10-12', schemi: null });
	salva(rossi, 8);
	expect(tutti().map((x) => x.valore)).toEqual([8]);
	expect(salva(rossi, null)).toBeNull();
	expect(tutti()).toEqual([]);
});

it('rifiuta voti non validi', () => {
	for (const x of [7.25, 0, 11, NaN]) expect(() => salva(rossi, x)).toThrow('intero o mezzo');
});

it('per i BES parte da "schemi sì" e ricorda il no quando si corregge il voto', () => {
	expect(salva(bes, 6)!.schemi).toBe(true);
	salva(bes, 6, { schemi: false });
	expect(salva(bes, 7)!.schemi).toBe(false);
});

it('non propone gli schemi prima della data del BES', () => {
	c.modificaStudente(db, classe, bes, {
		cognome: 'Bianchi',
		nome: 'Test',
		dal: '2026-09-01',
		besDal: '2026-11-01'
	});
	expect(salva(bes, 6)!.schemi).toBeNull();
});

it('un recupero ha la sua data, e la tiene se la prova cambia giorno', () => {
	expect(() => salva(rossi, 6, { data: '2026-10-01' })).toThrow('prima della prova');
	salva(rossi, 6, { data: '2026-11-20' });
	salva(bes, 7);
	v.modificaProva(db, corso, provaId, { ...PROVA, data: '2026-10-14' });
	expect(
		tutti()
			.map((x) => x.data)
			.sort()
	).toEqual(['2026-10-14', '2026-11-20']);
	expect(salva(rossi, 6.5)!.data).toBe('2026-11-20');
});

it('la data della prova deve stare nell’anno scolastico', () => {
	expect(() => v.creaProva(db, corso, { ...PROVA, data: '2025-10-12' })).toThrow('2026/27');
	expect(() => v.creaProva(db, corso, { ...PROVA, data: '2027-09-01' })).toThrow('2026/27');
});

it('eliminare una prova elimina i suoi voti', () => {
	salva(rossi, 7);
	v.eliminaProva(db, corso, provaId);
	expect(v.griglia(db, corso)).toMatchObject({ prove: [], voti: [] });
});

it('chi è rimosso esce dalla griglia e non riceve voti', () => {
	c.rimuoviStudente(db, classe, rossi);
	expect(v.griglia(db, corso)!.studenti.map((s) => s.id)).toEqual([bes]);
	expect(() => salva(rossi, 7)).toThrow('non è più');
});

it('non mescola corsi e classi diverse', () => {
	const altra = c.creaClasse(db, { nome: '4INFO', anno: 2026, materie: ['GPO'] });
	const altro = v.elencoCorsi(db).find((x) => x.classeId === altra)!.id;
	expect(() => v.salvaVoto(db, altro, { provaId, iscrizioneId: rossi, valore: 7 })).toThrow();
	const p = v.creaProva(db, altro, PROVA);
	expect(() => v.salvaVoto(db, altro, { provaId: p, iscrizioneId: rossi, valore: 7 })).toThrow();
});
