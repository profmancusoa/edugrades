<script lang="ts">
	import { page } from '$app/state';
</script>

<h1 class="mb-2 font-titolo text-3xl font-[650]">
	{page.status === 404 ? 'Pagina non trovata' : 'Qualcosa non ha funzionato'}
</h1>
<p class="mb-5 text-tenue">
	{page.status === 404 ? 'Forse è stata eliminata.' : 'Ricarica la pagina e riprova.'}
</p>
<a href="/classi" class="inline-block primario">Vai alle classi</a>
