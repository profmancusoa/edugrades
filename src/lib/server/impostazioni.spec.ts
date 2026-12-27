import { expect, it } from 'vitest';
import { etichetta, indicatori } from '#lib/calcoli.ts';
import { apri } from './db/apri.ts';
import { leggiSoglie, salvaSoglie } from './impostazioni.ts';

it('le soglie si cambiano e modificano le etichette', () => {
	const db = apri(':memory:');
	const voti = indicatori([8, 7, 8.5, 7]);
	expect(leggiSoglie(db)).toEqual({ sufficienza: 6, varianza: 1, derivata: 0.5 });
	expect(etichetta(voti, leggiSoglie(db))).toBeNull();
	salvaSoglie(db, { varianza: '0,3', derivata: '0.4' });
	expect(leggiSoglie(db)).toEqual({ sufficienza: 6, varianza: 0.3, derivata: 0.4 });
	expect(etichetta(voti, leggiSoglie(db))?.testo).toBe('Incostante');
	for (const x of ['', '0', '-1', '11', 'abc'])
		expect(() => salvaSoglie(db, { varianza: x, derivata: '1' })).toThrow('varianza');
	expect(leggiSoglie(db).varianza).toBe(0.3);
});
