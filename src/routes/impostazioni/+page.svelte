<script lang="ts">
	import { version } from '$app/env';
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { etichetta, indicatori, mostraDerivata, mostraNumero, mostraVoto } from '#lib/calcoli.ts';
	import Errore from '#lib/componenti/Errore.svelte';
	import { invia } from '#lib/invia.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let tema = $state('');
	onMount(() => (tema = document.documentElement.dataset.tema ?? 'chiaro'));
	function scegliTema(nuovo: string) {
		tema = document.documentElement.dataset.tema = nuovo;
		localStorage.setItem('tema', nuovo);
	}

	let erroreSoglie = $state('');
	let soglieSalvate = $state(false);
	let errorePassword = $state('');
	let passwordCambiata = $state(false);
	let moduloPassword: HTMLFormElement;
	const numero = (x: number) => String(x).replace('.', ',');

	// Gli esempi seguono il numero che si sta scrivendo, prima ancora di salvarlo.
	let varianza = $derived(numero(data.soglie.varianza));
	let derivata = $derived(numero(data.soglie.derivata));
	const leggi = (testo: string) => Number(testo.replace(',', '.')) || Infinity;
	const ESEMPI = {
		varianza: [
			[7, 7.5, 7],
			[8, 6, 7.5],
			[9, 4, 8.5]
		],
		derivata: [
			[7, 7, 6.5],
			[8, 7.5, 6.5],
			[8, 7, 5.5]
		]
	};
</script>

<svelte:head><title>Impostazioni · EduGrades</title></svelte:head>

{#snippet esempi(quale: 'varianza' | 'derivata')}
	<table class="mt-2 w-full text-left text-[13px] tabular-nums">
		<caption class="sr-only">Esempi con questa soglia</caption>
		<thead class="text-tenue">
			<tr>
				<th class="py-1 font-normal">Esempio di voti</th>
				<th class="font-normal capitalize">{quale}</th>
				<th class="font-normal">Etichetta</th>
			</tr>
		</thead>
		<tbody>
			{#each ESEMPI[quale] as voti (voti)}
				{const conti = $derived(indicatori(voti))}
				{const segno = $derived(
					etichetta(conti, {
						sufficienza: 0,
						varianza: quale === 'varianza' ? leggi(varianza) : Infinity,
						derivata: quale === 'derivata' ? leggi(derivata) : Infinity
					})
				)}
				<tr class="border-t border-riga">
					<td class="py-1.5">{voti.map(mostraVoto).join(' · ')}</td>
					<td>
						{quale === 'varianza'
							? mostraNumero(conti.varianza)
							: mostraDerivata(conti.derivata ?? 0)}
					</td>
					<td class={[segno ? 'font-medium text-ambra' : 'text-tenue']}>
						{segno?.testo ?? 'nessuna'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<h1 class="mb-5 font-titolo text-[26px] font-[650] tracking-tight">Impostazioni</h1>

<div class="grid max-w-xl gap-5">
	<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
		<h2 class="mb-3 font-titolo text-xl font-[650]">Aspetto</h2>
		<div class="flex gap-2">
			{#each ['chiaro', 'scuro'] as t (t)}
				<button
					onclick={() => scegliTema(t)}
					aria-pressed={tema === t}
					class="flex-1 rounded-[10px] border border-bordo/50 py-2.5 capitalize aria-pressed:border-blu aria-pressed:bg-blu-tenue aria-pressed:font-medium"
				>
					{t}
				</button>
			{/each}
		</div>
	</section>

	<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
		<h2 class="mb-1 font-titolo text-xl font-[650]">Soglie delle etichette</h2>
		<p class="mb-4 text-tenue">
			È il confine oltre il quale uno studente viene segnalato. Più è basso, più studenti finiscono
			in "Da seguire". Voti e medie non cambiano.
		</p>
		<form
			method="POST"
			action="?/soglie"
			oninput={() => (soglieSalvate = false)}
			{@attach enhance(
				invia({ errore: (t) => (erroreSoglie = t), fatto: () => (soglieSalvate = true) })
			)}
		>
			<Errore testo={erroreSoglie} />
			<label class="etichetta">
				Varianza: sopra questo valore è "Incostante"
				<input
					class="campo"
					name="varianza"
					inputmode="decimal"
					bind:value={varianza}
					required
					autocomplete="off"
				/>
			</label>
			{@render esempi('varianza')}
			<label class="mt-4 etichetta">
				Derivata, in punti per prova: oltre questo valore è "In calo" o "In crescita"
				<input
					class="campo"
					name="derivata"
					inputmode="decimal"
					bind:value={derivata}
					required
					autocomplete="off"
				/>
			</label>
			{@render esempi('derivata')}
			<div class="mt-5 flex items-center gap-4">
				<button class="primario">Salva soglie</button>
				<span role="status" class="text-tenue">{soglieSalvate ? 'Salvate' : ''}</span>
			</div>
		</form>
	</section>

	<section class="rounded-[18px] bg-piano p-5 shadow-sm md:p-6">
		<h2 class="mb-1 font-titolo text-xl font-[650]">Password</h2>
		<p class="mb-4 text-tenue">Cambiandola, gli altri dispositivi collegati vengono scollegati.</p>
		<form
			method="POST"
			action="?/password"
			bind:this={moduloPassword}
			oninput={() => (passwordCambiata = false)}
			{@attach enhance(
				invia({
					errore: (t) => (errorePassword = t),
					fatto: () => {
						passwordCambiata = true;
						moduloPassword.reset();
					}
				})
			)}
		>
			<Errore testo={errorePassword} />
			<label class="etichetta">
				Password attuale<input
					class="campo"
					type="password"
					name="attuale"
					autocomplete="current-password"
					required
				/>
			</label>
			<label class="mt-4 etichetta">
				Nuova password<input
					class="campo"
					type="password"
					name="nuova"
					autocomplete="new-password"
					required
				/>
			</label>
			<label class="mt-4 etichetta">
				Ripeti la nuova password<input
					class="campo"
					type="password"
					name="conferma"
					autocomplete="new-password"
					required
				/>
			</label>
			<div class="mt-5 flex items-center gap-4">
				<button class="primario">Cambia password</button>
				<span role="status" class="text-tenue">{passwordCambiata ? 'Password cambiata' : ''}</span>
			</div>
		</form>
	</section>

	<form method="POST" action="/accesso?/esci">
		<button class="w-full secondario bg-piano text-rosso shadow-sm">
			Esci da questo dispositivo
		</button>
	</form>
	<p class="text-center text-[13px] text-tenue">EduGrades {version}</p>
</div>
