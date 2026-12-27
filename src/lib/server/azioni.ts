import { fail } from '@sveltejs/kit';
import { ErroreUtente } from './classi.ts';

/** Esegue un'operazione e trasforma gli errori previsti in un messaggio per la pagina. */
export function prova<T>(operazione: () => T) {
	try {
		return operazione();
	} catch (e) {
		if (e instanceof ErroreUtente) return fail(400, { errore: e.message });
		throw e;
	}
}

export const testo = (dati: FormData, campo: string) => String(dati.get(campo) ?? '');
