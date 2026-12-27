import { describe, expect, it } from 'vitest';
import { etichetta, indicatori, leggiVoto, media, mostraDerivata, mostraVoto } from './calcoli.ts';

describe('indicatori', () => {
	it.each([
		[[6, 6, 6], 6, 0, 0],
		[[3, 6, 9], 6, 6, 3],
		[[9, 6, 3], 6, 6, -3],
		[[5, 8, 5], 6, 2, 0],
		[[5, 6, 7, 7.5], 6.375, 0.921875, 0.85],
		[[8, 7, 5.5], 6.833333333, 1.055555556, -1.25]
	])('%j', (voti, m, varianza, derivata) => {
		expect(indicatori(voti)).toEqual({ media: m, varianza, derivata });
	});
	it('con meno di tre voti dà solo la media', () => {
		expect(indicatori([5, 8])).toEqual({ media: 6.5, varianza: null, derivata: null });
		expect(media([])).toBeNull();
	});
});

it.each([
	[[6, 6, 6], undefined],
	[[7.5, 8, 8.5], undefined], // derivata 0,5: proprio sulla soglia, quindi stabile
	[[4, 5, 5.5], 'Insufficiente'],
	[[5], 'Insufficiente'],
	[[9, 7, 5.5], 'In calo'],
	[[4, 6, 8], 'In crescita'],
	[[9, 4, 8.5, 5, 8], 'Incostante'],
	[[], undefined]
])('etichetta di %j', (voti, attesa) => {
	expect(etichetta(indicatori(voti))?.testo).toBe(attesa);
});

it('legge i voti scritti a mano', () => {
	expect(['7,5', '7.5', ' 7 ', '10', '7,50'].map(leggiVoto)).toEqual([7.5, 7.5, 7, 10, 7.5]);
	expect(leggiVoto('  ')).toBeNull();
	for (const t of ['75', '7,25', '0', '11', 'x', '-7', '7,', '1e1'])
		expect(leggiVoto(t)).toBeUndefined();
	expect([mostraVoto(7.5), mostraVoto(7), mostraVoto(null)]).toEqual(['7,5', '7', '']);
	expect([mostraDerivata(0.85), mostraDerivata(-1.25)]).toEqual(['+0,85', '−1,25']);
});
