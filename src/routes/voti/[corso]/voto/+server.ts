import { ErroreUtente } from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';
import { salvaVoto } from '#lib/server/voti.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request }) => {
	const d = await request.json();
	try {
		const voto = salvaVoto(db, Number(params.corso), {
			provaId: Number(d.provaId),
			iscrizioneId: Number(d.iscrizioneId),
			valore: d.valore === null ? null : Number(d.valore),
			data: typeof d.data === 'string' ? d.data : undefined,
			schemi: typeof d.schemi === 'boolean' ? d.schemi : undefined
		});
		return Response.json({ voto });
	} catch (e) {
		if (e instanceof ErroreUtente) return Response.json({ errore: e.message }, { status: 400 });
		throw e;
	}
};
