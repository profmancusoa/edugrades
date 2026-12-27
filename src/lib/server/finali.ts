import { and, eq } from 'drizzle-orm';
import { votoValido } from '#lib/calcoli.ts';
import { dataNellAnno, ErroreUtente } from './classi.ts';
import type { Db } from './db/apri.ts';
import { classi, iscrizioni, votiFinali } from './db/schema.ts';
import { elencoCorsi, griglia } from './voti.ts';

export const PERIODI = ['q1', 'pagellino', 'anno'] as const;
export type Periodo = (typeof PERIODI)[number];

/** Studenti di un corso con i loro voti e i voti finali già decisi. */
export function finali(db: Db, corsoId: number) {
	const g = griglia(db, corsoId);
	if (!g) return null;
	const quadrimestri = new Map(g.prove.map((p) => [p.id, p.quadrimestre]));
	const decisi = db.select().from(votiFinali).where(eq(votiFinali.corsoId, corsoId)).all();
	const { dataPagellino } = db
		.select({ dataPagellino: classi.dataPagellino })
		.from(classi)
		.where(eq(classi.id, g.corso.classeId))
		.get()!;
	return {
		corso: g.corso,
		dataPagellino: dataPagellino ?? `${g.corso.anno + 1}-04-30`,
		studenti: g.studenti.map((s) => {
			const deciso = (p: Periodo) =>
				decisi.find((v) => v.iscrizioneId === s.id && v.periodo === p)?.valore ?? null;
			return {
				id: s.id,
				cognome: s.cognome,
				nome: s.nome,
				bes: !!s.besDal,
				voti: g.voti
					.filter((v) => v.iscrizioneId === s.id)
					.map((v) => ({
						valore: v.valore,
						data: v.data,
						quadrimestre: quadrimestri.get(v.provaId)!
					})),
				finali: { q1: deciso('q1'), pagellino: deciso('pagellino'), anno: deciso('anno') }
			};
		})
	};
}

export function salvaFinale(
	db: Db,
	corsoId: number,
	dati: { iscrizioneId: number; periodo: string; valore: number | null }
) {
	const corso = elencoCorsi(db).find((c) => c.id === corsoId);
	const studente = db.select().from(iscrizioni).where(eq(iscrizioni.id, dati.iscrizioneId)).get();
	if (!corso || !studente || studente.al || studente.classeId !== corso.classeId)
		throw new ErroreUtente('Questo studente non è più nella classe.');
	const periodo = PERIODI.find((p) => p === dati.periodo);
	if (!periodo) throw new ErroreUtente('Periodo non valido.');

	if (dati.valore === null) {
		db.delete(votiFinali)
			.where(
				and(
					eq(votiFinali.corsoId, corsoId),
					eq(votiFinali.iscrizioneId, studente.id),
					eq(votiFinali.periodo, periodo)
				)
			)
			.run();
		return;
	}
	if (!votoValido(dati.valore))
		throw new ErroreUtente('Il voto deve essere intero o mezzo, da 1 a 10.');
	if (periodo === 'anno' && !Number.isInteger(dati.valore))
		throw new ErroreUtente('Il voto di fine anno deve essere intero, da 1 a 10.');
	db.insert(votiFinali)
		.values({ corsoId, iscrizioneId: studente.id, periodo, valore: dati.valore })
		.onConflictDoUpdate({
			target: [votiFinali.corsoId, votiFinali.iscrizioneId, votiFinali.periodo],
			set: { valore: dati.valore }
		})
		.run();
}

/** La data del pagellino vale per tutte le materie della classe. */
export function impostaDataPagellino(db: Db, corsoId: number, data: string) {
	const corso = elencoCorsi(db).find((c) => c.id === corsoId);
	if (!corso) throw new ErroreUtente('Questa materia non esiste più.');
	dataNellAnno(corso.anno, data);
	db.update(classi).set({ dataPagellino: data }).where(eq(classi.id, corso.classeId)).run();
}
