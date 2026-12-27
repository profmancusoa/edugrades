import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { inizioAnno, MATERIE, mostraAnno, oggi } from '#lib/scuola.ts';
import type { Db } from './db/apri.ts';
import { classi, corsi, iscrizioni, note, prove, studenti, voti, votiFinali } from './db/schema.ts';

/** Errore da mostrare al docente così com'è. */
export class ErroreUtente extends Error {}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Dbx = Db | Tx;

export const pulisci = (s: string) => s.trim().replace(/\s+/g, ' ');
const confronta = (s: string) => pulisci(s).toLocaleLowerCase('it');
export const ordineAlfabetico = (
	a: { cognome: string; nome: string },
	b: { cognome: string; nome: string }
) => a.cognome.localeCompare(b.cognome, 'it') || a.nome.localeCompare(b.nome, 'it');

export function dataValida(data: string) {
	const d = new Date(`${data}T00:00:00Z`);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(+d) || d.toISOString().slice(0, 10) !== data)
		throw new ErroreUtente('La data non è valida.');
	return data;
}

export function dataNellAnno(anno: number, data: string) {
	dataValida(data);
	if (data < inizioAnno(anno) || data >= inizioAnno(anno + 1))
		throw new ErroreUtente(`La data non è nell'anno scolastico ${mostraAnno(anno)}.`);
}

function trovaClasse(db: Dbx, id: number) {
	const classe = db.select().from(classi).where(eq(classi.id, id)).get();
	if (!classe) throw new ErroreUtente('Questa classe non esiste più.');
	return classe;
}

/** L'iscrizione, solo se appartiene alla classe indicata. */
function trovaIscrizione(db: Dbx, classeId: number, id: number) {
	const riga = db
		.select()
		.from(iscrizioni)
		.where(and(eq(iscrizioni.id, id), eq(iscrizioni.classeId, classeId)))
		.get();
	if (!riga) throw new ErroreUtente('Questo studente non è più nella classe.');
	return riga;
}

const haProve = (db: Dbx, classeId: number) =>
	!!db
		.select({ id: prove.id })
		.from(prove)
		.innerJoin(corsi, eq(prove.corsoId, corsi.id))
		.where(eq(corsi.classeId, classeId))
		.get();

/** Finché non ci sono prove la classe è in preparazione: tutti ci sono dall'inizio dell'anno. */
export function dataPredefinita(db: Dbx, classeId: number) {
	const classe = trovaClasse(db, classeId);
	return haProve(db, classeId) ? oggi() : inizioAnno(classe.anno);
}

// ---------- Classi ----------

export function elencoClassi(db: Dbx) {
	return db.select().from(classi).orderBy(desc(classi.anno), asc(classi.nome)).all();
}

function materieValide(materie: string[]) {
	const scelte = MATERIE.filter((m) => materie.includes(m));
	if (!scelte.length) throw new ErroreUtente('Scegli almeno una materia.');
	return scelte;
}

function nomeClasseLibero(db: Dbx, nome: string, anno: number, esclusa?: number) {
	const pulito = pulisci(nome).toLocaleUpperCase('it');
	if (!pulito) throw new ErroreUtente('Scrivi il nome della classe.');
	if (!Number.isInteger(anno) || anno < 2000 || anno > 2100)
		throw new ErroreUtente("L'anno scolastico non è valido.");
	const altra = db
		.select()
		.from(classi)
		.where(and(eq(classi.nome, pulito), eq(classi.anno, anno)))
		.get();
	if (altra && altra.id !== esclusa)
		throw new ErroreUtente(`La classe ${pulito} ${mostraAnno(anno)} esiste già.`);
	return pulito;
}

export function creaClasse(db: Db, dati: { nome: string; anno: number; materie: string[] }) {
	return db.transaction((tx) => {
		const nome = nomeClasseLibero(tx, dati.nome, dati.anno);
		const materie = materieValide(dati.materie);
		const { id } = tx
			.insert(classi)
			.values({ nome, anno: dati.anno })
			.returning({ id: classi.id })
			.get();
		tx.insert(corsi)
			.values(materie.map((materia) => ({ classeId: id, materia })))
			.run();
		return id;
	});
}

export function modificaClasse(db: Db, id: number, dati: { nome: string; materie: string[] }) {
	db.transaction((tx) => {
		const classe = trovaClasse(tx, id);
		const nome = nomeClasseLibero(tx, dati.nome, classe.anno, id);
		const materie = materieValide(dati.materie);
		tx.update(classi).set({ nome }).where(eq(classi.id, id)).run();

		const attuali = tx.select().from(corsi).where(eq(corsi.classeId, id)).all();
		for (const corso of attuali.filter((c) => !materie.some((m) => m === c.materia))) {
			const usato = [prove, note, votiFinali].some((t) =>
				tx.select({ id: t.id }).from(t).where(eq(t.corsoId, corso.id)).get()
			);
			if (usato)
				throw new ErroreUtente(`${corso.materia} contiene già voti o note: non si può togliere.`);
			tx.delete(corsi).where(eq(corsi.id, corso.id)).run();
		}
		const nuove = materie.filter((m) => !attuali.some((c) => c.materia === m));
		if (nuove.length)
			tx.insert(corsi)
				.values(nuove.map((materia) => ({ classeId: id, materia })))
				.run();
	});
}

/** Solo per classi create per sbaglio: se ci sono già dati non si elimina. */
export function eliminaClasse(db: Db, id: number) {
	db.transaction((tx) => {
		trovaClasse(tx, id);
		const idCorsi = tx.select({ id: corsi.id }).from(corsi).where(eq(corsi.classeId, id));
		const usata = [prove, note, votiFinali].some((t) =>
			tx.select({ id: t.id }).from(t).where(inArray(t.corsoId, idCorsi)).get()
		);
		if (usata) throw new ErroreUtente('La classe contiene già prove o note: non si può eliminare.');
		const righe = tx.select().from(iscrizioni).where(eq(iscrizioni.classeId, id)).all();
		for (const riga of righe) eliminaIscrizione(tx, riga);
		tx.delete(corsi).where(eq(corsi.classeId, id)).run();
		tx.delete(classi).where(eq(classi.id, id)).run();
	});
}

export function dettaglioClasse(db: Dbx, id: number) {
	const classe = db.select().from(classi).where(eq(classi.id, id)).get();
	if (!classe) return null;
	const materie = db.select().from(corsi).where(eq(corsi.classeId, id)).all();
	const righe = db
		.select({
			id: iscrizioni.id,
			cognome: studenti.cognome,
			nome: studenti.nome,
			dal: iscrizioni.dal,
			al: iscrizioni.al,
			besDal: iscrizioni.besDal
		})
		.from(iscrizioni)
		.innerJoin(studenti, eq(iscrizioni.studenteId, studenti.id))
		.where(eq(iscrizioni.classeId, id))
		.all()
		.sort(ordineAlfabetico);
	return {
		...classe,
		materie: MATERIE.filter((m) => materie.some((c) => c.materia === m)) as string[],
		attivi: righe.filter((r) => !r.al),
		rimossi: righe.filter((r) => r.al),
		dataPredefinita: dataPredefinita(db, id)
	};
}

// ---------- Studenti ----------

/** Studenti copiabili da ogni altra classe: chi è ancora iscritto e non è già in questa. */
export function classiDaCuiCopiare(db: Dbx, classeId: number) {
	const presenti = new Set(
		db
			.select({ id: iscrizioni.studenteId })
			.from(iscrizioni)
			.where(eq(iscrizioni.classeId, classeId))
			.all()
			.map((r) => r.id)
	);
	const righe = db
		.select({
			classeId: iscrizioni.classeId,
			studenteId: studenti.id,
			cognome: studenti.cognome,
			nome: studenti.nome,
			al: iscrizioni.al,
			besDal: iscrizioni.besDal
		})
		.from(iscrizioni)
		.innerJoin(studenti, eq(iscrizioni.studenteId, studenti.id))
		.where(ne(iscrizioni.classeId, classeId))
		.all()
		.filter((r) => !r.al)
		.sort(ordineAlfabetico);
	return elencoClassi(db)
		.filter((c) => c.id !== classeId)
		.map((c) => ({
			id: c.id,
			nome: c.nome,
			anno: c.anno,
			studenti: righe
				.filter((r) => r.classeId === c.id)
				.map((r) => ({
					id: r.studenteId,
					cognome: r.cognome,
					nome: r.nome,
					bes: !!r.besDal,
					presente: presenti.has(r.studenteId)
				}))
		}))
		.filter((c) => c.studenti.length);
}

export function copiaStudenti(
	db: Db,
	classeId: number,
	dati: { origineId: number; studenti: number[]; dal: string }
) {
	return db.transaction((tx) => {
		trovaClasse(tx, classeId);
		const dal = dataValida(dati.dal);
		const origine = classiDaCuiCopiare(tx, classeId).find((c) => c.id === dati.origineId);
		const scelti = origine?.studenti.filter((s) => dati.studenti.includes(s.id) && !s.presente);
		if (!scelti?.length) throw new ErroreUtente('Scegli almeno uno studente da copiare.');
		tx.insert(iscrizioni)
			.values(scelti.map((s) => ({ studenteId: s.id, classeId, dal, besDal: s.bes ? dal : null })))
			.run();
		return scelti.length;
	});
}

/**
 * Aggiunge uno studente. Se in altre classi c'è già qualcuno con lo stesso nome non decide da solo:
 * restituisce gli omonimi, e il docente dice se è la stessa persona o un'altra.
 */
export function aggiungiStudente(
	db: Db,
	classeId: number,
	dati: { cognome: string; nome: string; dal: string; persona?: number | 'nuova' }
) {
	return db.transaction((tx) => {
		trovaClasse(tx, classeId);
		const cognome = pulisci(dati.cognome);
		const nome = pulisci(dati.nome);
		if (!cognome || !nome) throw new ErroreUtente('Scrivi cognome e nome.');
		const dal = dataValida(dati.dal);

		const omonimi = tx
			.select()
			.from(studenti)
			.all()
			.filter(
				(s) => confronta(s.cognome) === confronta(cognome) && confronta(s.nome) === confronta(nome)
			)
			.map((s) => ({
				id: s.id,
				classi: tx
					.select({
						id: classi.id,
						nome: classi.nome,
						anno: classi.anno,
						al: iscrizioni.al
					})
					.from(iscrizioni)
					.innerJoin(classi, eq(iscrizioni.classeId, classi.id))
					.where(eq(iscrizioni.studenteId, s.id))
					.orderBy(desc(classi.anno))
					.all()
			}));

		let studenteId: number;
		if (dati.persona === undefined && omonimi.length) {
			const qui = omonimi.flatMap((o) => o.classi).find((c) => c.id === classeId);
			if (qui?.al)
				throw new ErroreUtente(
					`${cognome} ${nome} è tra gli studenti rimossi: ripristina da lì, così ritrovi i voti.`
				);
			return {
				omonimi: omonimi.map((o) => ({
					id: o.id,
					qui: o.classi.some((c) => c.id === classeId),
					classi: o.classi.map((c) => `${c.nome} ${mostraAnno(c.anno)}`)
				}))
			};
		}
		if (typeof dati.persona === 'number') {
			const scelto = omonimi.find((o) => o.id === dati.persona);
			if (!scelto || scelto.classi.some((c) => c.id === classeId))
				throw new ErroreUtente('Questo studente non si può aggiungere: ricarica la pagina.');
			studenteId = scelto.id;
		} else {
			studenteId = tx
				.insert(studenti)
				.values({ cognome, nome })
				.returning({ id: studenti.id })
				.get().id;
		}
		tx.insert(iscrizioni).values({ studenteId, classeId, dal }).run();
		return { aggiunto: `${cognome} ${nome}` };
	});
}

export function modificaStudente(
	db: Db,
	classeId: number,
	iscrizioneId: number,
	dati: { cognome: string; nome: string; dal: string; besDal: string | null }
) {
	db.transaction((tx) => {
		const riga = trovaIscrizione(tx, classeId, iscrizioneId);
		const cognome = pulisci(dati.cognome);
		const nome = pulisci(dati.nome);
		if (!cognome || !nome) throw new ErroreUtente('Scrivi cognome e nome.');
		tx.update(studenti).set({ cognome, nome }).where(eq(studenti.id, riga.studenteId)).run();
		tx.update(iscrizioni)
			.set({ dal: dataValida(dati.dal), besDal: dati.besDal ? dataValida(dati.besDal) : null })
			.where(eq(iscrizioni.id, iscrizioneId))
			.run();
	});
}

export function impostaBes(db: Db, classeId: number, iscrizioneId: number, bes: boolean) {
	const riga = trovaIscrizione(db, classeId, iscrizioneId);
	if (bes === !!riga.besDal) return;
	const predefinita = dataPredefinita(db, classeId);
	const besDal = bes ? (predefinita > riga.dal ? predefinita : riga.dal) : null;
	db.update(iscrizioni).set({ besDal }).where(eq(iscrizioni.id, iscrizioneId)).run();
}

/** Lo studente esce dalla classe, ma i suoi voti restano. */
export function rimuoviStudente(db: Db, classeId: number, iscrizioneId: number) {
	trovaIscrizione(db, classeId, iscrizioneId);
	db.update(iscrizioni).set({ al: oggi() }).where(eq(iscrizioni.id, iscrizioneId)).run();
}

export function ripristinaStudente(db: Db, classeId: number, iscrizioneId: number) {
	trovaIscrizione(db, classeId, iscrizioneId);
	db.update(iscrizioni).set({ al: null }).where(eq(iscrizioni.id, iscrizioneId)).run();
}

function eliminaIscrizione(tx: Tx, riga: { id: number; studenteId: number }) {
	for (const t of [voti, votiFinali, note]) tx.delete(t).where(eq(t.iscrizioneId, riga.id)).run();
	tx.delete(iscrizioni).where(eq(iscrizioni.id, riga.id)).run();
	const altrove = tx
		.select({ id: iscrizioni.id })
		.from(iscrizioni)
		.where(eq(iscrizioni.studenteId, riga.studenteId))
		.get();
	if (!altrove) tx.delete(studenti).where(eq(studenti.id, riga.studenteId)).run();
}

/** Cancella per sempre lo studente da questa classe, voti compresi. Le altre classi non cambiano. */
export function eliminaStudente(db: Db, classeId: number, iscrizioneId: number) {
	db.transaction((tx) => {
		const riga = trovaIscrizione(tx, classeId, iscrizioneId);
		if (!riga.al) throw new ErroreUtente('Prima rimuovi lo studente dalla classe.');
		eliminaIscrizione(tx, riga);
	});
}
