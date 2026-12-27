<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		titolo,
		aperta = $bindable(),
		children
	}: { titolo: string; aperta: boolean; children: Snippet } = $props();

	let dialogo: HTMLDialogElement;
	const id = $props.id();

	$effect(() => {
		if (aperta && !dialogo.open) dialogo.showModal();
		else if (!aperta && dialogo.open) dialogo.close();
	});
</script>

<dialog
	bind:this={dialogo}
	aria-labelledby={id}
	onclose={() => (aperta = false)}
	class="m-auto max-h-[90dvh] w-[min(460px,94vw)] overflow-y-auto rounded-[18px] bg-piano p-6 text-testo backdrop:bg-[#0b1530]/50"
>
	<h2 {id} class="mb-4 font-titolo text-[22px] font-[650]">{titolo}</h2>
	{#if aperta}{@render children()}{/if}
</dialog>
