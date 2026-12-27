import { error } from '@sveltejs/kit';
import { prova, testo } from '#lib/server/azioni.ts';
import { db } from '#lib/server/db/index.ts';
import { eliminaNota, salvaNota, scheda } from '#lib/server/scheda.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const dati = scheda(db, Number(params.id));
	if (!dati) error(404, 'Studente non trovato');
	return dati;
};

export const actions: Actions = {
	nota: async ({ params, request }) => {
		const d = await request.formData();
		return prova(() => {
			salvaNota(db, Number(params.id), {
				id: Number(testo(d, 'id')) || undefined,
				corsoId: Number(testo(d, 'corso')),
				data: testo(d, 'data'),
				tipo: testo(d, 'tipo'),
				testo: testo(d, 'testo')
			});
			return { ok: true };
		});
	},
	eliminaNota: async ({ params, request }) => {
		eliminaNota(db, Number(params.id), Number(testo(await request.formData(), 'id')));
		return { ok: true };
	}
};
