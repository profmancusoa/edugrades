import { media, SOGLIE } from '#lib/calcoli.ts';
import type { Db } from './db/apri.ts';
import { elencoCorsi, griglia } from './voti.ts';

type Griglia = NonNullable<ReturnType<typeof griglia>>;

/** Prove che uno studente deve recuperare: già iniziate, fatte quando era in classe e senza voto. */
function daRecuperare(g: Griglia, s: Griglia['studenti'][number]) {
	return g.prove.filter(
		(p) =>
			s.dal <= p.data &&
			g.voti.some((v) => v.provaId === p.id) &&
			!g.voti.some((v) => v.provaId === p.id && v.iscrizioneId === s.id)
	);
}

/** Chi va come, in tutte le materie di una classe. */
export function andamentoClasse(db: Db, classeId: number) {
	const griglie = elencoCorsi(db)
		.filter((c) => c.classeId === classeId)
		.map((c) => griglia(db, c.id)!);
	if (!griglie.length) return null;
	return griglie[0].studenti.map((s) => ({
		id: s.id,
		cognome: s.cognome,
		nome: s.nome,
		bes: !!s.besDal,
		materie: griglie.map((g) => ({
			corsoId: g.corso.id,
			nome: g.corso.materia,
			voti: g.voti
				.filter((v) => v.iscrizioneId === s.id)
				.sort((a, b) => a.data.localeCompare(b.data))
				.map((v) => v.valore),
			daRecuperare: daRecuperare(g, s).map((p) => p.titolo)
		}))
	}));
}

/** Com'è andata ogni prova di una materia. Le prove senza voti non compaiono. */
export function andamentoMateria(db: Db, corsoId: number) {
	const g = griglia(db, corsoId);
	if (!g) return null;
	return {
		corso: g.corso,
		prove: g.prove
			.map((p) => {
				const voti = g.studenti.flatMap((s) => {
					const v = g.voti.find((x) => x.provaId === p.id && x.iscrizioneId === s.id);
					return v ? [{ id: s.id, nome: `${s.cognome} ${s.nome}`, valore: v.valore }] : [];
				});
				const valori = voti.map((v) => v.valore);
				return {
					id: p.id,
					titolo: p.titolo,
					data: p.data,
					tipo: p.tipo,
					quadrimestre: p.quadrimestre,
					voti,
					media: media(valori),
					insufficienti: valori.filter((v) => v < SOGLIE.sufficienza).length,
					daRecuperare: g.studenti
						.filter((s) => daRecuperare(g, s).includes(p))
						.map((s) => `${s.cognome} ${s.nome}`)
				};
			})
			.filter((p) => p.voti.length)
	};
}
