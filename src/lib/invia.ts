import type { SubmitFunction } from '$app/forms';

type Dati = Record<string, unknown> | undefined;

/** Invia un modulo senza ricaricare la pagina: `errore` riceve il messaggio, `fatto` la risposta. */
export function invia(opzioni: {
	errore: (testo: string) => void;
	fatto?: (dati: Dati) => void;
	/** Domanda da confermare prima dell'invio. */
	conferma?: string;
}): SubmitFunction {
	return ({ submitter, cancel }) => {
		if (opzioni.conferma && !confirm(opzioni.conferma)) return cancel();
		opzioni.errore('');
		submitter?.toggleAttribute('disabled', true);
		return async ({ result, update }) => {
			submitter?.toggleAttribute('disabled', false);
			if (result.type === 'failure') {
				opzioni.errore(String(result.data?.errore ?? 'Qualcosa non ha funzionato.'));
				return;
			}
			if (result.type === 'error') {
				opzioni.errore('Non riesco a salvare. Controlla la connessione e riprova.');
				return;
			}
			await update({ reset: false });
			opzioni.fatto?.(result.type === 'success' ? result.data : undefined);
		};
	};
}
