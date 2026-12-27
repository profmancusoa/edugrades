import { beforeEach, expect, it } from 'vitest';
import { medieAnno } from '#lib/calcoli.ts';
import * as c from './classi.ts';
import { apri, type Db } from './db/apri.ts';
import { finali, impostaDataPagellino, salvaFinale } from './finali.ts';
import { creaProva, elencoCorsi, salvaVoto } from './voti.ts';

let db: Db;
let classe: number;
let corsoId: number;
let rossi: number;

beforeEach(() => {
	db = apri(':memory:');
	classe = c.creaClasse(db, { nome: '3INFO', anno: 2026, materie: ['TPSI', 'Sistemi e Reti'] });
	c.aggiungiStudente(db, classe, { cognome: 'Rossi', nome: 'Test', dal: '2026-09-01' });
	rossi = c.dettaglioClasse(db, classe)!.attivi[0].id;
	corsoId = elencoCorsi(db)[0].id;
});
const riga = () => finali(db, corsoId)!.studenti[0];

it('calcola le due medie annuali come nel progetto', () => {
	const voti = [9, 7].map((valore) => ({ valore, quadrimestre: 1 }));
	const q2 = [5, 5, 5].map((valore) => ({ valore, quadrimestre: 2 }));
	expect(medieAnno([...voti, ...q2], 8)).toEqual({ tutti: 6.2, conQ1: 5.75 });
	expect(medieAnno([...voti, ...q2], null)).toEqual({ tutti: 6.2, conQ1: null });
	expect(medieAnno(voti, 8)).toEqual({ tutti: 8, conQ1: 8 });
	expect(medieAnno([], null)).toEqual({ tutti: null, conQ1: null });
});

it('scrive, corregge e cancella un voto finale', () => {
	salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo: 'q1', valore: 6.5 });
	salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo: 'q1', valore: 7 });
	salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo: 'anno', valore: 8 });
	expect(riga().finali).toEqual({ q1: 7, pagellino: null, anno: 8 });
	salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo: 'q1', valore: null });
	expect(riga().finali).toEqual({ q1: null, pagellino: null, anno: 8 });
});

it('a fine anno accetta solo voti interi', () => {
	const salva = (periodo: string, valore: number) => () =>
		salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo, valore });
	expect(salva('anno', 6.5)).toThrow('intero');
	expect(salva('pagellino', 6.5)).not.toThrow();
	expect(salva('q1', 11)).toThrow();
	expect(salva('altro', 6)).toThrow('Periodo');
});

it('riporta i voti con il quadrimestre della prova e la data del recupero', () => {
	const provaId = creaProva(db, corsoId, {
		titolo: 'V1',
		data: '2026-12-10',
		quadrimestre: 1,
		tipo: 'scritto'
	});
	salvaVoto(db, corsoId, { provaId, iscrizioneId: rossi, valore: 7, data: '2027-02-10' });
	expect(riga().voti).toEqual([{ valore: 7, data: '2027-02-10', quadrimestre: 1 }]);
});

it('la data del pagellino vale per tutta la classe', () => {
	expect(finali(db, corsoId)!.dataPagellino).toBe('2027-04-30');
	impostaDataPagellino(db, corsoId, '2027-04-10');
	for (const corso of elencoCorsi(db))
		expect(finali(db, corso.id)!.dataPagellino).toBe('2027-04-10');
	expect(() => impostaDataPagellino(db, corsoId, '2026-04-10')).toThrow('2026/27');
});

it('chi non è più in classe non riceve voti finali', () => {
	c.rimuoviStudente(db, classe, rossi);
	expect(() => salvaFinale(db, corsoId, { iscrizioneId: rossi, periodo: 'q1', valore: 6 })).toThrow(
		'non è più'
	);
});
