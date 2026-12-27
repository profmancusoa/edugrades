<script lang="ts">
	import { SOGLIE, type Etichetta } from '#lib/calcoli.ts';

	let { voti, tono = 'neutro' }: { voti: number[]; tono?: Etichetta['tono'] } = $props();

	const y = (v: number) => 36 - (v - 2) * 4;
	const x = (i: number) => (voti.length < 2 ? 50 : 4 + (i * 92) / (voti.length - 1));
</script>

{#if voti.length}
	<svg
		viewBox="0 0 100 40"
		aria-hidden="true"
		class={[
			'h-10 w-[100px] flex-none overflow-visible',
			{ rosso: 'text-rosso', ambra: 'text-ambra', neutro: 'text-testo' }[tono]
		]}
	>
		<path d="M0 {y(SOGLIE.sufficienza)}H100" class="stroke-tenue/60" stroke-dasharray="2 4" />
		<polyline
			points={voti.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linejoin="round"
			stroke-linecap="round"
		/>
		<circle cx={x(voti.length - 1)} cy={y(voti.at(-1)!)} r="3.5" fill="currentColor" />
	</svg>
{/if}
