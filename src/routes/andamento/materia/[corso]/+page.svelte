<script lang="ts">
	import { mostraNumero, mostraVoto, SOGLIE } from '#lib/calcoli.ts';
	import Grafico from '#lib/componenti/Grafico.svelte';
	import SceltaAndamento from '#lib/componenti/SceltaAndamento.svelte';
	import { mostraData } from '#lib/scuola.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// All'inizio l'ultima prova: di solito è quella che si vuole guardare.
	let sceltaId = $derived(data.prove.at(-1)?.id);
	let dettaglio = $state<HTMLElement>();
	function scegli(id: number) {
		sceltaId = id;
		// Sul telefono il dettaglio sta sotto l'elenco: senza questo sembrerebbe non succedere nulla.
		if (dettaglio && dettaglio.getBoundingClientRect().top > innerHeight / 2)
			dettaglio.scrollIntoView({ behavior: 'smooth' });
	}
	const scelta = $derived(data.prove.find((p) => p.id === sceltaId));
	// Una colonna per ogni voto intero; il mezzo voto sta con il suo intero (7 e 7,5 insieme).
	const colonne = $derived(
		Array.from({ length: 10 }, (_, i) => ({
			voto: i + 1,
			quanti: scelta?.voti.filter((v) => Math.floor(v.valore) === i + 1).length ?? 0
		}))
	);
	const massimo = $derived(Math.max(1, ...colonne.map((c) => c.quanti)));
	const medie = $derived(
		data.prove.map((p) => ({ valore: p.media!, data: p.data, quadrimestre: p.quadrimestre }))
	);
	const insufficienti = $derived(
		scelta?.voti
			.filter((v) => v.valore < SOGLIE.sufficienza)
			.toSorted((a, b) => a.valore - b.valore) ?? []
	);
	const rosso = (m: number | null) => m !== null && m < SOGLIE.sufficienza && 'text-rosso';
</script>

<svelte:head><title>Andamento, {data.corso.materia} · EduGrades</title></svelte:head>

<header class="mb-5">
	<SceltaAndamento corsi={data.corsi} classeId={data.corso.classeId} corsoId={data.corso.id} />
</header>

{#if !scelta}
	<div class="rounded-[18px] bg-piano p-8 shadow-sm">
		<p class="mb-4 text-tenue">In questa materia non c'è ancora nessun voto.</p>
		<a href="/voti/{data.corso.id}" class="inline-block primario">Inserisci i voti</a>
	</div>
{:else}
	<div class="grid items-start gap-5 xl:grid-cols-2">
		<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
			<h2 class="mb-4 font-titolo text-[22px] font-[650] tracking-tight">Media della classe</h2>
			<Grafico voti={medie} media={null} derivata={null} />
			<ul class="mt-5">
				{#each data.prove.toReversed() as p (p.id)}
					<li class="border-t border-riga">
						<button
							onclick={() => scegli(p.id)}
							aria-pressed={p.id === sceltaId}
							class="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-3 rounded-[10px] px-3 py-2.5 text-left hover:bg-passa aria-pressed:bg-blu-tenue"
						>
							<span class="min-w-0 flex-1">
								<span class="font-medium">{p.titolo}</span>
								<span class="block text-[13px] text-tenue">{mostraData(p.data)}, {p.tipo}</span>
							</span>
							<span class="text-right text-[13px] text-tenue">
								{p.insufficienti
									? `${p.insufficienti} insufficient${p.insufficienti === 1 ? 'e' : 'i'} su ${p.voti.length}`
									: 'tutti sufficienti'}
							</span>
							<span class={['w-12 text-right text-lg font-semibold tabular-nums', rosso(p.media)]}>
								{mostraNumero(p.media)}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		</section>

		<section
			class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6"
			bind:this={dettaglio}
			aria-live="polite"
		>
			<h2 class="font-titolo text-[22px] font-[650] tracking-tight">{scelta.titolo}</h2>
			<p class="mb-5 text-tenue">{mostraData(scelta.data)}, {scelta.tipo}</p>
			<dl class="mb-6 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
				<div>
					<dt class="text-[13px] text-tenue">Media</dt>
					<dd class={['text-[22px] leading-tight font-semibold', rosso(scelta.media)]}>
						{mostraNumero(scelta.media)}
					</dd>
				</div>
				<div>
					<dt class="text-[13px] text-tenue">Insufficienti</dt>
					<dd class="text-[22px] leading-tight font-semibold">
						{scelta.insufficienti}<span class="text-base font-normal text-tenue">
							{' su '}{scelta.voti.length}, {Math.round(
								(100 * scelta.insufficienti) / scelta.voti.length
							)}%
						</span>
					</dd>
				</div>
			</dl>

			<h3 class="mb-3 font-medium">Distribuzione dei voti</h3>
			<ol class="grid grid-cols-10 gap-1.5 text-center tabular-nums">
				{#each colonne as c (c.voto)}
					<li aria-label="Voto {c.voto}: {c.quanti} studenti">
						<div class="flex h-36 flex-col justify-end" aria-hidden="true">
							{#if c.quanti}
								<span class="text-[13px] font-semibold">{c.quanti}</span>
								<div
									class={['rounded-t-md', c.voto < SOGLIE.sufficienza ? 'bg-rosso' : 'bg-blu']}
									style:height="{(c.quanti / massimo) * 82}%"
								></div>
							{/if}
						</div>
						<div class="border-t border-bordo/50 pt-1 text-[13px] text-tenue" aria-hidden="true">
							{c.voto}
						</div>
					</li>
				{/each}
			</ol>
			<p class="mt-1 text-[13px] text-tenue">
				I mezzi voti stanno con il loro intero: 7 e 7,5 insieme.
			</p>

			{#if insufficienti.length}
				<h3 class="mt-5 mb-1 font-medium">Insufficienti</h3>
				<ul>
					{#each insufficienti as v (v.id)}
						<li class="flex justify-between gap-3 border-t border-riga py-1.5 first:border-0">
							<a href="/andamento/studente/{v.id}" class="hover:text-blu hover:underline">
								{v.nome}
							</a>
							<span class="font-semibold text-rosso tabular-nums">{mostraVoto(v.valore)}</span>
						</li>
					{/each}
				</ul>
			{/if}
			{#if scelta.daRecuperare.length}
				<h3 class="mt-5 font-medium text-ambra">Da recuperare</h3>
				<p>{scelta.daRecuperare.join(', ')}</p>
			{/if}
		</section>
	</div>
{/if}
