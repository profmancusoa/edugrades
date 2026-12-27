import { error } from '@sveltejs/kit';
import { oggi } from '#lib/scuola.ts';
import { prova, testo } from '#lib/server/azioni.ts';
import { db } from '#lib/server/db/index.ts';
import { finali, impostaDataPagellino, PERIODI, type Periodo } from '#lib/server/finali.ts';
import { elencoCorsi } from '#lib/server/voti.ts';
import type { Actions, PageServerLoad } from './$types';

/** Il periodo che probabilmente interessa adesso. */
function periodoAttuale(): Periodo {
	const mese = Number(oggi().slice(5, 7));
	if (mese >= 9 || mese === 1) return 'q1';
	return mese <= 4 ? 'pagellino' : 'anno';
}

export const load: PageServerLoad = ({ params, url }) => {
	const dati = finali(db, Number(params.corso));
	if (!dati) error(404, 'Materia non trovata');
	const periodo = PERIODI.find((p) => p === url.searchParams.get('periodo')) ?? periodoAttuale();
	return { ...dati, periodo, corsi: elencoCorsi(db) };
};

export const actions: Actions = {
	dataPagellino: async ({ params, request }) => {
		const dati = await request.formData();
		return prova(() => {
			impostaDataPagellino(db, Number(params.corso), testo(dati, 'data'));
			return { ok: true };
		});
	}
};
