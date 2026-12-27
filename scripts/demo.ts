// Riempie un database vuoto con classi e studenti inventati: npm run demo
import { aggiungiStudente, creaClasse, dettaglioClasse, impostaBes } from '#lib/server/classi.ts';
import { apri } from '#lib/server/db/apri.ts';
import { classi } from '#lib/server/db/schema.ts';
import { creaProva, elencoCorsi, griglia, salvaVoto } from '#lib/server/voti.ts';
import { annoScolastico, inizioAnno, oggi } from '#lib/scuola.ts';

const db = apri(process.env.DATABASE_URL!);
if (db.select().from(classi).get()) {
	console.error('Il database contiene già delle classi: non aggiungo nulla.');
	process.exit(1);
}
const anno = annoScolastico(oggi());
const elenco = {
	'3INFO': [
		'Bianchi Sara',
		'Bruno Davide',
		'Conti Elena',
		'Gallo Andrea*',
		'Rossi Marco*',
		'Verdi Luca'
	],
	'4INFO': ['Costa Matteo', 'Ferri Alice', 'Greco Irene*', 'Marino Paolo'],
	'5INFO': ['Neri Giulia', 'Serra Chiara', 'Villa Pietro']
};
for (const [nome, studenti] of Object.entries(elenco)) {
	const materie = ['Sistemi e Reti', 'TPSI', ...(nome[0] === '5' ? ['GPO'] : [])];
	const id = creaClasse(db, { nome, anno, materie });
	for (const s of studenti) {
		const [cognome, n] = s.replace('*', '').split(' ');
		aggiungiStudente(db, id, { cognome, nome: n, dal: inizioAnno(anno) });
		if (s.endsWith('*'))
			impostaBes(
				db,
				id,
				dettaglioClasse(db, id)!.attivi.find((x) => x.cognome === cognome)!.id,
				true
			);
	}
}

// Qualche voto in TPSI di terza, con un assente e andamenti diversi tra loro.
const tpsi = elencoCorsi(db).find((c) => c.classe === '3INFO' && c.materia === 'TPSI')!.id;
const prove = [
	{ titolo: 'Verifica 1', data: `${anno}-10-12`, quadrimestre: 1, tipo: 'scritto' },
	{ titolo: 'Interrogazione 1', data: `${anno}-11-09`, quadrimestre: 1, tipo: 'orale' },
	{ titolo: 'Laboratorio 1', data: `${anno}-12-14`, quadrimestre: 1, tipo: 'pratico' }
].map((p) => creaProva(db, tpsi, p));
const voti = [
	[7.5, 8, 8.5],
	[9, 4, 8.5],
	[8, 7, 5.5],
	[4, 5.5, null],
	[5, 6, 7.5],
	[6, 6.5, 6]
];
griglia(db, tpsi)!.studenti.forEach((s, i) =>
	prove.forEach((provaId, j) => {
		const valore = voti[i][j];
		if (valore !== null) salvaVoto(db, tpsi, { provaId, iscrizioneId: s.id, valore });
	})
);
console.log('Create 3INFO, 4INFO e 5INFO con studenti inventati.');
