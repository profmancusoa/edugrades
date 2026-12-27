import { dettaglioClasse, elencoClassi } from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';
import { elencoCorsi } from '#lib/server/voti.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url, cookies }) => {
	const classi = elencoClassi(db);
	// Senza una scelta si riparte dalla classe su cui si stava lavorando nei voti.
	const recente = elencoCorsi(db).find((c) => String(c.id) === cookies.get('corso'))?.classeId;
	const chiesta = Number(url.searchParams.get('classe')) || recente;
	const classe = classi.find((c) => c.id === chiesta) ?? classi[0];
	return {
		classi,
		classeId: classe?.id,
		studenti: classe
			? dettaglioClasse(db, classe.id)!.attivi.map(({ id, cognome, nome }) => ({
					id,
					cognome,
					nome
				}))
			: []
	};
};
