<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { tick } from 'svelte';
	import {
		etichetta,
		indicatori,
		media,
		mostraDerivata,
		mostraNumero,
		SOGLIE
	} from '#lib/calcoli.ts';
	import CampoVoto from '#lib/componenti/CampoVoto.svelte';
	import Errore from '#lib/componenti/Errore.svelte';
	import Finestra from '#lib/componenti/Finestra.svelte';
	import Linea from '#lib/componenti/Linea.svelte';
	import { invia } from '#lib/invia.ts';
	import {
		giornoMese,
		mostraAnno,
		mostraData,
		oggi,
		quadrimestreDi,
		TIPI,
		type Tipo
	} from '#lib/scuola.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Studente = PageProps['data']['studenti'][number];
	type Prova = PageProps['data']['prove'][number];
	type Voto = { valore: number; data: string; schemi: boolean | null };

	const chiave = (p: Prova, s: Studente) => `${p.id}-${s.id}`;
	const nome = (s: Studente) => `${s.cognome} ${s.nome}`;

	// Copia locale dei voti: la griglia si aggiorna subito, senza aspettare il server.
	let voti = $derived(
		Object.fromEntries(
			data.voti.map(({ provaId, iscrizioneId, ...v }) => [`${provaId}-${iscrizioneId}`, v as Voto])
		) as Record<string, Voto | undefined>
	);
	let nonSalvati = $state<Record<string, boolean>>({});
	let messaggio = $state('');
	let filtro = $state<'tutti' | 'seguire' | 'recuperare'>('tutti');
	let chiusi = $state<Record<number, boolean>>({});

	const classi = $derived([...new Map(data.corsi.map((c) => [c.classeId, c])).values()]);
	const materie = $derived(data.corsi.filter((c) => c.classeId === data.corso.classeId));
	const proveDi = (q: number) => data.prove.filter((p) => p.quadrimestre === q);
	const iniziate = $derived(
		new Set(
			data.prove.filter((p) => data.studenti.some((s) => voti[chiave(p, s)])).map((p) => p.id)
		)
	);

	const righe = $derived(
		data.studenti.map((s) => {
			const presi = data.prove
				.map((p) => ({ q: p.quadrimestre, voto: voti[chiave(p, s)] }))
				.filter((x): x is { q: number; voto: Voto } => !!x.voto)
				.sort((a, b) => a.voto.data.localeCompare(b.voto.data));
			const valori = presi.map((x) => x.voto.valore);
			const conti = indicatori(valori);
			return {
				s,
				valori,
				conti,
				segnale: etichetta(conti),
				medie: [1, 2].map((q) => media(presi.filter((x) => x.q === q).map((x) => x.voto.valore)))
			};
		})
	);
	const daSeguire = $derived(righe.filter((r) => r.segnale && r.segnale.tono !== 'neutro'));
	// Una prova senza nessun voto è ancora da inserire: nessuno deve recuperarla.
	const manca = (p: Prova, s: Studente) =>
		iniziate.has(p.id) && s.dal <= p.data && !voti[chiave(p, s)];
	const daRecuperare = $derived(
		data.prove.flatMap((p) => data.studenti.filter((s) => manca(p, s)).map((s) => ({ p, s })))
	);
	const visibili = $derived(filtro === 'seguire' ? daSeguire : righe);

	// Sul telefono si lavora su una prova alla volta: all'inizio l'ultima.
	let sceltaId = $derived(data.prove.at(-1)?.id);
	const scelta = $derived(data.prove.find((p) => p.id === sceltaId));

	$effect(() => {
		document.cookie = `corso=${data.corso.id}; path=/; max-age=31536000; samesite=lax`;
		nonSalvati = {};
		messaggio = '';
	});

	let timer: ReturnType<typeof setTimeout>;
	function avvisa(testo: string) {
		messaggio = testo;
		clearTimeout(timer);
		timer = setTimeout(() => (messaggio = ''), 5000);
	}

	// Un salvataggio alla volta, nell'ordine in cui sono stati fatti.
	let coda: Promise<unknown> = Promise.resolve();
	function salva(
		p: Prova,
		s: Studente,
		valore: number | null,
		altro: { data?: string; schemi?: boolean } = {}
	) {
		const k = chiave(p, s);
		const corsoId = data.corso.id;
		const invio = coda.then(async () => {
			let errore = 'Voto non salvato: controlla la connessione, poi riprova dalla casella rossa.';
			try {
				const r = await fetch(`/voti/${corsoId}/voto`, {
					method: 'PUT',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ provaId: p.id, iscrizioneId: s.id, valore, ...altro })
				});
				const esito = await r.json();
				if (r.ok) {
					if (data.corso.id === corsoId) {
						voti = { ...voti, [k]: esito.voto ?? undefined };
						nonSalvati[k] = false;
					}
					return true;
				}
				if (r.status === 400) errore = esito.errore;
			} catch {
				// Rete assente o risposta illeggibile: vale il messaggio generico.
			}
			nonSalvati[k] = true;
			avvisa(errore);
			return false;
		});
		coda = invio;
		return invio;
	}
	const sbagliato = () => avvisa('Il voto deve essere intero o mezzo, da 1 a 10.');

	function cambiaClasse(classeId: number) {
		const possibili = data.corsi.filter((c) => c.classeId === classeId);
		const corso = possibili.find((c) => c.materia === data.corso.materia) ?? possibili[0];
		goto(`/voti/${corso.id}`);
	}

	// ---------- Finestra della prova ----------
	const NOMI: Record<Tipo, string> = {
		scritto: 'Verifica',
		orale: 'Interrogazione',
		pratico: 'Laboratorio'
	};
	let aperta = $state(false);
	let errore = $state('');
	let inModifica = $state<Prova>();
	let dataProva = $state('');
	let tipo = $state<Tipo>('scritto');
	let titolo = $derived(
		inModifica?.titolo ?? `${NOMI[tipo]} ${data.prove.filter((p) => p.tipo === tipo).length + 1}`
	);
	let quadrimestre = $derived(
		inModifica && inModifica.data === dataProva
			? inModifica.quadrimestre
			: quadrimestreDi(dataProva)
	);
	const votiInProva = $derived(
		inModifica ? data.studenti.filter((s) => voti[chiave(inModifica!, s)]).length : 0
	);
	function apriProva(p?: Prova) {
		inModifica = p;
		dataProva = p?.data ?? oggi();
		tipo = p?.tipo ?? 'scritto';
		errore = '';
		aperta = true;
	}
	async function dopoProva(d?: Record<string, unknown>) {
		aperta = false;
		if (!d?.nuova) return;
		filtro = 'tutti';
		sceltaId = Number(d.nuova);
		chiusi = {};
		await tick();
		const campi = [...document.querySelectorAll<HTMLInputElement>(`[data-prova="${d.nuova}"]`)];
		campi.find((c) => c.offsetParent)?.focus();
	}

	// ---------- Recuperi ----------
	let dateRecupero = $state<Record<string, string>>({});
	const dataRecupero = (p: Prova, s: Studente) =>
		dateRecupero[chiave(p, s)] ?? (oggi() > p.data ? oggi() : p.data);

	let fumetto = $state<{ x: number; y: number; r: (typeof righe)[number] } | null>(null);
</script>

<svelte:head>
	<title>{data.corso.materia}, {data.corso.classe} · EduGrades</title>
</svelte:head>
<svelte:window onscroll={() => (fumetto = null)} />

{#snippet studente(s: Studente)}
	{nome(s)}{#if s.besDal}<span class="ml-1.5 text-[11px] font-medium tracking-wide text-tenue">
			BES
		</span>{/if}
{/snippet}

{#snippet sotto(p: Prova, s: Studente, tocco: boolean)}
	{const v = $derived(voti[chiave(p, s)])}
	{#if v && s.besDal && s.besDal <= v.data}
		<button
			tabindex={tocco ? 0 : -1}
			onclick={() => salva(p, s, v.valore, { schemi: v.schemi !== true })}
			title="Clicca per cambiare"
			class={[
				'rounded-[5px] hover:bg-passa hover:text-testo',
				tocco ? 'px-2 py-2.5 text-[13px]' : 'px-1 text-[11px]',
				v.schemi === false ? 'font-medium text-ambra' : 'text-tenue'
			]}
		>
			{v.schemi === null ? 'schemi?' : v.schemi ? 'schemi' : 'no schemi'}
		</button>
	{/if}
	{#if v && v.data !== p.data}
		<span class="text-[11px] text-tenue" title="Recuperata il {mostraData(v.data)}">
			rec. {giornoMese(v.data)}
		</span>
	{/if}
{/snippet}

{#snippet campo(p: Prova, s: Studente, grande: boolean)}
	<CampoVoto
		valore={voti[chiave(p, s)]?.valore ?? null}
		descrizione="{nome(s)}, {p.titolo}"
		segnaposto={manca(p, s) ? 'recupero' : ''}
		errore={nonSalvati[chiave(p, s)]}
		prova={p.id}
		{grande}
		salva={(v) => salva(p, s, v)}
		{sbagliato}
	/>
{/snippet}

{#snippet cellaMedia(m: number | null)}
	<span class={[m === null ? 'font-normal text-tenue' : m < SOGLIE.sufficienza && 'text-rosso']}>
		{mostraNumero(m)}
	</span>
{/snippet}

<header class="mb-5 flex flex-wrap items-end gap-x-7 gap-y-4">
	<div>
		<select
			aria-label="Classe"
			value={data.corso.classeId}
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
				{#if m.id === data.corso.id}
					<h1 class="border-b-[3px] border-blu pb-0.5">{m.materia}</h1>
				{:else}
					<a
						href="/voti/{m.id}"
						class="border-b-[3px] border-transparent pb-0.5 text-tenue hover:text-testo"
					>
						{m.materia}
					</a>
				{/if}
			{/each}
		</div>
	</div>
	{#if data.studenti.length}
		{#if data.prove.length}
			<div
				role="group"
				aria-label="Filtra"
				class="order-3 flex w-full justify-between gap-1 md:order-none md:ml-auto md:w-auto"
			>
				{#each [['tutti', 'Tutti', righe.length], ['seguire', 'Da seguire', daSeguire.length], ['recuperare', 'Da recuperare', daRecuperare.length]] as const as [k, t, n] (k)}
					<button
						onclick={() => (filtro = k)}
						aria-pressed={filtro === k}
						class="rounded-[10px] px-2.5 py-2.5 whitespace-nowrap text-tenue hover:bg-passa aria-pressed:bg-piano aria-pressed:font-medium aria-pressed:text-testo aria-pressed:shadow-sm md:px-3.5"
					>
						{t} <b class="ml-0.5 font-semibold tabular-nums">{n}</b>
					</button>
				{/each}
			</div>
		{/if}
		<button
			class={['primario', data.prove.length ? 'ml-auto md:ml-0' : 'ml-auto']}
			onclick={() => apriProva()}
		>
			Nuova prova
		</button>
	{/if}
</header>

{#if !data.studenti.length}
	<div class="rounded-[18px] bg-piano p-8 shadow-sm">
		<p class="mb-4 text-tenue">In {data.corso.classe} non ci sono ancora studenti.</p>
		<a href="/classi/{data.corso.classeId}" class="inline-block primario">Aggiungi gli studenti</a>
	</div>
{:else if !data.prove.length}
	<div class="rounded-[18px] bg-piano p-8 text-tenue shadow-sm">
		Non c'è ancora nessuna prova. Premi "Nuova prova" e compare la prima colonna dei voti.
	</div>
{:else if filtro === 'recuperare'}
	<ul class="rounded-[18px] bg-piano px-4 shadow-sm md:px-6">
		{#each daRecuperare as { p, s } (chiave(p, s))}
			{const k = $derived(chiave(p, s))}
			<li
				class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-riga py-3 first:border-0"
			>
				<div class="min-w-48 flex-1">
					<span class="font-medium">{@render studente(s)}</span>
					<span class="block text-[13px] text-tenue">{p.titolo}, {mostraData(p.data)}</span>
				</div>
				<label class="text-[13px] text-tenue">
					<span class="max-md:sr-only">Recuperata il</span>
					<input
						type="date"
						bind:value={() => dataRecupero(p, s), (v) => (dateRecupero[k] = v)}
						class="ml-1.5 rounded-[10px] border border-bordo/50 bg-piano2 px-2.5 py-2 text-base text-testo"
					/>
				</label>
				<div data-griglia>
					<CampoVoto
						valore={null}
						descrizione="Voto del recupero, {nome(s)}, {p.titolo}"
						segnaposto="voto"
						errore={nonSalvati[k]}
						grande
						prova={p.id}
						salva={(v) => v !== null && salva(p, s, v, { data: dataRecupero(p, s) })}
						{sbagliato}
					/>
				</div>
			</li>
		{:else}
			<li class="py-8 text-tenue">Nessuna prova da recuperare.</li>
		{/each}
	</ul>
{:else if !visibili.length}
	<div class="rounded-[18px] bg-piano p-8 text-tenue shadow-sm">Nessuno studente da seguire.</div>
{:else}
	<!-- Computer: griglia completa -->
	<div data-griglia class="hidden overflow-x-auto rounded-[18px] bg-piano shadow-sm md:block">
		<table class="w-full border-separate border-spacing-0 text-center tabular-nums">
			<thead class="text-[12.5px] whitespace-nowrap text-tenue">
				<tr>
					<th class="sticky left-0 z-[1] bg-piano"></th>
					{#each [1, 2] as q (q)}
						<th
							colspan={(chiusi[q] ? 0 : proveDi(q).length) + 1}
							class={['px-2 pt-4 pb-2 font-normal', q === 2 && 'border-l border-riga']}
						>
							<button
								onclick={() => (chiusi[q] = !chiusi[q])}
								aria-expanded={!chiusi[q]}
								class="rounded-lg px-2.5 py-1 text-sm font-medium text-testo hover:bg-passa"
							>
								<span class="inline-block w-3.5 text-tenue">{chiusi[q] ? '›' : '⌄'}</span>
								{q === 1 ? 'Primo' : 'Secondo'} quadrimestre
							</button>
						</th>
					{/each}
					<th class="border-l border-riga"></th>
				</tr>
				<tr class="align-top">
					<th
						class="sticky left-0 z-[1] bg-piano px-6 pt-1 pb-3 text-left text-sm font-medium text-testo"
					>
						Studente
					</th>
					{#each [1, 2] as q (q)}
						{#each chiusi[q] ? [] : proveDi(q) as p, i (p.id)}
							<th class={['px-1 pb-2 font-normal', q === 2 && !i && 'border-l border-riga']}>
								<button
									class="rounded-lg px-2 py-1 hover:bg-passa"
									title="Modifica la prova"
									onclick={() => apriProva(p)}
								>
									<span class="block max-w-36 truncate text-sm font-medium text-testo">
										{p.titolo}
									</span>
									{giornoMese(p.data)}, {p.tipo}
								</button>
							</th>
						{/each}
						<th
							class={[
								'px-2 pt-1 text-sm font-medium text-testo',
								q === 2 && (chiusi[q] || !proveDi(q).length) && 'border-l border-riga'
							]}
						>
							Media
						</th>
					{/each}
					<th class="border-l border-riga px-4 pt-1 text-left font-normal">
						<span class="block text-sm font-medium text-testo">Andamento</span>da inizio anno
					</th>
				</tr>
			</thead>
			<tbody>
				{#each visibili as r (r.s.id)}
					<tr class="group">
						<th
							scope="row"
							class="sticky left-0 z-[1] border-t border-riga bg-piano px-6 text-left font-medium whitespace-nowrap group-hover:bg-piano2"
						>
							{@render studente(r.s)}
						</th>
						{#each [1, 2] as q (q)}
							{#each chiusi[q] ? [] : proveDi(q) as p, i (p.id)}
								<td
									class={[
										'h-[54px] border-t border-riga px-1.5 leading-none group-hover:bg-piano2',
										q === 2 && !i && 'border-l'
									]}
								>
									{@render campo(p, r.s, false)}
									<div
										class="flex justify-center gap-1 whitespace-nowrap empty:hidden has-[>*]:-mt-1"
									>
										{@render sotto(p, r.s, false)}
									</div>
								</td>
							{/each}
							<td
								class={[
									'h-[54px] min-w-20 border-t border-riga px-2 text-lg font-semibold group-hover:bg-piano2',
									q === 2 && (chiusi[q] || !proveDi(q).length) && 'border-l'
								]}
							>
								{@render cellaMedia(r.medie[q - 1])}
							</td>
						{/each}
						<td
							class="border-t border-l border-riga px-4 group-hover:bg-piano2"
							onmousemove={(e) => (fumetto = { x: e.clientX, y: e.clientY, r })}
							onmouseleave={() => (fumetto = null)}
						>
							<div class="flex min-w-48 items-center gap-3 text-left">
								<Linea voti={r.valori} tono={r.segnale?.tono} />
								{#if r.segnale}
									<span
										class={[
											'text-[13px] font-medium',
											{ rosso: 'text-rosso', ambra: 'text-ambra', neutro: '' }[r.segnale.tono]
										]}
									>
										{r.segnale.testo}
									</span>
								{/if}
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Telefono: una prova alla volta -->
	<div class="md:hidden">
		<div class="mb-3 flex gap-2">
			<select
				aria-label="Prova"
				bind:value={sceltaId}
				class="min-w-0 flex-1 rounded-xl border border-riga bg-piano px-3 py-3 text-base font-medium"
			>
				{#each [1, 2] as q (q)}
					{#if proveDi(q).length}
						<optgroup label="{q === 1 ? 'Primo' : 'Secondo'} quadrimestre">
							{#each proveDi(q) as p (p.id)}<option value={p.id}>
									{p.titolo}, {giornoMese(p.data)}, {p.tipo}
								</option>{/each}
						</optgroup>
					{/if}
				{/each}
			</select>
			<button class="secondario px-3!" onclick={() => apriProva(scelta)}>Modifica</button>
		</div>
		{#if scelta}
			<ul data-griglia class="rounded-2xl bg-piano px-4 shadow-sm">
				{#each visibili as r (r.s.id)}
					<li class="flex min-h-[66px] items-center gap-2 border-t border-riga first:border-0">
						<div class="min-w-0 flex-1">
							<span class="font-medium">{@render studente(r.s)}</span>
							{#if r.segnale}
								<span
									class={[
										'block text-[13px]',
										{ rosso: 'text-rosso', ambra: 'text-ambra', neutro: 'text-tenue' }[
											r.segnale.tono
										]
									]}
								>
									{r.segnale.testo}, media {mostraNumero(r.conti.media)}
								</span>
							{/if}
						</div>
						{@render sotto(scelta, r.s, true)}
						{@render campo(scelta, r.s, true)}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}

{#if fumetto && fumetto.r.conti.media !== null}
	{const c = $derived(fumetto.r.conti)}
	<div
		class="pointer-events-none fixed z-20 grid -translate-x-full grid-cols-[auto_auto] gap-x-3.5 gap-y-0.5 rounded-[10px] bg-testo px-3 py-2 text-[13px] text-piano tabular-nums"
		style:left="{fumetto.x - 12}px"
		style:top="{fumetto.y + 12}px"
	>
		Media <b class="text-right font-semibold">{mostraNumero(c.media)}</b>
		{#if c.varianza !== null && c.derivata !== null}
			Varianza <b class="text-right font-semibold">{mostraNumero(c.varianza)}</b>
			Derivata <b class="text-right font-semibold">{mostraDerivata(c.derivata)}</b>
		{/if}
	</div>
{/if}

<div
	role="status"
	class="pointer-events-none fixed inset-x-4 bottom-24 z-20 flex justify-center md:bottom-7"
>
	{#if messaggio}<p class="rounded-xl bg-testo px-4 py-3 text-piano">{messaggio}</p>{/if}
</div>

<Finestra titolo={inModifica ? 'Modifica prova' : 'Nuova prova'} bind:aperta>
	<form
		method="POST"
		action="?/salvaProva"
		{@attach enhance(invia({ errore: (t) => (errore = t), fatto: dopoProva }))}
	>
		<Errore testo={errore} />
		<input type="hidden" name="id" value={inModifica?.id ?? ''} />
		<fieldset class="mb-4">
			<legend class="mb-1.5 etichetta">Tipo</legend>
			<div class="grid grid-cols-3 gap-2">
				{#each TIPI as t (t)}
					<label
						class="cursor-pointer rounded-[10px] border border-bordo/50 py-2.5 text-center capitalize has-checked:border-blu has-checked:bg-blu-tenue has-checked:font-medium has-focus-visible:outline-2 has-focus-visible:outline-blu"
					>
						<input type="radio" name="tipo" value={t} bind:group={tipo} class="sr-only" />{t}
					</label>
				{/each}
			</div>
		</fieldset>
		<label class="etichetta">
			Titolo<input class="campo" name="titolo" bind:value={titolo} required autocomplete="off" />
		</label>
		<div class="mt-4 grid grid-cols-2 gap-3">
			<label class="etichetta">
				Data<input class="campo" type="date" name="data" bind:value={dataProva} required />
			</label>
			<label class="etichetta">
				Quadrimestre
				<select class="campo" name="quadrimestre" bind:value={quadrimestre}>
					<option value={1}>Primo</option>
					<option value={2}>Secondo</option>
				</select>
			</label>
		</div>
		<div class="mt-6 flex justify-end gap-2">
			<button type="button" class="secondario" onclick={() => (aperta = false)}>Annulla</button>
			<button class="primario">{inModifica ? 'Salva' : 'Aggiungi'}</button>
		</div>
	</form>
	{#if inModifica}
		<form
			method="POST"
			action="?/eliminaProva"
			class="mt-6 border-t border-riga pt-4"
			{@attach enhance(
				invia({
					errore: (t) => (errore = t),
					fatto: () => (aperta = false),
					conferma: `Eliminare "${inModifica.titolo}"${votiInProva ? ` con ${votiInProva === 1 ? 'il suo voto' : `i suoi ${votiInProva} voti`}` : ''}? Non si può annullare.`
				})
			)}
		>
			<input type="hidden" name="id" value={inModifica.id} />
			<button class="-ml-4 secondario text-rosso">Elimina prova</button>
		</form>
	{/if}
</Finestra>
