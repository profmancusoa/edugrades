<script lang="ts">
	import { mostraVoto, SOGLIE } from '#lib/calcoli.ts';
	import { giornoMese } from '#lib/scuola.ts';

	type Punto = { valore: number; data: string; quadrimestre: number };
	let { voti, media, derivata }: { voti: Punto[]; media: number | null; derivata: number | null } =
		$props();

	const ALTO = 200;
	let larghezza = $state(480);
	const y = (v: number) => 14 + ((10 - v) * (ALTO - 42)) / 8;
	const x = $derived((i: number) =>
		voti.length < 2 ? larghezza / 2 : 44 + (i * (larghezza - 66)) / (voti.length - 1)
	);
	const centro = $derived((voti.length - 1) / 2);
	const tendenza = $derived((i: number) => (media ?? 0) + (derivata ?? 0) * (i - centro));
	const minimo = $derived(Math.min(2, ...voti.map((v) => v.valore)));
	// La riga tra i quadrimestri ha senso solo se un recupero non li ha mescolati.
	const cambio = $derived(voti.findIndex((v) => v.quadrimestre === 2));
	const separa = $derived(cambio > 0 && voti.slice(cambio).every((v) => v.quadrimestre === 2));
	// Con tante prove le date si sovrapporrebbero: se ne scrive una ogni tanto.
	const passo = $derived(Math.ceil(voti.length / Math.max(1, Math.floor((larghezza - 66) / 44))));
</script>

<!-- Larghezza minima zero: il disegno segue la scheda, non la allarga. -->
<div bind:clientWidth={larghezza} class="w-0 min-w-full overflow-hidden">
	<svg
		width={larghezza}
		height={ALTO + (2 - minimo) * 20}
		role="img"
		aria-label="Voti nel tempo: {voti.map((v) => mostraVoto(v.valore)).join(', ')}"
		class="block text-[12px] tabular-nums"
	>
		{#each [4, 6, 8, 10] as v (v)}
			<line
				x1="24"
				x2={larghezza}
				y1={y(v)}
				y2={y(v)}
				class={v === SOGLIE.sufficienza ? 'stroke-tenue' : 'stroke-riga'}
				stroke-dasharray={v === SOGLIE.sufficienza ? '2 4' : undefined}
			/>
			<text x="0" y={y(v) + 4} class="fill-tenue">{v}</text>
		{/each}
		{#if separa}
			{const xs = $derived((x(cambio - 1) + x(cambio)) / 2)}
			<line x1={xs} x2={xs} y1="4" y2={ALTO - 24} class="stroke-riga" stroke-width="2" />
		{/if}
		{#if derivata !== null}
			<line
				x1={x(0)}
				x2={x(voti.length - 1)}
				y1={y(tendenza(0))}
				y2={y(tendenza(voti.length - 1))}
				class="stroke-blu"
				stroke-width="1.5"
				stroke-dasharray="6 5"
			/>
		{/if}
		<polyline
			points={voti.map((v, i) => `${x(i)},${y(v.valore)}`).join(' ')}
			fill="none"
			class="stroke-testo"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		{#each voti as v, i (i)}
			<circle
				cx={x(i)}
				cy={y(v.valore)}
				r="4"
				class={v.valore < SOGLIE.sufficienza ? 'fill-rosso' : 'fill-testo'}
			/>
			<text
				x={x(i)}
				y={y(v.valore) + (v.valore > 9 ? 19 : -10)}
				text-anchor="middle"
				class={['font-semibold', v.valore < SOGLIE.sufficienza ? 'fill-rosso' : 'fill-testo']}
			>
				{mostraVoto(v.valore)}
			</text>
			{#if i % passo === 0}
				<text x={x(i)} y={ALTO - 4 + (2 - minimo) * 20} text-anchor="middle" class="fill-tenue">
					{giornoMese(v.data)}
				</text>
			{/if}
		{/each}
	</svg>
</div>
