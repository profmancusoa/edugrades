import { error } from '@sveltejs/kit';
import { prova, testo } from '#lib/server/azioni.ts';
import { db } from '#lib/server/db/index.ts';
import * as v from '#lib/server/voti.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const dati = v.griglia(db, Number(params.corso));
	if (!dati) error(404, 'Materia non trovata');
	return { ...dati, corsi: v.elencoCorsi(db) };
};

const leggiProva = (d: FormData) => ({
	titolo: testo(d, 'titolo'),
	data: testo(d, 'data'),
	quadrimestre: Number(testo(d, 'quadrimestre')),
	tipo: testo(d, 'tipo')
});

export const actions: Actions = {
	salvaProva: async ({ params, request }) => {
		const dati = await request.formData();
		const id = Number(testo(dati, 'id'));
		const corso = Number(params.corso);
		return prova(() => {
			if (!id) return { nuova: v.creaProva(db, corso, leggiProva(dati)) };
			v.modificaProva(db, corso, id, leggiProva(dati));
			return { ok: true };
		});
	},
	eliminaProva: async ({ params, request }) => {
		const dati = await request.formData();
		return prova(() => {
			v.eliminaProva(db, Number(params.corso), Number(testo(dati, 'id')));
			return { ok: true };
		});
	}
};
