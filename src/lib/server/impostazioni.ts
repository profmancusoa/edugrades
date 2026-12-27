import { SOGLIE } from '#lib/calcoli.ts';
import { ErroreUtente } from './classi.ts';
import type { Db } from './db/apri.ts';
import { impostazioni } from './db/schema.ts';

/** Le soglie scelte dal docente, oppure quelle di partenza. */
export function leggiSoglie(db: Db) {
	const salvate = Object.fromEntries(
		db
			.select()
			.from(impostazioni)
			.all()
			.map((r) => [r.chiave, r.valore])
	);
	return {
		sufficienza: SOGLIE.sufficienza,
		varianza: salvate.varianza ?? SOGLIE.varianza,
		derivata: salvate.derivata ?? SOGLIE.derivata
	};
}

export function salvaSoglie(db: Db, dati: { varianza: string; derivata: string }) {
	const leggi = (nome: string, testo: string) => {
		const v = Number(testo.trim().replace(',', '.') || NaN);
		if (!(v > 0 && v <= 10))
			throw new ErroreUtente(`La soglia della ${nome} deve essere un numero tra 0 e 10.`);
		return v;
	};
	const nuove = {
		varianza: leggi('varianza', dati.varianza),
		derivata: leggi('derivata', dati.derivata)
	};
	db.transaction((tx) => {
		for (const [chiave, valore] of Object.entries(nuove))
			tx.insert(impostazioni)
				.values({ chiave, valore })
				.onConflictDoUpdate({ target: impostazioni.chiave, set: { valore } })
				.run();
	});
}
