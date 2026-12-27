<script lang="ts">
	import { enhance } from '$app/forms';
	import { media, medieAnno, mostraNumero, mostraVoto, SOGLIE } from '#lib/calcoli.ts';
	import CampoVoto from '#lib/componenti/CampoVoto.svelte';
	import SceltaCorso from '#lib/componenti/SceltaCorso.svelte';
	import { invia } from '#lib/invia.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Studente = PageProps['data']['studenti'][number];

	const SCHEDE = [
		{ id: 'q1', nome: 'Primo quadrimestre' },
		{ id: 'pagellino', nome: 'Pagellino' },
		{ id: 'anno', nome: 'Fine anno' }
	] as const;
	const periodo = $derived(data.periodo);

	// Copia locale: le medie che dipendono dal voto di Q1 si aggiornano subito.
	let decisi = $derived(Object.fromEntries(data.studenti.map((s) => [s.id, s.finali])));
	let nonSalvati = $state<Record<string, boolean>>({});
	let messaggio = $state('');

	type Colonna = { nome: string; valore: (s: Studente) => number | null; voto?: boolean };
	const mediaQ = (q: number) => (s: Studente) =>
		media(s.voti.filter((v) => v.quadrimestre === q).map((v) => v.valore));
	const annuali = $derived((s: Studente) =>
		medieAnno(
			// Il pagellino è la fine dell'anno immaginata a quel giorno.
			periodo === 'pagellino' ? s.voti.filter((v) => v.data <= data.dataPagellino) : s.voti,
			decisi[s.id].q1
		)
	);
	const colonne = $derived<Colonna[]>(
		periodo === 'q1'
			? [{ nome: 'Media Q1', valore: mediaQ(1) }]
			: [
					{ nome: 'Voto Q1', valore: (s) => decisi[s.id].q1, voto: true },
					...(periodo === 'anno' ? [{ nome: 'Media Q2', valore: mediaQ(2) }] : []),
					{ nome: 'Media di tutti i voti', valore: (s) => annuali(s).tutti },
					{ nome: 'Media voto Q1 + voti Q2', valore: (s) => annuali(s).conQ1 }
				]
	);
	const inseriti = $derived(data.studenti.filter((s) => decisi[s.id][periodo] !== null).length);
	const senzaQ1 = $derived(data.studenti.filter((s) => decisi[s.id].q1 === null).length);

	let timer: ReturnType<typeof setTimeout>;
	function avvisa(testo: string) {
		messaggio = testo;
		clearTimeout(timer);
		timer = setTimeout(() => (messaggio = ''), 5000);
	}

	let coda: Promise<unknown> = Promise.resolve();
	function salva(s: Studente, valore: number | null) {
		const quale = periodo;
		const corsoId = data.corso.id;
		const k = `${corsoId}-${quale}-${s.id}`;
		coda = coda.then(async () => {
			let errore = 'Voto non salvato: controlla la connessione, poi riprova dalla casella rossa.';
			try {
				const r = await fetch(`/finali/${corsoId}/voto`, {
					method: 'PUT',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ iscrizioneId: s.id, periodo: quale, valore })
				});
				if (r.ok) {
					nonSalvati[k] = false;
					if (data.corso.id === corsoId)
						decisi = { ...decisi, [s.id]: { ...decisi[s.id], [quale]: valore } };
					return;
				}
				if (r.status === 400 || r.status === 401) errore = (await r.json()).errore;
			} catch {
				// Rete assente: vale il messaggio generico.
			}
			nonSalvati[k] = true;
			avvisa(errore);
		});
	}
</script>

<svelte:head><title>Voti finali, {data.corso.materia} · EduGrades</title></svelte:head>

{#snippet valore(c: Colonna, s: Studente)}
	{const v = $derived(c.valore(s))}
	<span class={[v === null ? 'text-tenue' : v < SOGLIE.sufficienza && 'text-rosso']}>
		{c.voto && v !== null ? mostraVoto(v) : mostraNumero(v)}
	</span>
{/snippet}

{#snippet campo(s: Studente)}
	<!-- La chiave ricrea la casella quando cambia periodo o materia. -->
	{#key `${data.corso.id}-${periodo}`}
		<CampoVoto
			valore={decisi[s.id][periodo]}
			descrizione="Voto finale, {s.cognome} {s.nome}"
			errore={nonSalvati[`${data.corso.id}-${periodo}-${s.id}`]}
			prova={0}
			grande
			interi={periodo === 'anno'}
			salva={(v) => salva(s, v)}
			sbagliato={() =>
				avvisa(
					periodo === 'anno'
						? 'Il voto di fine anno deve essere intero, da 1 a 10.'
						: 'Il voto deve essere intero o mezzo, da 1 a 10.'
				)}
		/>
	{/key}
{/snippet}

{#snippet nome(s: Studente)}
	<a href="/andamento/studente/{s.id}" class="hover:text-blu hover:underline">
		{s.cognome}
		{s.nome}
	</a>{#if s.bes}<span class="ml-1.5 text-[11px] font-medium tracking-wide text-tenue">
			BES
		</span>{/if}
{/snippet}

<header class="mb-5 flex flex-wrap items-end justify-between gap-x-7 gap-y-4">
	<SceltaCorso corsi={data.corsi} corso={data.corso} base="/finali" coda="?periodo={periodo}" />
	<nav aria-label="Periodo" class="flex w-full justify-between gap-1 md:w-auto">
		{#each SCHEDE as t (t.id)}
			<a
				href="/finali/{data.corso.id}?periodo={t.id}"
				aria-current={periodo === t.id ? 'page' : undefined}
				class="rounded-[10px] px-3 py-2.5 text-tenue hover:bg-passa aria-[current]:bg-piano aria-[current]:font-medium aria-[current]:text-testo aria-[current]:shadow-sm md:px-3.5"
			>
				{t.nome}
			</a>
		{/each}
	</nav>
</header>

{#if !data.studenti.length}
	<div class="rounded-[18px] bg-piano p-8 text-tenue shadow-sm">
		In {data.corso.classe} non ci sono ancora studenti.
	</div>
{:else}
	<div class="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
		<p>{inseriti} di {data.studenti.length} voti decisi</p>
		{#if periodo === 'pagellino'}
			<form
				method="POST"
				action="?periodo=pagellino&/dataPagellino"
				{@attach enhance(invia({ errore: (t) => t && avvisa(t) }))}
			>
				<label class="text-tenue">
					Conta i voti fino al
					<input
						type="date"
						name="data"
						value={data.dataPagellino}
						onchange={(e) => e.currentTarget.value && e.currentTarget.form?.requestSubmit()}
						class="ml-1.5 rounded-[10px] border border-bordo/50 bg-piano px-2.5 py-2 text-base text-testo"
					/>
				</label>
			</form>
		{/if}
		{#if periodo !== 'q1' && senzaQ1}
			<p class="text-ambra">
				{senzaQ1 === 1 ? 'A 1 studente manca' : `A ${senzaQ1} studenti manca`} il voto di Q1: senza, la
				seconda media non si può calcolare.
				<a href="/finali/{data.corso.id}?periodo=q1" class="underline">Inseriscilo</a>
			</p>
		{/if}
	</div>

	<div data-griglia class="hidden overflow-x-auto rounded-[18px] bg-piano shadow-sm md:block">
		<table class="w-full border-separate border-spacing-0 text-center tabular-nums">
			<thead class="text-sm">
				<tr>
					<th class="px-6 py-4 text-left font-medium">Studente</th>
					{#each colonne as c (c.nome)}<th class="px-3 font-medium">{c.nome}</th>{/each}
					<th class="px-6 font-medium">Voto finale</th>
				</tr>
			</thead>
			<tbody>
				{#each data.studenti as s (s.id)}
					<tr>
						<th
							scope="row"
							class="border-t border-riga px-6 text-left font-medium whitespace-nowrap"
						>
							{@render nome(s)}
						</th>
						{#each colonne as c (c.nome)}
							<td class="border-t border-riga text-lg">{@render valore(c, s)}</td>
						{/each}
						<td class="border-t border-riga px-6 py-1.5 font-semibold">{@render campo(s)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<ul data-griglia class="rounded-2xl bg-piano px-4 shadow-sm md:hidden">
		{#each data.studenti as s (s.id)}
			<li class="flex items-center gap-3 border-t border-riga py-3 first:border-0">
				<div class="min-w-0 flex-1">
					<span class="font-medium">{@render nome(s)}</span>
					{#each colonne as c (c.nome)}
						<p class="flex justify-between gap-2 text-[13px] tabular-nums">
							<span class="text-tenue">{c.nome}</span>
							<b class="font-semibold">{@render valore(c, s)}</b>
						</p>
					{/each}
				</div>
				{@render campo(s)}
			</li>
		{/each}
	</ul>
{/if}

<div
	role="status"
	class="pointer-events-none fixed inset-x-4 bottom-24 z-20 flex justify-center md:bottom-7"
>
	{#if messaggio}<p class="rounded-xl bg-testo px-4 py-3 text-piano">{messaggio}</p>{/if}
</div>
