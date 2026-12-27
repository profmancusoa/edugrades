import { error } from '@sveltejs/kit';
import { andamentoMateria } from '#lib/server/andamento.ts';
import { db } from '#lib/server/db/index.ts';
import { elencoCorsi } from '#lib/server/voti.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const dati = andamentoMateria(db, Number(params.corso));
	if (!dati) error(404, 'Materia non trovata');
	return { ...dati, corsi: elencoCorsi(db) };
};
