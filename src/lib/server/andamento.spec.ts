import { beforeEach, expect, it } from 'vitest';
import { andamentoClasse, andamentoMateria } from './andamento.ts';
import * as c from './classi.ts';
import { apri, type Db } from './db/apri.ts';
import { creaProva, elencoCorsi, salvaVoto } from './voti.ts';

let db: Db;
let classe: number;
let reti: number;
let tpsi: number;
let id: Record<string, number>;

beforeEach(() => {
	db = apri(':memory:');
	classe = c.creaClasse(db, { nome: '3INFO', anno: 2026, materie: ['TPSI', 'Sistemi e Reti'] });
	for (const cognome of ['Rossi', 'Bianchi', 'Verdi'])
		c.aggiungiStudente(db, classe, { cognome, nome: 'T', dal: '2026-09-01' });
	id = Object.fromEntries(c.dettaglioClasse(db, classe)!.attivi.map((s) => [s.cognome, s.id]));
	[reti, tpsi] = elencoCorsi(db).map((x) => x.id);
});
function prova(corso: number, titolo: string, data: string, voti: Record<string, number>) {
	const provaId = creaProva(db, corso, { titolo, data, quadrimestre: 1, tipo: 'scritto' });
	for (const [nome, valore] of Object.entries(voti))
		salvaVoto(db, corso, { provaId, iscrizioneId: id[nome], valore });
	return provaId;
}

it('riassume ogni studente in tutte le materie', () => {
	const p1 = prova(tpsi, 'V1', '2026-10-01', { Bianchi: 5 });
	prova(tpsi, 'V2', '2026-11-01', { Rossi: 8, Bianchi: 7, Verdi: 6 });
	prova(reti, 'R1', '2026-11-01', {});
	salvaVoto(db, tpsi, { provaId: p1, iscrizioneId: id.Rossi, valore: 4, data: '2026-12-01' });
	const righe = andamentoClasse(db, classe)!;
	expect(righe.map((r) => r.cognome)).toEqual(['Bianchi', 'Rossi', 'Verdi']);
	expect(righe.map((r) => r.materie[1].voti)).toEqual([[5, 7], [8, 4], [6]]);
	expect(righe.map((r) => r.materie[1].daRecuperare)).toEqual([[], [], ['V1']]);
	expect(righe[0].materie[0]).toMatchObject({ nome: 'Sistemi e Reti', voti: [], daRecuperare: [] });
});

it('riassume ogni prova di una materia', () => {
	prova(tpsi, 'V1', '2026-10-01', { Bianchi: 5.5, Rossi: 6 });
	prova(tpsi, 'Vuota', '2026-11-01', {});
	expect(andamentoMateria(db, tpsi)!.prove).toMatchObject([
		{ titolo: 'V1', media: 5.75, insufficienti: 1, daRecuperare: ['Verdi T'] }
	]);
});

it('ignora chi è uscito dalla classe', () => {
	prova(tpsi, 'V1', '2026-10-01', { Bianchi: 4, Rossi: 8 });
	c.rimuoviStudente(db, classe, id.Bianchi);
	expect(andamentoClasse(db, classe)).toHaveLength(2);
	expect(andamentoMateria(db, tpsi)!.prove[0]).toMatchObject({ media: 8, insufficienti: 0 });
});
