export const SOGLIE = { sufficienza: 6, varianza: 1, derivata: 0.5 };

export type Etichetta = { testo: string; tono: 'rosso' | 'ambra' | 'neutro' };

// Toglie gli errori della virgola mobile, che falserebbero i confronti con le soglie.
const arrotonda = (x: number) => Math.round(x * 1e9) / 1e9;

export const media = (voti: number[]) =>
	voti.length ? arrotonda(voti.reduce((a, b) => a + b, 0) / voti.length) : null;

/**
 * Media, varianza e derivata dei voti, che devono essere in ordine di data.
 * La derivata è la pendenza della retta di tendenza, in punti per prova.
 * Con meno di tre voti varianza e derivata non dicono nulla: restano vuote.
 */
export function indicatori(voti: number[]) {
	const m = media(voti);
	if (m === null || voti.length < 3) return { media: m, varianza: null, derivata: null };
	const centro = (voti.length - 1) / 2;
	let sopra = 0;
	let sotto = 0;
	voti.forEach((v, i) => {
		sopra += (i - centro) * (v - m);
		sotto += (i - centro) ** 2;
	});
	return {
		media: m,
		varianza: media(voti.map((v) => (v - m) ** 2)),
		derivata: arrotonda(sopra / sotto)
	};
}

/** Vale la prima che si applica. Chi va bene non ha etichetta. */
export function etichetta(i: ReturnType<typeof indicatori>, soglie = SOGLIE): Etichetta | null {
	if (i.media !== null && i.media < soglie.sufficienza)
		return { testo: 'Insufficiente', tono: 'rosso' };
	if (i.varianza === null || i.derivata === null) return null;
	if (i.derivata < -soglie.derivata) return { testo: 'In calo', tono: 'ambra' };
	if (i.derivata > soglie.derivata) return { testo: 'In crescita', tono: 'neutro' };
	if (i.varianza > soglie.varianza) return { testo: 'Incostante', tono: 'ambra' };
	return null;
}

export const votoValido = (v: number) => v >= 1 && v <= 10 && Number.isInteger(v * 2);

/** Legge un voto scritto a mano: null = casella vuota, undefined = non valido. */
export function leggiVoto(testo: string) {
	const t = testo.trim().replace(',', '.');
	if (!t) return null;
	const v = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
	return votoValido(v) ? v : undefined;
}

const mostra = (x: number, decimali: number) =>
	x.toFixed(decimali).replace('.', ',').replace('-', '−');
export const mostraVoto = (v: number | null | undefined) =>
	v == null ? '' : mostra(v, Number.isInteger(v) ? 0 : 1);
export const mostraNumero = (x: number | null) => (x === null ? '–' : mostra(x, 2));
export const mostraDerivata = (x: number) => (x > 0 ? '+' : '') + mostra(x, 2);

/**
 * Le due medie annuali, da leggere insieme prima di decidere:
 * - tutti: ogni voto dell'anno pesa uguale;
 * - conQ1: il voto deciso a fine Q1 vale come un voto in più accanto a quelli del Q2.
 */
export function medieAnno(voti: { valore: number; quadrimestre: number }[], votoQ1: number | null) {
	const q2 = voti.filter((v) => v.quadrimestre === 2).map((v) => v.valore);
	return {
		tutti: media(voti.map((v) => v.valore)),
		conQ1: votoQ1 === null ? null : media([votoQ1, ...q2])
	};
}
