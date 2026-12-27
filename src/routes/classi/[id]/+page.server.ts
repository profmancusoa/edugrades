import { error, redirect } from '@sveltejs/kit';
import { prova, testo } from '#lib/server/azioni.ts';
import * as c from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const classe = c.dettaglioClasse(db, Number(params.id));
	if (!classe) error(404, 'Classe non trovata');
	return { classe, origini: c.classiDaCuiCopiare(db, classe.id) };
};

/** Azione su questa classe: legge il modulo, esegue e conferma. */
const azione =
	<T>(esegui: (classeId: number, dati: FormData) => T) =>
	async ({ params, request }: RequestEvent) => {
		const dati = await request.formData();
		return prova(() => ({ ok: true, esito: esegui(Number(params.id), dati) }));
	};
const iscrizione = (dati: FormData) => Number(testo(dati, 'iscrizione'));

export const actions: Actions = {
	modifica: azione((id, d) =>
		c.modificaClasse(db, id, { nome: testo(d, 'nome'), materie: d.getAll('materie').map(String) })
	),
	elimina: async ({ params }) => {
		const errore = prova(() => c.eliminaClasse(db, Number(params.id)));
		if (errore) return errore;
		redirect(303, '/classi');
	},
	aggiungi: azione((id, d) => {
		const persona = testo(d, 'persona');
		return c.aggiungiStudente(db, id, {
			cognome: testo(d, 'cognome'),
			nome: testo(d, 'nome'),
			dal: testo(d, 'dal'),
			persona: persona === 'nuova' ? 'nuova' : persona ? Number(persona) : undefined
		});
	}),
	copia: azione((id, d) =>
		c.copiaStudenti(db, id, {
			origineId: Number(testo(d, 'origine')),
			studenti: d.getAll('studenti').map(Number),
			dal: testo(d, 'dal')
		})
	),
	studente: azione((id, d) =>
		c.modificaStudente(db, id, iscrizione(d), {
			cognome: testo(d, 'cognome'),
			nome: testo(d, 'nome'),
			dal: testo(d, 'dal'),
			besDal: testo(d, 'besDal') || null
		})
	),
	bes: azione((id, d) => c.impostaBes(db, id, iscrizione(d), testo(d, 'bes') === 'si')),
	rimuovi: azione((id, d) => c.rimuoviStudente(db, id, iscrizione(d))),
	ripristina: azione((id, d) => c.ripristinaStudente(db, id, iscrizione(d))),
	cancella: azione((id, d) => c.eliminaStudente(db, id, iscrizione(d)))
};
