import { beforeEach, expect, it } from 'vitest';
import * as c from './classi.ts';
import { apri, type Db } from './db/apri.ts';
import { votiFinali } from './db/schema.ts';
import { eliminaNota, salvaNota, scheda } from './scheda.ts';
import { creaProva, elencoCorsi, salvaVoto } from './voti.ts';

let db: Db;
let terza: number;
let corso: number;
let bianchi: number;
let rossi: number;
const NOTA = { data: '2026-11-10', tipo: 'comunicazione', testo: 'Sentita la famiglia' };

beforeEach(() => {
	db = apri(':memory:');
	terza = c.creaClasse(db, { nome: '3INFO', anno: 2026, materie: ['TPSI'] });
	for (const cognome of ['Rossi', 'Bianchi'])
		c.aggiungiStudente(db, terza, { cognome, nome: 'Test', dal: '2026-09-01' });
	[bianchi, rossi] = c.dettaglioClasse(db, terza)!.attivi.map((s) => s.id);
	corso = elencoCorsi(db)[0].id;
});
const prova = (titolo: string, data: string) =>
	creaProva(db, corso, { titolo, data, quadrimestre: 1, tipo: 'scritto' });

it('mostra solo i voti dello studente, in ordine di data anche con un recupero', () => {
	const [p1, p2] = [prova('V1', '2026-10-12'), prova('V2', '2026-11-12')];
	salvaVoto(db, corso, { provaId: p1, iscrizioneId: rossi, valore: 5, data: '2026-12-01' });
	salvaVoto(db, corso, { provaId: p2, iscrizioneId: rossi, valore: 7 });
	salvaVoto(db, corso, { provaId: p1, iscrizioneId: bianchi, valore: 10 });
	const s = scheda(db, rossi)!;
	expect(s.materie[0].voti.map((v) => v.valore)).toEqual([7, 5]);
	expect(JSON.stringify(s)).not.toContain('Bianchi');
	expect(scheda(db, bianchi)!.materie[0].daRecuperare.map((p) => p.titolo)).toEqual(['V2']);
});

it('non fa recuperare prove senza voti o precedenti all’arrivo', () => {
	const p1 = prova('V1', '2026-10-12');
	prova('V2', '2026-11-12');
	salvaVoto(db, corso, { provaId: p1, iscrizioneId: rossi, valore: 6 });
	c.aggiungiStudente(db, terza, { cognome: 'Verdi', nome: 'Test', dal: '2026-11-01' });
	const verdi = c.dettaglioClasse(db, terza)!.attivi.find((s) => s.cognome === 'Verdi')!.id;
	expect(scheda(db, verdi)!.materie[0].daRecuperare).toEqual([]);
});

it('lo storico riporta media e voto finale dell’anno prima', () => {
	const p1 = prova('V1', '2026-10-12');
	salvaVoto(db, corso, { provaId: p1, iscrizioneId: rossi, valore: 6.5 });
	db.insert(votiFinali)
		.values({ corsoId: corso, iscrizioneId: rossi, periodo: 'anno', valore: 7 })
		.run();
	const quarta = c.creaClasse(db, { nome: '4INFO', anno: 2027, materie: ['TPSI'] });
	const persona = c.classiDaCuiCopiare(db, quarta)[0].studenti.find((s) => s.cognome === 'Rossi')!;
	c.copiaStudenti(db, quarta, { origineId: terza, studenti: [persona.id], dal: '2027-09-01' });
	const s = scheda(db, c.dettaglioClasse(db, quarta)!.attivi[0].id)!;
	expect(s.materie[0].voti).toEqual([]);
	expect(s.storico).toEqual([
		{
			id: rossi,
			classe: '3INFO',
			anno: 2026,
			materie: [{ nome: 'TPSI', media: 6.5, finale: 7 }]
		}
	]);
});

it('scrive, corregge ed elimina una nota', () => {
	salvaNota(db, rossi, { corsoId: corso, ...NOTA });
	const { id } = scheda(db, rossi)!.note[0];
	salvaNota(db, rossi, { id, corsoId: corso, ...NOTA, tipo: 'disciplinare' });
	expect(scheda(db, rossi)!.note).toMatchObject([{ tipo: 'disciplinare', materia: 'TPSI' }]);
	eliminaNota(db, bianchi, id); // nota di un altro: non succede nulla
	expect(scheda(db, rossi)!.note).toHaveLength(1);
	expect(() => salvaNota(db, bianchi, { id, corsoId: corso, ...NOTA })).toThrow('non esiste più');
	eliminaNota(db, rossi, id);
	expect(scheda(db, rossi)!.note).toEqual([]);
});

it('accetta una nota senza testo', () => {
	salvaNota(db, rossi, { corsoId: corso, ...NOTA, testo: ' ' });
	expect(scheda(db, rossi)!.note).toMatchObject([{ tipo: 'comunicazione', testo: '' }]);
});

it('rifiuta note incomplete o di un altro anno', () => {
	const salva = (x: object) => () => salvaNota(db, rossi, { corsoId: corso, ...NOTA, ...x });
	expect(salva({ tipo: 'altro' })).toThrow('tipo');
	expect(salva({ corsoId: 99 })).toThrow('materia');
	expect(salva({ data: '2025-10-10' })).toThrow('2026/27');
});
