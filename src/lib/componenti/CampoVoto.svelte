<script lang="ts">
	import { leggiVoto, mostraVoto, SOGLIE } from '#lib/calcoli.ts';

	let {
		valore,
		descrizione,
		segnaposto = '',
		errore = false,
		grande = false,
		interi = false,
		prova,
		salva,
		sbagliato
	}: {
		valore: number | null;
		descrizione: string;
		segnaposto?: string;
		errore?: boolean;
		grande?: boolean;
		/** Accetta solo voti interi. */
		interi?: boolean;
		prova: number;
		salva: (valore: number | null) => void;
		sbagliato: () => void;
	} = $props();

	// Passaggio necessario: il testo si riscrive solo se cambia davvero questo voto. Senza,
	// il salvataggio di un'altra casella cancellerebbe quello che si sta scrivendo qui.
	const salvato = $derived(valore);
	let testo = $derived(mostraVoto(salvato));
	let illeggibile = $state(false);

	function conferma() {
		const letto = leggiVoto(testo);
		illeggibile = letto === undefined || (interi && letto !== null && letto % 1 !== 0);
		if (letto === undefined || illeggibile) return sbagliato();
		testo = mostraVoto(letto);
		if (letto !== valore || errore) salva(letto);
	}
	function tasti(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (e.key === 'Escape') {
			testo = mostraVoto(valore);
			illeggibile = false;
			return;
		}
		const passo = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0;
		if (!passo) return;
		e.preventDefault();
		const campo = e.currentTarget;
		const colonna = [
			...campo
				.closest('[data-griglia]')!
				.querySelectorAll<HTMLInputElement>(`[data-prova="${prova}"]`)
		];
		const prossimo = colonna[colonna.indexOf(campo) + passo];
		if (prossimo) prossimo.focus();
		else if (e.key === 'Enter') campo.blur();
	}
</script>

<input
	bind:value={testo}
	onblur={conferma}
	onkeydown={tasti}
	onfocus={(e) => e.currentTarget.select()}
	data-prova={prova}
	inputmode="decimal"
	autocomplete="off"
	aria-label={descrizione}
	aria-invalid={errore || illeggibile}
	placeholder={segnaposto}
	class={[
		'mx-auto block border-[1.5px] border-transparent text-center outline-0 placeholder:text-xs placeholder:text-ambra placeholder:opacity-100 focus:border-blu focus:bg-blu-tenue aria-invalid:border-rosso aria-invalid:text-rosso',
		grande
			? 'h-[46px] w-20 rounded-[10px] bg-fondo text-xl'
			: 'h-9 w-[66px] rounded-[9px] text-base hover:bg-passa',
		valore !== null && valore < SOGLIE.sufficienza && 'text-rosso'
	]}
/>
