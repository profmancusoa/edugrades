<script lang="ts">
	import { goto } from '$app/navigation';
	import { mostraAnno } from '#lib/scuola.ts';

	type Corso = { id: number; materia: string; classeId: number; classe: string; anno: number };
	let {
		corsi,
		corso,
		base,
		coda = ''
	}: { corsi: Corso[]; corso: Corso; base: '/voti' | '/finali'; coda?: string } = $props();

	const classi = $derived([...new Map(corsi.map((c) => [c.classeId, c])).values()]);
	const materie = $derived(corsi.filter((c) => c.classeId === corso.classeId));

	// Le altre pagine ripartono dall'ultima materia aperta.
	$effect(() => {
		document.cookie = `corso=${corso.id}; path=/; max-age=31536000; samesite=lax`;
	});

	function cambiaClasse(classeId: number) {
		const possibili = corsi.filter((c) => c.classeId === classeId);
		const nuovo = possibili.find((c) => c.materia === corso.materia) ?? possibili[0];
		goto(`${base}/${nuovo.id}${coda}`);
	}
</script>

<div>
	<select
		aria-label="Classe"
		value={corso.classeId}
		onchange={(e) => cambiaClasse(Number(e.currentTarget.value))}
		class="mb-1 -ml-1 bg-transparent py-1 text-tenue"
	>
		{#each classi as c (c.classeId)}
			<option value={c.classeId} class="bg-piano">{c.classe} {mostraAnno(c.anno)}</option>
		{/each}
	</select>
	<div
		class="flex flex-wrap items-baseline gap-x-5 font-titolo text-[22px] font-[650] tracking-tight md:text-[26px]"
	>
		{#each materie as m (m.id)}
			{#if m.id === corso.id}
				<h1 class="border-b-[3px] border-blu pb-0.5">{m.materia}</h1>
			{:else}
				<a
					href="{base}/{m.id}{coda}"
					class="border-b-[3px] border-transparent pb-0.5 text-tenue hover:text-testo"
				>
					{m.materia}
				</a>
			{/if}
		{/each}
	</div>
</div>
