<script lang="ts">
	import { goto } from '$app/navigation';
	import { mostraAnno } from '#lib/scuola.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Andamento · EduGrades</title></svelte:head>

{#if data.classi.length}
	<select
		aria-label="Classe"
		value={data.classeId}
		onchange={(e) => goto(`/andamento?classe=${e.currentTarget.value}`)}
		class="mb-1 -ml-1 bg-transparent py-1 text-tenue"
	>
		{#each data.classi as c (c.id)}
			<option value={c.id} class="bg-piano">{c.nome} {mostraAnno(c.anno)}</option>
		{/each}
	</select>
{/if}
<h1 class="mb-5 font-titolo text-[26px] font-[650] tracking-tight">Andamento degli studenti</h1>

{#if data.studenti.length}
	<ul class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
		{#each data.studenti as s (s.id)}
			<li>
				<a
					href="/andamento/studente/{s.id}"
					class="block rounded-xl bg-piano px-5 py-3.5 font-medium shadow-sm hover:bg-passa"
				>
					{s.cognome}
					{s.nome}
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<div class="rounded-[18px] bg-piano p-8 shadow-sm">
		<p class="mb-4 text-tenue">Non ci sono ancora studenti da mostrare.</p>
		<a href="/classi" class="inline-block primario">Vai alle classi</a>
	</div>
{/if}
