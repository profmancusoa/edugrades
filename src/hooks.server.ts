import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { controllaSessione } from '#lib/server/accesso.ts';
import { COOKIE, scriviCookie } from '#lib/server/cookie.ts';
import { db } from '#lib/server/db/index.ts';

/** Senza accesso si vede solo la pagina della password: vale per ogni richiesta, dati compresi. */
export const handle: Handle = async ({ event, resolve }) => {
	const codice = event.cookies.get(COOKIE);
	const { valida, rinnovata } = controllaSessione(db, codice);
	if (codice && rinnovata) scriviCookie(event.cookies, event.url, codice);

	if (!valida && event.route.id !== '/accesso') {
		if (event.request.method === 'PUT')
			return Response.json(
				{ errore: 'Accesso scaduto: ricarica la pagina, entra e riscrivi questo voto.' },
				{ status: 401 }
			);
		const da = event.request.method === 'GET' ? event.url.pathname + event.url.search : '/';
		redirect(303, `/accesso?da=${encodeURIComponent(da)}`);
	}

	const risposta = await resolve(event);
	// Dopo l'uscita, il tasto Indietro non deve mostrare voti rimasti in memoria.
	risposta.headers.set('cache-control', 'no-store');
	return risposta;
};
