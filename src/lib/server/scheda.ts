import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { media } from '#lib/calcoli.ts';
import { dataNellAnno, ErroreUtente } from './classi.ts';
import type { Db } from './db/apri.ts';
import { classi, corsi, iscrizioni, note, prove, studenti, voti, votiFinali } from './db/schema.ts';

function trovaIscrizione(db: Db, id: number) {
	return db
		.select({
			id: iscrizioni.id,
			studenteId: studenti.id,
			cognome: studenti.cognome,
			nome: studenti.nome,
			dal: iscrizioni.dal,
			al: iscrizioni.al,
			besDal: iscrizioni.besDal,
			classeId: classi.id,
			classe: classi.nome,
			anno: classi.anno
		})
		.from(iscrizioni)
		.innerJoin(studenti, eq(iscrizioni.studenteId, studenti.id))
		.innerJoin(classi, eq(iscrizioni.classeId, classi.id))
		.where(eq(iscrizioni.id, id))
		.get();
}

/** Voti dello studente in un corso, in ordine di data. */
function votiDi(db: Db, iscrizioneId: number, corsoId: number) {
	return db
		.select({
			provaId: prove.id,
			titolo: prove.titolo,
			tipo: prove.tipo,
			quadrimestre: prove.quadrimestre,
			dataProva: prove.data,
			valore: voti.valore,
			data: voti.data,
			schemi: voti.schemi
		})
		.from(voti)
		.innerJoin(prove, eq(voti.provaId, prove.id))
		.where(and(eq(voti.iscrizioneId, iscrizioneId), eq(prove.corsoId, corsoId)))
		.orderBy(voti.data, prove.id)
		.all();
}

/** Tutto quello che riguarda un solo studente in un anno: mai dati dei compagni. */
export function scheda(db: Db, iscrizioneId: number) {
	const studente = trovaIscrizione(db, iscrizioneId);
	if (!studente) return null;
	const corsiDi = (classeId: number) =>
		db.select().from(corsi).where(eq(corsi.classeId, classeId)).orderBy(corsi.id).all();

	const finale = (iscrizione: number, corsoId: number, periodo: 'q1' | 'anno') =>
		db
			.select({ valore: votiFinali.valore })
			.from(votiFinali)
			.where(
				and(
					eq(votiFinali.iscrizioneId, iscrizione),
					eq(votiFinali.corsoId, corsoId),
					eq(votiFinali.periodo, periodo)
				)
			)
			.get()?.valore ?? null;

	const materie = corsiDi(studente.classeId).map((c) => {
		const presi = votiDi(db, studente.id, c.id);
		const fatte = new Set(presi.map((v) => v.provaId));
		const tutte = db.select().from(prove).where(eq(prove.corsoId, c.id)).orderBy(prove.data).all();
		// Le prove in cui nessuno ha ancora un voto sono da inserire, non da recuperare.
		const iniziate = new Set(
			db
				.select({ id: voti.provaId })
				.from(voti)
				.where(
					inArray(
						voti.provaId,
						tutte.map((p) => p.id)
					)
				)
				.all()
				.map((v) => v.id)
		);
		return {
			id: c.id,
			nome: c.materia,
			voti: presi,
			votoQ1: finale(studente.id, c.id, 'q1'),
			votoAnno: finale(studente.id, c.id, 'anno'),
			daRecuperare: tutte
				.filter(
					(p) =>
						iniziate.has(p.id) &&
						!fatte.has(p.id) &&
						studente.dal <= p.data &&
						(!studente.al || p.data < studente.al)
				)
				.map((p) => ({ id: p.id, titolo: p.titolo, data: p.data }))
		};
	});

	const annotazioni = db
		.select({
			id: note.id,
			corsoId: note.corsoId,
			materia: corsi.materia,
			data: note.data,
			tipo: note.tipo,
			testo: note.testo
		})
		.from(note)
		.innerJoin(corsi, eq(note.corsoId, corsi.id))
		.where(eq(note.iscrizioneId, studente.id))
		.orderBy(desc(note.data), desc(note.id))
		.all();

	const storico = db
		.select({ id: iscrizioni.id, classeId: classi.id, classe: classi.nome, anno: classi.anno })
		.from(iscrizioni)
		.innerJoin(classi, eq(iscrizioni.classeId, classi.id))
		.where(and(eq(iscrizioni.studenteId, studente.studenteId), ne(iscrizioni.id, studente.id)))
		.orderBy(desc(classi.anno))
		.all()
		.map((i) => ({
			id: i.id,
			classe: i.classe,
			anno: i.anno,
			materie: corsiDi(i.classeId).map((c) => ({
				nome: c.materia,
				media: media(votiDi(db, i.id, c.id).map((v) => v.valore)),
				finale: finale(i.id, c.id, 'anno')
			}))
		}));

	return { studente, materie, note: annotazioni, storico };
}

// ---------- Note ----------

export const TIPI_NOTA = ['comunicazione', 'disciplinare'] as const;

export function salvaNota(
	db: Db,
	iscrizioneId: number,
	dati: { id?: number; corsoId: number; data: string; tipo: string; testo: string }
) {
	const studente = trovaIscrizione(db, iscrizioneId);
	if (!studente) throw new ErroreUtente('Questo studente non esiste più.');
	const corso = db
		.select()
		.from(corsi)
		.where(and(eq(corsi.id, dati.corsoId), eq(corsi.classeId, studente.classeId)))
		.get();
	if (!corso) throw new ErroreUtente('Scegli la materia.');
	dataNellAnno(studente.anno, dati.data);
	const tipo = TIPI_NOTA.find((t) => t === dati.tipo);
	if (!tipo) throw new ErroreUtente('Scegli il tipo di nota.');

	const nota = { corsoId: corso.id, data: dati.data, tipo, testo: dati.testo.trim() };
	if (!dati.id) {
		db.insert(note)
			.values({ iscrizioneId, ...nota })
			.run();
		return;
	}
	const { changes } = db
		.update(note)
		.set(nota)
		.where(and(eq(note.id, dati.id), eq(note.iscrizioneId, iscrizioneId)))
		.run();
	if (!changes) throw new ErroreUtente('Questa nota non esiste più.');
}

export function eliminaNota(db: Db, iscrizioneId: number, id: number) {
	db.delete(note)
		.where(and(eq(note.id, id), eq(note.iscrizioneId, iscrizioneId)))
		.run();
}
