<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import Errore from '#lib/componenti/Errore.svelte';
	import Finestra from '#lib/componenti/Finestra.svelte';
	import { invia } from '#lib/invia.ts';
	import { MATERIE, mostraAnno, mostraData } from '#lib/scuola.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const classe = $derived(data.classe);
	type Studente = PageProps['data']['classe']['attivi'][number];
	type Omonimo = { id: number; qui: boolean; classi: string[] };

	let finestra = $state<'' | 'aggiungi' | 'copia' | 'classe' | 'studente' | 'cancella'>('');
	let errore = $state('');
	let avviso = $state('');
	let scelto = $state<Studente>();
	let omonimi = $state<Omonimo[]>([]);
	let cognome = $state('');
	let nome = $state('');
	let campoCognome = $state<HTMLInputElement>();
	let origineId = $state<number>();
	let copiati = $state<number[]>([]);
	const origine = $derived(data.origini.find((o) => o.id === origineId));

	function apri(quale: typeof finestra, studente?: Studente) {
		errore = avviso = cognome = nome = '';
		omonimi = [];
		scelto = studente;
		finestra = quale;
	}
	function scegliOrigine(id?: number) {
		origineId = data.origini.find((o) => o.id === id)?.id ?? data.origini[0]?.id;
		copiati = origine?.studenti.filter((s) => !s.presente).map((s) => s.id) ?? [];
	}
	function apriCopia(id?: number) {
		scegliOrigine(id);
		apri('copia');
	}

	// Si arriva con ?copia=… quando la classe è stata creata scegliendo da dove copiare.
	$effect(() => {
		const id = page.url.searchParams.get('copia');
		if (!id) return;
		if (data.origini.some((o) => o.id === Number(id))) untrack(() => apriCopia(Number(id)));
		goto(`/classi/${classe.id}`, { replace: true, reset: false });
	});

	const opzioni = (fatto?: Parameters<typeof invia>[0]['fatto'], conferma?: string) =>
		invia({
			conferma,
			errore: (t) => (errore = t),
			fatto: (d) => {
				if (fatto) fatto(d);
				else finestra = '';
			}
		});
	const dopoAggiunta = opzioni((d) => {
		const esito = d?.esito as { omonimi?: Omonimo[]; aggiunto?: string };
		if (esito.omonimi) {
			omonimi = esito.omonimi;
			return;
		}
		avviso = `${esito.aggiunto} è in classe.`;
		cognome = nome = '';
		omonimi = [];
		campoCognome?.focus();
	});
	const quanti = (n: number) => (n === 1 ? '1 studente' : `${n} studenti`);
</script>

<svelte:head><title>{classe.nome} {mostraAnno(classe.anno)} · EduGrades</title></svelte:head>

{#snippet bottoni(testo: string)}
	<div class="mt-6 flex justify-end gap-2">
		<button type="button" class="secondario" onclick={() => (finestra = '')}>Annulla</button>
		<button class="primario">{testo}</button>
	</div>
{/snippet}

<header class="mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
	<div>
		<h1 class="font-titolo text-[34px] leading-tight font-[650] tracking-tight">{classe.nome}</h1>
		<p class="text-tenue">{quanti(classe.attivi.length)}, {classe.materie.join(', ')}</p>
	</div>
	<div class="flex flex-wrap gap-1 md:ml-auto">
		<button class="secondario" onclick={() => apri('classe')}>Modifica classe</button>
		{#if data.origini.length}
			<button class="secondario" onclick={() => apriCopia()}>Copia da un'altra classe</button>
		{/if}
		<button class="primario" onclick={() => apri('aggiungi')}>Aggiungi studente</button>
	</div>
</header>

{#if !finestra}<Errore testo={errore} />{/if}

{#if classe.attivi.length}
	<ul class="rounded-[18px] bg-piano px-4 shadow-sm md:px-6">
		{#each classe.attivi as s (s.id)}
			<li class="flex min-h-[58px] items-center gap-2 border-t border-riga first:border-0">
				<div class="min-w-0 flex-1 py-2">
					<span class="font-medium">{s.cognome} {s.nome}</span>
					{#if s.dal > classe.anno + '-09-01'}
						<span class="block text-[13px] text-tenue">in classe dal {mostraData(s.dal)}</span>
					{/if}
				</div>
				<form method="POST" action="?/bes" {@attach enhance(opzioni())}>
					<input type="hidden" name="iscrizione" value={s.id} />
					<input type="hidden" name="bes" value={s.besDal ? 'no' : 'si'} />
					<button
						role="switch"
						aria-checked={!!s.besDal}
						aria-label="BES, {s.cognome} {s.nome}"
						title={s.besDal ? `BES dal ${mostraData(s.besDal)}` : 'Segna come BES'}
						class="group flex items-center gap-2 rounded-[10px] px-2.5 py-2.5 text-[13px] font-medium text-tenue hover:bg-passa aria-checked:text-testo"
					>
						BES
						<span
							class="flex h-5 w-9 items-center rounded-full bg-bordo px-0.5 transition-colors group-aria-checked:bg-blu"
						>
							<span
								class="size-4 rounded-full bg-piano transition-transform group-aria-checked:translate-x-4"
							></span>
						</span>
					</button>
				</form>
				<button class="secondario px-3!" onclick={() => apri('studente', s)}>Modifica</button>
			</li>
		{/each}
	</ul>
{:else}
	<div class="rounded-[18px] bg-piano p-8 text-tenue shadow-sm">
		Questa classe non ha ancora studenti.
		{data.origini.length
			? "Aggiungili uno alla volta o copiali da un'altra classe."
			: 'Aggiungi il primo.'}
	</div>
{/if}

{#if classe.rimossi.length}
	<details class="mt-6">
		<summary class="w-fit rounded-lg py-2 text-tenue">
			Studenti rimossi ({classe.rimossi.length})
		</summary>
		<ul class="mt-2 rounded-[18px] bg-piano px-4 shadow-sm md:px-6">
			{#each classe.rimossi as s (s.id)}
				<li
					class="flex min-h-[58px] flex-wrap items-center gap-x-2 border-t border-riga py-1.5 first:border-0"
				>
					<div class="min-w-0 flex-1">
						{s.cognome}
						{s.nome}
						<span class="block text-[13px] text-tenue">rimosso il {mostraData(s.al!)}</span>
					</div>
					<form method="POST" action="?/ripristina" {@attach enhance(opzioni())}>
						<input type="hidden" name="iscrizione" value={s.id} />
						<button class="secondario px-3!">Ripristina</button>
					</form>
					<button class="secondario px-3! text-rosso" onclick={() => apri('cancella', s)}>
						Elimina
					</button>
				</li>
			{/each}
		</ul>
	</details>
{/if}

<Finestra
	titolo="Aggiungi studente"
	bind:aperta={() => finestra === 'aggiungi', () => (finestra = '')}
>
	<form method="POST" action="?/aggiungi" {@attach enhance(dopoAggiunta)}>
		<Errore testo={errore} />
		<p role="status" class="mb-3 text-tenue empty:hidden">{avviso}</p>
		<div class="grid grid-cols-2 gap-3">
			<label class="etichetta">
				Cognome
				<!-- svelte-ignore a11y_autofocus -->
				<input
					class="campo"
					name="cognome"
					bind:value={cognome}
					bind:this={campoCognome}
					oninput={() => (omonimi = [])}
					required
					autofocus
					autocomplete="off"
				/>
			</label>
			<label class="etichetta">
				Nome
				<input
					class="campo"
					name="nome"
					bind:value={nome}
					oninput={() => (omonimi = [])}
					required
					autocomplete="off"
				/>
			</label>
		</div>
		<label class="mt-4 etichetta">
			In classe dal
			<input class="campo" type="date" name="dal" value={classe.dataPredefinita} required />
		</label>
		{#if omonimi.length}
			<div class="mt-5 rounded-xl bg-blu-tenue p-4" role="alert">
				<p class="mb-3 font-medium">C'è già qualcuno con questo nome. È la stessa persona?</p>
				<div class="grid gap-2">
					{#each omonimi.filter((o) => !o.qui) as o (o.id)}
						<button class="primario whitespace-normal" name="persona" value={o.id}>
							Sì, è chi era in {o.classi.join(', ')}
						</button>
					{/each}
					<button class="secondario bg-piano" name="persona" value="nuova">
						No, è un'altra persona
					</button>
				</div>
			</div>
		{:else}
			<div class="mt-6 flex justify-end gap-2">
				<button type="button" class="secondario" onclick={() => (finestra = '')}>Chiudi</button>
				<button class="primario">Aggiungi</button>
			</div>
		{/if}
	</form>
</Finestra>

<Finestra
	titolo="Copia da un'altra classe"
	bind:aperta={() => finestra === 'copia', () => (finestra = '')}
>
	<form method="POST" action="?/copia" {@attach enhance(opzioni())}>
		<Errore testo={errore} />
		<label class="etichetta">
			Classe
			<select
				class="campo"
				name="origine"
				value={origineId}
				onchange={(e) => scegliOrigine(Number(e.currentTarget.value))}
			>
				{#each data.origini as o (o.id)}<option value={o.id}>
						{o.nome}
						{mostraAnno(o.anno)}
					</option>{/each}
			</select>
		</label>
		<fieldset class="mt-4">
			<legend class="mb-1 etichetta">Togli la spunta a chi non passa in {classe.nome}</legend>
			{#each origine?.studenti ?? [] as s (s.id)}
				<label class="flex items-center gap-3 py-1.5 has-disabled:opacity-60">
					<input
						type="checkbox"
						name="studenti"
						value={s.id}
						bind:group={copiati}
						disabled={s.presente}
						class="size-[18px] accent-blu"
					/>
					<span>{s.cognome} {s.nome}</span>
					<span class="text-[12px] text-tenue">
						{s.presente ? 'già in classe' : s.bes ? 'BES' : ''}
					</span>
				</label>
			{/each}
		</fieldset>
		<label class="mt-4 etichetta">
			In classe dal
			<input class="campo" type="date" name="dal" value={classe.dataPredefinita} required />
		</label>
		{@render bottoni(`Copia ${quanti(copiati.length)}`)}
	</form>
</Finestra>

<Finestra titolo="Modifica classe" bind:aperta={() => finestra === 'classe', () => (finestra = '')}>
	<form method="POST" action="?/modifica" {@attach enhance(opzioni())}>
		<Errore testo={errore} />
		<label class="etichetta">
			Nome<input class="campo" name="nome" value={classe.nome} required autocomplete="off" />
		</label>
		<fieldset class="mt-4">
			<legend class="mb-1 etichetta">Materie</legend>
			{#each MATERIE as m (m)}
				<label class="flex items-center gap-3 py-1.5">
					<input
						type="checkbox"
						name="materie"
						value={m}
						checked={classe.materie.includes(m)}
						class="size-[18px] accent-blu"
					/>{m}
				</label>
			{/each}
		</fieldset>
		{@render bottoni('Salva')}
	</form>
	<form
		method="POST"
		action="?/elimina"
		class="mt-6 border-t border-riga pt-4"
		{@attach enhance(
			opzioni(undefined, `Eliminare la classe ${classe.nome} ${mostraAnno(classe.anno)}?`)
		)}
	>
		<button class="-ml-4 secondario text-rosso">Elimina classe</button>
		<p class="text-[13px] text-tenue">Possibile solo finché non contiene prove o note.</p>
	</form>
</Finestra>

<Finestra
	titolo="Modifica studente"
	bind:aperta={() => finestra === 'studente', () => (finestra = '')}
>
	{#if scelto}
		<form method="POST" action="?/studente" {@attach enhance(opzioni())}>
			<Errore testo={errore} />
			<input type="hidden" name="iscrizione" value={scelto.id} />
			<div class="grid grid-cols-2 gap-3">
				<label class="etichetta">
					Cognome<input
						class="campo"
						name="cognome"
						value={scelto.cognome}
						required
						autocomplete="off"
					/>
				</label>
				<label class="etichetta">
					Nome<input class="campo" name="nome" value={scelto.nome} required autocomplete="off" />
				</label>
				<label class="etichetta">
					In classe dal<input class="campo" type="date" name="dal" value={scelto.dal} required />
				</label>
				<label class="etichetta">
					BES dal (vuoto = no)<input
						class="campo"
						type="date"
						name="besDal"
						value={scelto.besDal ?? ''}
					/>
				</label>
			</div>
			{@render bottoni('Salva')}
		</form>
		<form
			method="POST"
			action="?/rimuovi"
			{@attach enhance(opzioni())}
			class="mt-6 border-t border-riga pt-4"
		>
			<input type="hidden" name="iscrizione" value={scelto.id} />
			<button class="-ml-4 secondario text-rosso">Rimuovi dalla classe</button>
			<p class="text-[13px] text-tenue">
				I voti restano conservati e puoi ripristinarlo quando vuoi.
			</p>
		</form>
	{/if}
</Finestra>

<Finestra
	titolo="Eliminare per sempre?"
	bind:aperta={() => finestra === 'cancella', () => (finestra = '')}
>
	{#if scelto}
		<form method="POST" action="?/cancella" {@attach enhance(opzioni())}>
			<Errore testo={errore} />
			<input type="hidden" name="iscrizione" value={scelto.id} />
			<p>
				{scelto.cognome}
				{scelto.nome} verrà eliminato da {classe.nome}
				{mostraAnno(classe.anno)} con tutti i suoi voti e le sue note di quest'anno. Non si può annullare.
			</p>
			<div class="mt-6 flex justify-end gap-2">
				<button type="button" class="secondario" onclick={() => (finestra = '')}>Annulla</button>
				<button class="primario bg-rosso!">Elimina per sempre</button>
			</div>
		</form>
	{/if}
</Finestra>
