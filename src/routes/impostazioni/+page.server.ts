import { fail } from '@sveltejs/kit';
import { cambiaPassword } from '#lib/server/accesso.ts';
import { prova, testo } from '#lib/server/azioni.ts';
import { ErroreUtente } from '#lib/server/classi.ts';
import { scriviCookie } from '#lib/server/cookie.ts';
import { db } from '#lib/server/db/index.ts';
import { salvaSoglie } from '#lib/server/impostazioni.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	soglie: async ({ request }) => {
		const d = await request.formData();
		return prova(() => {
			salvaSoglie(db, { varianza: testo(d, 'varianza'), derivata: testo(d, 'derivata') });
			return { ok: true };
		});
	},
	password: async ({ request, cookies, url }) => {
		const d = await request.formData();
		try {
			const codice = await cambiaPassword(db, {
				attuale: testo(d, 'attuale'),
				nuova: testo(d, 'nuova'),
				conferma: testo(d, 'conferma')
			});
			scriviCookie(cookies, url, codice);
			return { ok: true };
		} catch (e) {
			if (e instanceof ErroreUtente) return fail(400, { errore: e.message });
			throw e;
		}
	}
};
