import { andamentoClasse } from '#lib/server/andamento.ts';
import { db } from '#lib/server/db/index.ts';
import { elencoCorsi } from '#lib/server/voti.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url, cookies }) => {
	const corsi = elencoCorsi(db);
	const chiesta = Number(url.searchParams.get('classe'));
	// Senza una scelta si riparte dalla classe su cui si stava lavorando nei voti.
	const corso =
		corsi.find((c) => c.classeId === chiesta) ??
		corsi.find((c) => String(c.id) === cookies.get('corso')) ??
		corsi[0];
	return {
		corsi,
		classeId: corso?.classeId ?? 0,
		studenti: (corso && andamentoClasse(db, corso.classeId)) ?? []
	};
};
