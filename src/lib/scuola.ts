export const MATERIE = ['Sistemi e Reti', 'TPSI', 'GPO'] as const;

/** Data di oggi in Italia, in formato ISO. */
export const oggi = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

/** Anno scolastico di una data: da settembre inizia quello nuovo. */
export const annoScolastico = (data: string) =>
	Number(data.slice(0, 4)) - (Number(data.slice(5, 7)) >= 9 ? 0 : 1);

/** 2026 → "2026/27" */
export const mostraAnno = (anno: number) => `${anno}/${String((anno + 1) % 100).padStart(2, '0')}`;

export const inizioAnno = (anno: number) => `${anno}-09-01`;

/** "2026-10-12" → "12/10/2026" */
export const mostraData = (data: string) => data.split('-').reverse().join('/');

export const TIPI = ['scritto', 'orale', 'pratico'] as const;
export type Tipo = (typeof TIPI)[number];

/** Il secondo quadrimestre va da febbraio ad agosto. */
export const quadrimestreDi = (data: string) => {
	const mese = Number(data.slice(5, 7));
	return mese >= 2 && mese <= 8 ? 2 : 1;
};

/** "2026-10-12" → "12/10" */
export const giornoMese = (data: string) => `${data.slice(8)}/${data.slice(5, 7)}`;
