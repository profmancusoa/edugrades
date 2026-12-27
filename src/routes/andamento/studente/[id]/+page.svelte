<script lang="ts">
	import { enhance } from '$app/forms';
	import {
		etichetta,
		indicatori,
		media,
		medieAnno,
		mostraDerivata,
		mostraNumero,
		mostraVoto,
		SOGLIE
	} from '#lib/calcoli.ts';
	import Errore from '#lib/componenti/Errore.svelte';
	import Finestra from '#lib/componenti/Finestra.svelte';
	import Grafico from '#lib/componenti/Grafico.svelte';
	import { invia } from '#lib/invia.ts';
	import { mostraAnno, mostraData, oggi, TIPI } from '#lib/scuola.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Nota = PageProps['data']['note'][number];
	const s = $derived(data.studente);

	const materie = $derived(
		data.materie.map((m) => {
			const conti = indicatori(m.voti.map((v) => v.valore));
			const mediaDi = (filtro: (v: (typeof m.voti)[number]) => boolean) =>
				media(m.voti.filter(filtro).map((v) => v.valore));
			return {
				...m,
				conti,
				anno: medieAnno(m.voti, m.votoQ1),
				segnale: etichetta(conti, data.soglie),
				quadrimestri: [1, 2].map((q) => mediaDi((v) => v.quadrimestre === q)),
				tipi: TIPI.map((t) => ({ nome: t, media: mediaDi((v) => v.tipo === t) })).filter(
					(t) => t.media !== null
				)
			};
		})
	);
	const freccia = (d: number) =>
		d > data.soglie.derivata ? '↗' : d < -data.soglie.derivata ? '↘' : '→';
	const rosso = (m: number | null) => m !== null && m < SOGLIE.sufficienza && 'text-rosso';
	const TONI = { rosso: 'text-rosso', ambra: 'text-ambra', neutro: '' };

	let aperta = $state(false);
	let errore = $state('');
	let inModifica = $state<Nota>();
	function apriNota(n?: Nota) {
		inModifica = n;
		errore = '';
		aperta = true;
	}
	const chiudi = { errore: (t: string) => (errore = t), fatto: () => (aperta = false) };
</script>

<svelte:head><title>{s.cognome} {s.nome} · EduGrades</title></svelte:head>

{#snippet numero(nome: string, valore: string, classe: string | false = '')}
	<div>
		<dt class="text-[13px] text-tenue">{nome}</dt>
		<dd class={['text-[22px] leading-tight font-semibold', classe]}>{valore}</dd>
	</div>
{/snippet}

<header class="mb-6">
	<a href="/andamento?classe={s.classeId}" class="inline-block py-1 text-tenue hover:text-testo">
		‹ {s.classe}
		{mostraAnno(s.anno)}
	</a>
	<h1 class="font-titolo text-[34px] leading-tight font-[650] tracking-tight">
		{s.cognome}
		{s.nome}
		{#if s.besDal}<span class="font-sans text-[13px] font-medium tracking-wide text-tenue">
				BES
			</span>{/if}
	</h1>
	{#if s.al}<p class="text-ambra">Non è più in classe dal {mostraData(s.al)}</p>{/if}
</header>

<div class="grid items-start gap-5 xl:grid-cols-2">
	{#each materie as m (m.id)}
		<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
			<div class="mb-4 flex flex-wrap items-baseline gap-x-3">
				<h2 class="font-titolo text-[22px] font-[650] tracking-tight">{m.nome}</h2>
				{#if m.segnale}<span class={['font-medium', TONI[m.segnale.tono]]}>
						{m.segnale.testo}
					</span>{/if}
			</div>
			{#if m.voti.length}
				<dl class="mb-5 flex flex-wrap gap-x-8 gap-y-3 tabular-nums">
					{@render numero('Media', mostraNumero(m.conti.media), rosso(m.conti.media))}
					{#if m.conti.varianza !== null && m.conti.derivata !== null}
						{@render numero('Varianza', mostraNumero(m.conti.varianza))}
						{@render numero(
							'Derivata',
							`${freccia(m.conti.derivata)} ${mostraDerivata(m.conti.derivata)}`
						)}
					{/if}
				</dl>
				<Grafico voti={m.voti} media={m.conti.media} derivata={m.conti.derivata} />
				{#if m.conti.derivata !== null}
					<p class="mt-1 text-[13px] text-tenue">
						<span class="text-blu" aria-hidden="true">- - -</span> tendenza
					</p>
				{/if}

				{#each [1, 2] as q (q)}
					{const presi = $derived(m.voti.filter((v) => v.quadrimestre === q))}
					{#if presi.length}
						<div class="mt-5 flex justify-between font-medium">
							<h3>{q === 1 ? 'Primo' : 'Secondo'} quadrimestre</h3>
							<span class="tabular-nums">
								<span class="text-[13px] font-normal text-tenue">media</span>
								<span class={[rosso(m.quadrimestri[q - 1])]}>
									{mostraNumero(m.quadrimestri[q - 1])}
								</span>
							</span>
						</div>
						<ul>
							{#each presi as v (v.provaId)}
								<li class="flex items-center justify-between gap-3 border-t border-riga py-2">
									<div class="min-w-0">
										{v.titolo}
										<span class="block text-[13px] text-tenue">
											{mostraData(v.dataProva)}, {v.tipo}{v.data !== v.dataProva
												? `, recuperata il ${mostraData(v.data)}`
												: ''}{v.schemi === null ? '' : v.schemi ? ', con schemi' : ', senza schemi'}
										</span>
									</div>
									<span class={['text-lg font-semibold tabular-nums', rosso(v.valore)]}>
										{mostraVoto(v.valore)}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				{/each}
				<h3 class="mt-5 mb-1 font-medium">Media dell'anno</h3>
				<dl class="tabular-nums">
					<div class="flex justify-between gap-3">
						<dt class="text-tenue">Tutti i voti</dt>
						<dd class={['font-semibold', rosso(m.anno.tutti)]}>{mostraNumero(m.anno.tutti)}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-tenue">
							{m.votoQ1 === null
								? 'Voto Q1 + voti Q2'
								: `Voto Q1 (${mostraVoto(m.votoQ1)}) + voti Q2`}
						</dt>
						<dd class={['font-semibold', rosso(m.anno.conQ1)]}>
							{#if m.votoQ1 === null}<span class="font-normal text-tenue">
									manca il voto di Q1
								</span>{:else}{mostraNumero(m.anno.conQ1)}{/if}
						</dd>
					</div>
					{#if m.votoAnno !== null}
						<div class="flex justify-between gap-3">
							<dt class="text-tenue">Voto finale</dt>
							<dd class={['font-semibold', rosso(m.votoAnno)]}>{mostraVoto(m.votoAnno)}</dd>
						</div>
					{/if}
				</dl>
				{#if m.tipi.length > 1}
					<h3 class="mt-5 mb-1 font-medium">Media per tipo di prova</h3>
					<p class="flex flex-wrap gap-x-6 tabular-nums">
						{#each m.tipi as t (t.nome)}
							<span>
								<span class="text-tenue capitalize">{t.nome}</span>
								<b class={['font-semibold', rosso(t.media)]}>{mostraNumero(t.media)}</b>
							</span>
						{/each}
					</p>
				{/if}
			{:else}
				<p class="text-tenue">Ancora nessun voto.</p>
			{/if}
			{#if m.daRecuperare.length}
				<div class="mt-5 border-t border-riga pt-4">
					<h3 class="font-medium text-ambra">Da recuperare</h3>
					{#each m.daRecuperare as p (p.id)}
						<p>{p.titolo} <span class="text-[13px] text-tenue">{mostraData(p.data)}</span></p>
					{/each}
				</div>
			{/if}
		</section>
	{/each}

	<!-- Chiusa in partenza: durante un colloquio lo schermo può essere visibile. -->
	{#key s.id}
		<details class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
			<summary class="font-titolo text-[22px] font-[650] tracking-tight">Note</summary>
			<button class="mt-4 mb-2 secondario bg-passa" onclick={() => apriNota()}>Nuova nota</button>
			<ul>
				{#each data.note as n (n.id)}
					<li class="flex items-start gap-3 border-t border-riga py-3 first:border-0">
						<div class="min-w-0 flex-1">
							<p class="text-[13px] text-tenue">
								{mostraData(n.data)}, {n.materia},
								<span class={[n.tipo === 'disciplinare' && 'font-medium text-ambra']}>
									{n.tipo}
								</span>
							</p>
							{#if n.testo}<p class="break-words whitespace-pre-line">{n.testo}</p>{/if}
						</div>
						<button class="secondario px-3! py-1.5!" onclick={() => apriNota(n)}>Modifica</button>
					</li>
				{:else}
					<li class="py-2 text-tenue">Nessuna nota.</li>
				{/each}
			</ul>
		</details>
	{/key}

	{#if data.storico.length}
		<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
			<h2 class="mb-3 font-titolo text-[22px] font-[650] tracking-tight">Altri anni</h2>
			{#each data.storico as a (a.id)}
				<div class="border-t border-riga py-3 first-of-type:border-0">
					<a href="/andamento/studente/{a.id}" class="font-medium text-blu hover:underline">
						{a.classe}
						{mostraAnno(a.anno)}
					</a>
					{#each a.materie as m (m.nome)}
						<p class="flex justify-between gap-3 tabular-nums">
							{m.nome}
							<span>
								<span class="text-[13px] text-tenue">media</span>
								{mostraNumero(m.media)}{#if m.finale !== null}<span
										class="ml-4 text-[13px] text-tenue"
									>
										voto finale
									</span>
									<b class="font-semibold">{mostraVoto(m.finale)}</b>{/if}
							</span>
						</p>
					{/each}
				</div>
			{/each}
		</section>
	{/if}
</div>

<Finestra titolo={inModifica ? 'Modifica nota' : 'Nuova nota'} bind:aperta>
	<form method="POST" action="?/nota" {@attach enhance(invia(chiudi))}>
		<Errore testo={errore} />
		<input type="hidden" name="id" value={inModifica?.id ?? ''} />
		<div class="mb-4 grid grid-cols-2 gap-2">
			{#each ['comunicazione', 'disciplinare'] as t (t)}
				<label
					class="cursor-pointer rounded-[10px] border border-bordo/50 py-2.5 text-center capitalize has-checked:border-blu has-checked:bg-blu-tenue has-checked:font-medium has-focus-visible:outline-2 has-focus-visible:outline-blu"
				>
					<input
						type="radio"
						name="tipo"
						value={t}
						checked={(inModifica?.tipo ?? 'comunicazione') === t}
						class="sr-only"
					/>{t}
				</label>
			{/each}
		</div>
		<div class="grid grid-cols-2 gap-3">
			<label class="etichetta">
				Materia
				<select class="campo" name="corso" value={inModifica?.corsoId ?? data.materie[0]?.id}>
					{#each data.materie as m (m.id)}<option value={m.id}>{m.nome}</option>{/each}
				</select>
			</label>
			<label class="etichetta">
				Data<input
					class="campo"
					type="date"
					name="data"
					value={inModifica?.data ?? oggi()}
					required
				/>
			</label>
		</div>
		<label class="mt-4 etichetta">
			Testo (facoltativo)<textarea
				class="campo"
				name="testo"
				rows="4"
				value={inModifica?.testo ?? ''}></textarea>
		</label>
		<div class="mt-6 flex justify-end gap-2">
			<button type="button" class="secondario" onclick={() => (aperta = false)}>Annulla</button>
			<button class="primario">Salva</button>
		</div>
	</form>
	{#if inModifica}
		<form
			method="POST"
			action="?/eliminaNota"
			class="mt-6 border-t border-riga pt-4"
			{@attach enhance(invia({ ...chiudi, conferma: 'Eliminare questa nota?' }))}
		>
			<input type="hidden" name="id" value={inModifica.id} />
			<button class="-ml-4 secondario text-rosso">Elimina nota</button>
		</form>
	{/if}
</Finestra>
