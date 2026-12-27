<script lang="ts">
	let { testo }: { testo: string } = $props();
</script>

{#if testo}<p role="alert" class="mb-4 font-medium text-rosso">{testo}</p>{/if}
