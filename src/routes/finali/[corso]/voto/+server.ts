import { ErroreUtente } from '#lib/server/classi.ts';
import { db } from '#lib/server/db/index.ts';
import { salvaFinale } from '#lib/server/finali.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request }) => {
	const d = await request.json();
	try {
		salvaFinale(db, Number(params.corso), {
			iscrizioneId: Number(d.iscrizioneId),
			periodo: String(d.periodo),
			valore: d.valore === null ? null : Number(d.valore)
		});
		return Response.json({ ok: true });
	} catch (e) {
		if (e instanceof ErroreUtente) return Response.json({ errore: e.message }, { status: 400 });
		throw e;
	}
};
