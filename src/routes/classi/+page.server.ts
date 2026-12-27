import { redirect } from '@sveltejs/kit';
import { prova, testo } from '#lib/server/azioni.ts';
import { creaClasse, elencoClassi } from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const [prima] = elencoClassi(db);
	if (prima) redirect(307, `/classi/${prima.id}`);
};

export const actions: Actions = {
	crea: async ({ request }) => {
		const dati = await request.formData();
		const esito = prova(() =>
			creaClasse(db, {
				nome: testo(dati, 'nome'),
				anno: Number(testo(dati, 'anno')),
				materie: dati.getAll('materie').map(String)
			})
		);
		if (typeof esito !== 'number') return esito;
		const copia = Number(testo(dati, 'copia'));
		redirect(303, `/classi/${esito}${copia ? `?copia=${copia}` : ''}`);
	}
};
