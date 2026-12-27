import { fail, redirect } from '@sveltejs/kit';
import { controllaSessione, entra, esci, haPassword, scegliPassword } from '#lib/server/accesso.ts';
import { testo } from '#lib/server/azioni.ts';
import { ErroreUtente } from '#lib/server/classi.ts';
import { COOKIE, scriviCookie } from '#lib/server/cookie.ts';
import { db } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

/** Solo pagine di questa app: un link costruito ad arte non deve portare altrove. */
function destinazione(url: URL) {
	const da = url.searchParams.get('da') ?? '/';
	const meta = new URL(da, url.origin);
	return da.startsWith('/') && meta.origin === url.origin ? meta.pathname + meta.search : '/';
}

export const load: PageServerLoad = ({ cookies, url }) => {
	if (controllaSessione(db, cookies.get(COOKIE)).valida) redirect(303, destinazione(url));
	return { nuova: !haPassword(db) };
};

export const actions: Actions = {
	entra: async ({ request, cookies, url }) => {
		const d = await request.formData();
		let codice: string;
		try {
			codice = haPassword(db)
				? await entra(db, testo(d, 'password'))
				: await scegliPassword(db, testo(d, 'password'), testo(d, 'conferma'));
		} catch (e) {
			if (e instanceof ErroreUtente) return fail(400, { errore: e.message });
			throw e;
		}
		scriviCookie(cookies, url, codice);
		redirect(303, destinazione(url));
	},
	esci: ({ cookies }) => {
		esci(db, cookies.get(COOKIE));
		cookies.delete(COOKIE, { path: '/' });
		redirect(303, '/accesso');
	}
};
