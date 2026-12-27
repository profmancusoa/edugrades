<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Errore from '#lib/componenti/Errore.svelte';
	import { invia } from '#lib/invia.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let errore = $derived(form?.errore ?? '');
	const da = $derived(encodeURIComponent(page.url.searchParams.get('da') ?? '/'));
</script>

<svelte:head><title>EduGrades</title></svelte:head>

<main class="grid min-h-dvh place-items-center p-4">
	<form
		method="POST"
		action="?da={da}&/entra"
		class="w-full max-w-sm rounded-[18px] bg-piano p-7 shadow-sm"
		{@attach enhance(invia({ errore: (t) => (errore = t) }))}
	>
		<img src="/icona-192.png" alt="" width="72" height="72" class="mb-4" />
		<h1 class="mb-1 font-titolo text-[28px] font-[650] tracking-tight text-blu">EduGrades</h1>
		<p class="mb-5 text-tenue">
			{data.nuova
				? 'Scegli la password per proteggere i voti. Almeno 8 caratteri.'
				: 'Inserisci la password per entrare.'}
		</p>
		<Errore testo={errore} />
		<label class="etichetta">
			Password
			<!-- svelte-ignore a11y_autofocus -->
			<input
				class="campo"
				type="password"
				name="password"
				autocomplete={data.nuova ? 'new-password' : 'current-password'}
				required
				autofocus
			/>
		</label>
		{#if data.nuova}
			<label class="mt-4 etichetta">
				Ripeti la password
				<input class="campo" type="password" name="conferma" autocomplete="new-password" required />
			</label>
		{/if}
		<button class="mt-6 w-full primario">{data.nuova ? 'Salva ed entra' : 'Entra'}</button>
	</form>
</main>
