import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import * as c from './classi.ts';
import { apri, type Db } from './db/apri.ts';
import { corsi, iscrizioni, prove, studenti, voti } from './db/schema.ts';

let db: Db;
let terza: number;
const DAL = '2026-09-01';

beforeEach(() => {
	db = apri(':memory:');
	terza = c.creaClasse(db, { nome: '3info', anno: 2026, materie: ['TPSI', 'Sistemi e Reti'] });
});

const aggiungi = (classe: number, cognome: string, nome = 'Test') =>
	c.aggiungiStudente(db, classe, { cognome, nome, dal: DAL });
const attivi = (classe: number) => c.dettaglioClasse(db, classe)!.attivi;
const id = (classe: number, cognome: string) =>
	attivi(classe).find((s) => s.cognome === cognome)!.id;

function daiVoto(classe: number, iscrizioneId: number) {
	const corso = db
		.select()
		.from(corsi)
		.where(and(eq(corsi.classeId, classe), eq(corsi.materia, 'TPSI')))
		.get()!;
	const { id: provaId } = db
		.insert(prove)
		.values({
			corsoId: corso.id,
			titolo: 'V1',
			data: '2026-10-12',
			quadrimestre: 1,
			tipo: 'scritto'
		})
		.returning()
		.get();
	db.insert(voti).values({ provaId, iscrizioneId, valore: 7.5, data: '2026-10-12' }).run();
}

describe('classi', () => {
	it('non accetta due classi uguali nello stesso anno, ma sì in anni diversi', () => {
		expect(() => c.creaClasse(db, { nome: ' 3INFO ', anno: 2026, materie: ['TPSI'] })).toThrow(
			'esiste già'
		);
		expect(c.creaClasse(db, { nome: '3INFO', anno: 2027, materie: ['TPSI'] })).toBeGreaterThan(0);
	});

	it('cambia nome e materie, ma non toglie una materia con delle prove', () => {
		c.modificaClasse(db, terza, { nome: '3INFO', materie: ['TPSI', 'GPO'] });
		expect(c.dettaglioClasse(db, terza)!.materie).toEqual(['TPSI', 'GPO']);
		aggiungi(terza, 'Rossi');
		daiVoto(terza, id(terza, 'Rossi'));
		expect(() => c.modificaClasse(db, terza, { nome: 'X', materie: ['GPO'] })).toThrow('TPSI');
		expect(c.dettaglioClasse(db, terza)!.nome).toBe('3INFO');
	});

	it('elimina una classe vuota di prove ma non una con voti', () => {
		aggiungi(terza, 'Rossi');
		const altra = c.creaClasse(db, { nome: '4INFO', anno: 2026, materie: ['TPSI'] });
		aggiungi(altra, 'Verdi');
		c.eliminaClasse(db, altra);
		expect(db.select().from(studenti).all()).toHaveLength(1);
		daiVoto(terza, id(terza, 'Rossi'));
		expect(() => c.eliminaClasse(db, terza)).toThrow('non si può eliminare');
	});
});

describe('copia da un’altra classe', () => {
	it('collega le stesse persone, con il BES, senza chi è stato tolto o rimosso', () => {
		for (const n of ['Rossi', 'Bianchi', 'Verdi', 'Neri']) aggiungi(terza, n);
		c.impostaBes(db, terza, id(terza, 'Rossi'), true);
		c.rimuoviStudente(db, terza, id(terza, 'Neri'));
		const quarta = c.creaClasse(db, { nome: '4INFO', anno: 2027, materie: ['TPSI'] });
		const [origine] = c.classiDaCuiCopiare(db, quarta);
		expect(origine.studenti.map((s) => s.cognome)).toEqual(['Bianchi', 'Rossi', 'Verdi']);
		const scelti = origine.studenti.filter((s) => s.cognome !== 'Verdi').map((s) => s.id);
		c.copiaStudenti(db, quarta, { origineId: terza, studenti: scelti, dal: '2027-09-01' });
		expect(attivi(quarta).map((s) => [s.cognome, s.besDal])).toEqual([
			['Bianchi', null],
			['Rossi', '2027-09-01']
		]);
		expect(db.select().from(studenti).all()).toHaveLength(4);
		expect(() =>
			c.copiaStudenti(db, quarta, { origineId: terza, studenti: scelti, dal: '2027-09-01' })
		).toThrow('almeno uno');
	});
});

describe('studenti', () => {
	it('segnala gli omonimi e lascia scegliere', () => {
		aggiungi(terza, 'Rossi', 'Marco');
		const quarta = c.creaClasse(db, { nome: '4INFO', anno: 2027, materie: ['TPSI'] });
		const esito = c.aggiungiStudente(db, quarta, { cognome: ' rossi', nome: 'MARCO', dal: DAL });
		expect(esito.omonimi).toMatchObject([{ qui: false, classi: ['3INFO 2026/27'] }]);
		expect(attivi(quarta)).toHaveLength(0);
		const dati = { cognome: 'Rossi', nome: 'Marco', dal: DAL };
		c.aggiungiStudente(db, quarta, { ...dati, persona: esito.omonimi![0].id });
		expect(db.select().from(studenti).all()).toHaveLength(1);
		c.aggiungiStudente(db, quarta, { ...dati, persona: 'nuova' });
		expect(db.select().from(studenti).all()).toHaveLength(2);
	});

	it('rimuovere conserva i voti, ripristinare li ritrova', () => {
		aggiungi(terza, 'Rossi');
		const rossi = id(terza, 'Rossi');
		daiVoto(terza, rossi);
		c.rimuoviStudente(db, terza, rossi);
		expect(attivi(terza)).toHaveLength(0);
		expect(db.select().from(voti).all()).toHaveLength(1);
		expect(() => aggiungi(terza, 'Rossi')).toThrow('rimossi');
		c.ripristinaStudente(db, terza, rossi);
		expect(attivi(terza)[0].id).toBe(rossi);
	});

	it('elimina per sempre solo chi è già rimosso, e solo da questa classe', () => {
		aggiungi(terza, 'Rossi');
		const rossi = id(terza, 'Rossi');
		const quarta = c.creaClasse(db, { nome: '4INFO', anno: 2027, materie: ['TPSI'] });
		const persona = db.select().from(iscrizioni).get()!.studenteId;
		c.copiaStudenti(db, quarta, { origineId: terza, studenti: [persona], dal: DAL });
		daiVoto(terza, rossi);
		expect(() => c.eliminaStudente(db, terza, rossi)).toThrow('Prima rimuovi');
		c.rimuoviStudente(db, terza, rossi);
		c.eliminaStudente(db, terza, rossi);
		expect(db.select().from(voti).all()).toHaveLength(0);
		expect(attivi(quarta)).toHaveLength(1);
	});

	it('ad anno avviato ingresso e BES partono da oggi, prima dall’inizio dell’anno', () => {
		aggiungi(terza, 'Rossi');
		const rossi = id(terza, 'Rossi');
		expect(c.dataPredefinita(db, terza)).toBe(DAL);
		daiVoto(terza, rossi);
		expect(c.dataPredefinita(db, terza)).not.toBe(DAL);
	});

	it('non tocca studenti di un’altra classe', () => {
		aggiungi(terza, 'Rossi');
		const quarta = c.creaClasse(db, { nome: '4INFO', anno: 2027, materie: ['TPSI'] });
		expect(() => c.rimuoviStudente(db, quarta, id(terza, 'Rossi'))).toThrow('non è più');
	});

	it('rifiuta date impossibili', () => {
		expect(() =>
			c.aggiungiStudente(db, terza, { cognome: 'A', nome: 'B', dal: '2026-02-31' })
		).toThrow('data');
	});
});

it('il database accetta solo voti interi e mezzi da 1 a 10', () => {
	aggiungi(terza, 'Rossi');
	daiVoto(terza, id(terza, 'Rossi'));
	for (const valore of [7.25, 0.5, 10.5])
		expect(() => db.update(voti).set({ valore }).run()).toThrow();
});
