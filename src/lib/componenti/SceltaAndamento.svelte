<script lang="ts">
	import { goto } from '$app/navigation';
	import { mostraAnno } from '#lib/scuola.ts';

	type Corso = { id: number; materia: string; classeId: number; classe: string; anno: number };
	let { corsi, classeId, corsoId }: { corsi: Corso[]; classeId: number; corsoId?: number } =
		$props();

	const classi = $derived([...new Map(corsi.map((c) => [c.classeId, c])).values()]);
	const schede = $derived([
		{ nome: 'Classe', href: `/andamento?classe=${classeId}`, attiva: !corsoId },
		...corsi
			.filter((c) => c.classeId === classeId)
			.map((c) => ({
				nome: c.materia,
				href: `/andamento/materia/${c.id}`,
				attiva: c.id === corsoId
			}))
	]);
</script>

<div>
	<select
		aria-label="Classe"
		value={classeId}
		onchange={(e) => goto(`/andamento?classe=${e.currentTarget.value}`)}
		class="mb-1 -ml-1 bg-transparent py-1 text-tenue"
	>
		{#each classi as c (c.classeId)}
			<option value={c.classeId} class="bg-piano">{c.classe} {mostraAnno(c.anno)}</option>
		{/each}
	</select>
	<div
		class="flex flex-wrap items-baseline gap-x-5 font-titolo text-[22px] font-[650] tracking-tight md:text-[26px]"
	>
		{#each schede as s (s.href)}
			{#if s.attiva}
				<h1 class="border-b-[3px] border-blu pb-0.5">{s.nome}</h1>
			{:else}
				<a
					href={s.href}
					class="border-b-[3px] border-transparent pb-0.5 text-tenue hover:text-testo"
				>
					{s.nome}
				</a>
			{/if}
		{/each}
	</div>
</div>
