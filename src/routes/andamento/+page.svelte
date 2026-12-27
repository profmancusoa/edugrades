<script lang="ts">
	import { etichetta, indicatori, mostraDerivata, mostraNumero, SOGLIE } from '#lib/calcoli.ts';
	import Linea from '#lib/componenti/Linea.svelte';
	import SceltaAndamento from '#lib/componenti/SceltaAndamento.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const TONI = { rosso: 'text-rosso', ambra: 'text-ambra', neutro: '' };

	let soloDaSeguire = $state(false);
	let ordine = $state(0); // 0 = nome, altrimenti la materia

	const materie = $derived(data.corsi.filter((c) => c.classeId === data.classeId));
	const righe = $derived(
		data.studenti.map((s) => {
			const conti = s.materie.map((m) => {
				const i = indicatori(m.voti);
				return { ...m, i, segnale: etichetta(i, data.soglie) };
			});
			return {
				...s,
				materie: conti,
				daSeguire: conti.some((m) => m.segnale && m.segnale.tono !== 'neutro'),
				recuperi: conti.flatMap((m) => m.daRecuperare.map((p) => ({ materia: m.nome, titolo: p })))
			};
		})
	);
	const quantiDaSeguire = $derived(righe.filter((r) => r.daSeguire).length);
	const visibili = $derived.by(() => {
		const scelte = righe.filter((r) => !soloDaSeguire || r.daSeguire);
		if (!materie.some((m) => m.id === ordine)) return scelte;
		// Prima chi ha la media più bassa; a parità, chi è meno costante. Senza voti in fondo.
		const conti = (r: (typeof righe)[number]) => r.materie.find((m) => m.corsoId === ordine)!.i;
		return scelte.toSorted(
			(a, b) =>
				(conti(a).media ?? 99) - (conti(b).media ?? 99) ||
				(conti(b).varianza ?? 0) - (conti(a).varianza ?? 0)
		);
	});
	type Materia = (typeof righe)[number]['materie'][number];
</script>

<svelte:head><title>Andamento · EduGrades</title></svelte:head>

{#snippet materia(m: Materia)}
	{#if m.i.media === null}
		<span class="text-tenue">–</span>
	{:else}
		<div class="flex items-center gap-3 tabular-nums">
			<span class={['w-12 text-lg font-semibold', m.i.media < SOGLIE.sufficienza && 'text-rosso']}>
				{mostraNumero(m.i.media)}
			</span>
			<Linea voti={m.voti} tono={m.segnale?.tono} />
			<div class="text-[13px] leading-snug whitespace-nowrap">
				{#if m.segnale}
					<div class={['font-medium', TONI[m.segnale.tono]]}>{m.segnale.testo}</div>
				{/if}
				{#if m.i.varianza !== null && m.i.derivata !== null}
					<div class="text-tenue">
						<span title="Varianza">var. {mostraNumero(m.i.varianza)}</span>
						<span title="Derivata" class="ml-1.5">der. {mostraDerivata(m.i.derivata)}</span>
					</div>
				{/if}
			</div>
		</div>
	{/if}
{/snippet}

{#snippet nome(r: (typeof righe)[number])}
	<a href="/andamento/studente/{r.id}" class="font-medium hover:text-blu hover:underline">
		{r.cognome}
		{r.nome}
	</a>{#if r.bes}<span class="ml-1.5 text-[11px] font-medium tracking-wide text-tenue">
			BES
		</span>{/if}
{/snippet}

{#if !data.corsi.length}
	<h1 class="mb-2 font-titolo text-3xl font-[650] tracking-tight">Andamento</h1>
	<p class="mb-5 text-tenue">Qui vedrai come vanno le tue classi. Per iniziare creane una.</p>
	<a href="/classi" class="inline-block primario">Vai alle classi</a>
{:else}
	<header class="mb-5 flex flex-wrap items-end justify-between gap-x-7 gap-y-4">
		<SceltaAndamento corsi={data.corsi} classeId={data.classeId} />
		{#if righe.length}
			<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
				<label class="text-tenue">
					Ordina per
					<select bind:value={ordine} class="ml-1 bg-transparent py-2 font-medium text-testo">
						<option value={0} class="bg-piano">nome</option>
						{#each materie as m (m.id)}
							<option value={m.id} class="bg-piano">media più bassa in {m.materia}</option>
						{/each}
					</select>
				</label>
				<div role="group" aria-label="Filtra" class="flex gap-1">
					{#each [[false, 'Tutti', righe.length], [true, 'Da seguire', quantiDaSeguire]] as const as [v, t, n] (t)}
						<button
							onclick={() => (soloDaSeguire = v)}
							aria-pressed={soloDaSeguire === v}
							class="rounded-[10px] px-3 py-2.5 whitespace-nowrap text-tenue hover:bg-passa aria-pressed:bg-piano aria-pressed:font-medium aria-pressed:text-testo aria-pressed:shadow-sm"
						>
							{t} <b class="ml-0.5 font-semibold tabular-nums">{n}</b>
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</header>

	{#if !visibili.length}
		<div class="rounded-[18px] bg-piano p-8 text-tenue shadow-sm">
			{righe.length
				? 'Nessuno studente da seguire.'
				: 'In questa classe non ci sono ancora studenti.'}
		</div>
	{:else}
		<div class="hidden overflow-x-auto rounded-[18px] bg-piano shadow-sm md:block">
			<table class="w-full border-separate border-spacing-0 text-left">
				<thead class="text-sm whitespace-nowrap">
					<tr>
						<th class="sticky left-0 z-[1] bg-piano px-6 py-4 font-medium">Studente</th>
						{#each materie as m (m.id)}
							<th class="border-l border-riga px-4 font-medium">{m.materia}</th>
						{/each}
						<th class="border-l border-riga px-4 font-medium">Da recuperare</th>
					</tr>
				</thead>
				<tbody>
					{#each visibili as r (r.id)}
						<tr class="group">
							<th
								scope="row"
								class="sticky left-0 z-[1] h-[62px] border-t border-riga bg-piano px-6 font-normal whitespace-nowrap group-hover:bg-piano2"
							>
								{@render nome(r)}
							</th>
							{#each r.materie as m (m.corsoId)}
								<td class="border-t border-l border-riga px-4 group-hover:bg-piano2">
									{@render materia(m)}
								</td>
							{/each}
							<td class="border-t border-l border-riga px-4 text-[13px] group-hover:bg-piano2">
								{#each r.recuperi as p, i (i)}
									<div class="text-ambra">
										{p.titolo} <span class="text-tenue">{p.materia}</span>
									</div>
								{/each}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<ul class="grid gap-3 md:hidden">
			{#each visibili as r (r.id)}
				<li class="rounded-2xl bg-piano px-4 py-3.5 shadow-sm">
					{@render nome(r)}
					{#each r.materie as m (m.corsoId)}
						<div class="mt-2">
							<div class="text-[13px] text-tenue">{m.nome}</div>
							{@render materia(m)}
						</div>
					{/each}
					{#if r.recuperi.length}
						<p class="mt-2 text-[13px] text-ambra">
							Da recuperare: {r.recuperi.map((p) => `${p.titolo} (${p.materia})`).join(', ')}
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
{/if}
