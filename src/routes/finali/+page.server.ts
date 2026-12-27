import { redirect } from '@sveltejs/kit';
import { db } from '#lib/server/db/index.ts';
import { elencoCorsi } from '#lib/server/voti.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	const elenco = elencoCorsi(db);
	const corso = elenco.find((c) => String(c.id) === cookies.get('corso')) ?? elenco[0];
	redirect(307, corso ? `/finali/${corso.id}` : '/voti');
};
