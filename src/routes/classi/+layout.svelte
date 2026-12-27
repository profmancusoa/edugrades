<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Errore from '#lib/componenti/Errore.svelte';
	import Finestra from '#lib/componenti/Finestra.svelte';
	import { invia } from '#lib/invia.ts';
	import { annoScolastico, MATERIE, mostraAnno, oggi } from '#lib/scuola.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let aperta = $state(false);
	let errore = $state('');
	let nome = $state('');
	let materie = $state<string[]>([]);
	const corrente = annoScolastico(oggi());

	function apri() {
		nome = errore = '';
		materie = ['Sistemi e Reti', 'TPSI'];
		aperta = true;
	}
	// GPO si fa solo in quinta: la propone da sola, ma resta modificabile.
	function proponiGpo() {
		const senza = materie.filter((m) => m !== 'GPO');
		materie = nome.trim().startsWith('5') ? [...senza, 'GPO'] : senza;
	}
</script>

<div class="mb-6 flex flex-wrap items-center gap-1.5">
	{#each data.classi as c (c.id)}
		<a
			href="/classi/{c.id}"
			aria-current={page.params.id === String(c.id) ? 'page' : undefined}
			class="rounded-[10px] px-3.5 py-2.5 text-tenue hover:bg-passa aria-[current]:bg-piano aria-[current]:font-medium aria-[current]:text-testo aria-[current]:shadow-sm"
		>
			{c.nome} <span class="text-[13px] font-normal text-tenue">{mostraAnno(c.anno)}</span>
		</a>
	{/each}
	<button class="ml-auto primario" onclick={apri}>Nuova classe</button>
</div>

{@render children()}

<Finestra titolo="Nuova classe" bind:aperta>
	<form
		method="POST"
		action="/classi?/crea"
		{@attach enhance(invia({ errore: (t) => (errore = t), fatto: () => (aperta = false) }))}
	>
		<Errore testo={errore} />
		<div class="grid grid-cols-2 gap-3">
			<label class="etichetta">
				Nome
				<!-- svelte-ignore a11y_autofocus -->
				<input
					class="campo"
					name="nome"
					bind:value={nome}
					oninput={proponiGpo}
					placeholder="4INFO"
					required
					autofocus
					autocomplete="off"
				/>
			</label>
			<label class="etichetta">
				Anno scolastico
				<select class="campo" name="anno">
					{#each [corrente - 1, corrente, corrente + 1] as a (a)}
						<option value={a} selected={a === corrente}>{mostraAnno(a)}</option>
					{/each}
				</select>
			</label>
		</div>
		<fieldset class="mt-4">
			<legend class="mb-1 etichetta">Materie</legend>
			{#each MATERIE as m (m)}
				<label class="flex items-center gap-3 py-1.5">
					<input
						type="checkbox"
						name="materie"
						value={m}
						bind:group={materie}
						class="size-[18px] accent-blu"
					/>{m}
				</label>
			{/each}
		</fieldset>
		{#if data.classi.length}
			<label class="mt-4 etichetta">
				Studenti
				<select class="campo" name="copia">
					<option value="">Li aggiungo io</option>
					{#each data.classi as c (c.id)}
						<option value={c.id}>Copia da {c.nome} {mostraAnno(c.anno)}</option>
					{/each}
				</select>
			</label>
		{/if}
		<div class="mt-6 flex justify-end gap-2">
			<button type="button" class="secondario" onclick={() => (aperta = false)}>Annulla</button>
			<button class="primario">Crea classe</button>
		</div>
	</form>
</Finestra>
