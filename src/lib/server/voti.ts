import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { votoValido } from '#lib/calcoli.ts';
import { inizioAnno, mostraAnno, TIPI, type Tipo } from '#lib/scuola.ts';
import { dataValida, ErroreUtente, ordineAlfabetico, pulisci } from './classi.ts';
import type { Db } from './db/apri.ts';
import { classi, corsi, iscrizioni, prove, studenti, voti } from './db/schema.ts';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Dbx = Db | Tx;

/** Tutti i corsi, dalla classe più recente. */
export function elencoCorsi(db: Dbx) {
	return db
		.select({
			id: corsi.id,
			materia: corsi.materia,
			classeId: classi.id,
			classe: classi.nome,
			anno: classi.anno
		})
		.from(corsi)
		.innerJoin(classi, eq(corsi.classeId, classi.id))
		.all()
		.sort((a, b) => b.anno - a.anno || a.classe.localeCompare(b.classe, 'it') || a.id - b.id);
}

/** Studenti ancora in classe, prove in ordine di data e voti di un corso. */
export function griglia(db: Dbx, corsoId: number) {
	const corso = elencoCorsi(db).find((c) => c.id === corsoId);
	if (!corso) return null;
	const righe = db
		.select({
			id: iscrizioni.id,
			cognome: studenti.cognome,
			nome: studenti.nome,
			dal: iscrizioni.dal,
			besDal: iscrizioni.besDal
		})
		.from(iscrizioni)
		.innerJoin(studenti, eq(iscrizioni.studenteId, studenti.id))
		.where(and(eq(iscrizioni.classeId, corso.classeId), isNull(iscrizioni.al)))
		.all()
		.sort(ordineAlfabetico);
	const colonne = db
		.select()
		.from(prove)
		.where(eq(prove.corsoId, corsoId))
		.orderBy(asc(prove.data), asc(prove.id))
		.all();
	const valori = db
		.select({
			provaId: voti.provaId,
			iscrizioneId: voti.iscrizioneId,
			valore: voti.valore,
			data: voti.data,
			schemi: voti.schemi
		})
		.from(voti)
		.where(
			inArray(
				voti.provaId,
				colonne.map((p) => p.id)
			)
		)
		.all();
	return { corso, studenti: righe, prove: colonne, voti: valori };
}

// ---------- Prove ----------

export type DatiProva = { titolo: string; data: string; quadrimestre: number; tipo: string };

function provaValida(db: Dbx, corsoId: number, dati: DatiProva) {
	const corso = elencoCorsi(db).find((c) => c.id === corsoId);
	if (!corso) throw new ErroreUtente('Questa materia non esiste più.');
	const titolo = pulisci(dati.titolo);
	if (!titolo) throw new ErroreUtente('Scrivi il titolo della prova.');
	dataNellAnno(corso.anno, dati.data);
	if (dati.quadrimestre !== 1 && dati.quadrimestre !== 2)
		throw new ErroreUtente('Scegli il quadrimestre.');
	if (!TIPI.some((t) => t === dati.tipo)) throw new ErroreUtente('Scegli il tipo di prova.');
	return { ...dati, titolo, tipo: dati.tipo as Tipo };
}

function dataNellAnno(anno: number, data: string) {
	dataValida(data);
	if (data < inizioAnno(anno) || data >= inizioAnno(anno + 1))
		throw new ErroreUtente(`La data non è nell'anno scolastico ${mostraAnno(anno)}.`);
}

function trovaProva(db: Dbx, corsoId: number, id: number) {
	const riga = db
		.select()
		.from(prove)
		.where(and(eq(prove.id, id), eq(prove.corsoId, corsoId)))
		.get();
	if (!riga) throw new ErroreUtente('Questa prova non esiste più.');
	return riga;
}

export function creaProva(db: Db, corsoId: number, dati: DatiProva) {
	return db
		.insert(prove)
		.values({ corsoId, ...provaValida(db, corsoId, dati) })
		.returning({ id: prove.id })
		.get().id;
}

export function modificaProva(db: Db, corsoId: number, id: number, dati: DatiProva) {
	db.transaction((tx) => {
		const prima = trovaProva(tx, corsoId, id);
		const valida = provaValida(tx, corsoId, dati);
		tx.update(prove).set(valida).where(eq(prove.id, id)).run();
		// I voti presi il giorno della prova la seguono; i recuperi tengono la loro data.
		tx.update(voti)
			.set({ data: valida.data })
			.where(and(eq(voti.provaId, id), eq(voti.data, prima.data)))
			.run();
	});
}

export function eliminaProva(db: Db, corsoId: number, id: number) {
	db.transaction((tx) => {
		trovaProva(tx, corsoId, id);
		tx.delete(voti).where(eq(voti.provaId, id)).run();
		tx.delete(prove).where(eq(prove.id, id)).run();
	});
}

// ---------- Voti ----------

/**
 * Scrive, corregge o (con valore null) cancella un voto.
 * `data` serve solo per i recuperi: di norma vale la data della prova.
 */
export function salvaVoto(
	db: Db,
	corsoId: number,
	dati: {
		provaId: number;
		iscrizioneId: number;
		valore: number | null;
		data?: string;
		schemi?: boolean;
	}
) {
	return db.transaction((tx) => {
		const prova = trovaProva(tx, corsoId, dati.provaId);
		const corso = elencoCorsi(tx).find((c) => c.id === corsoId)!;
		const studente = tx
			.select()
			.from(iscrizioni)
			.where(and(eq(iscrizioni.id, dati.iscrizioneId), eq(iscrizioni.classeId, corso.classeId)))
			.get();
		if (!studente || studente.al) throw new ErroreUtente('Questo studente non è più nella classe.');

		const questo = and(eq(voti.provaId, prova.id), eq(voti.iscrizioneId, studente.id));
		if (dati.valore === null) {
			tx.delete(voti).where(questo).run();
			return null;
		}
		if (!votoValido(dati.valore))
			throw new ErroreUtente('Il voto deve essere intero o mezzo, da 1 a 10.');
		if (dati.data !== undefined) {
			dataNellAnno(corso.anno, dati.data);
			if (dati.data < prova.data)
				throw new ErroreUtente('Il recupero non può essere prima della prova.');
		}
		const prima = tx.select().from(voti).where(questo).get();
		const data = dati.data ?? prima?.data ?? prova.data;
		const bes = !!studente.besDal && studente.besDal <= data;
		// Per un BES gli schemi sono la norma: si segna quando non li ha usati.
		const schemi = dati.schemi ?? (prima ? prima.schemi : bes ? true : null);
		const voto = { valore: dati.valore, data, schemi };
		tx.insert(voti)
			.values({ provaId: prova.id, iscrizioneId: studente.id, ...voto })
			.onConflictDoUpdate({ target: [voti.provaId, voti.iscrizioneId], set: voto })
			.run();
		return voto;
	});
}
