<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const voci = [
		{
			nome: 'Voti',
			href: '/voti',
			icona:
				'M3.5 7a2.5 2.5 0 012.5-2.5h12A2.5 2.5 0 0120.5 7v10a2.5 2.5 0 01-2.5 2.5H6A2.5 2.5 0 013.5 17zM3.5 10h17M10 10v9.5'
		},
		{ nome: 'Andamento', href: '/andamento', icona: 'M4 17l5-6 4 3.5L20 6M15 6h5v5' },
		{ nome: 'Finali', href: '/finali', icona: 'M6 3.5h12v17H6zM9.5 12l2 2 3.5-4' },
		{
			nome: 'Classi',
			href: '/classi',
			icona:
				'M9 5a3.5 3.5 0 100 7 3.5 3.5 0 000-7M3 19.5c.4-3.5 2.8-5 6-5s5.600 1.500 6 5M16 5.500a3.300 3.300 0 010 6M18 15c1.800.7 2.800 2.200 3 4.500'
		}
	];
	const voce =
		'grid w-16 justify-items-center gap-1 rounded-xl pt-2 pb-1.5 text-[11.5px] text-tenue';

	function cambiaTema() {
		const html = document.documentElement;
		html.dataset.tema = html.dataset.tema === 'scuro' ? 'chiaro' : 'scuro';
		localStorage.setItem('tema', html.dataset.tema);
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#snippet icona(d: string)}
	<svg
		viewBox="0 0 24 24"
		class="size-[22px] fill-none stroke-current stroke-[1.7]"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path {d} />
	</svg>
{/snippet}

<div class="min-h-dvh pb-24 md:grid md:grid-cols-[104px_minmax(0,1fr)] md:pb-0">
	<nav
		aria-label="Menu principale"
		class="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-riga bg-piano p-1.5 md:sticky md:top-0 md:h-dvh md:flex-col md:items-center md:justify-start md:gap-1.5 md:border-0 md:bg-transparent md:py-5"
	>
		<div class="mb-5 hidden font-titolo text-[17px] font-[650] text-blu md:block">EduGrades</div>
		{#each voci as v (v.nome)}
			{#if v.href}
				<a
					href={v.href}
					aria-current={page.url.pathname.startsWith(v.href) ? 'page' : undefined}
					class="{voce} hover:bg-passa hover:text-testo aria-[current]:bg-blu-tenue aria-[current]:font-medium aria-[current]:text-blu"
				>
					{@render icona(v.icona)}{v.nome}
				</a>
			{:else}
				<span class="{voce} opacity-55" title="In arrivo">{@render icona(v.icona)}{v.nome}</span>
			{/if}
		{/each}
		<button onclick={cambiaTema} class="{voce} hover:bg-passa hover:text-testo md:mt-auto">
			{@render icona('M19.500 14A8 8 0 1110 4.500 6.500 6.500 0 0019.500 14z')}Tema
		</button>
	</nav>
	<main class="min-w-0 px-4 pt-5 md:pt-7 md:pr-8 md:pb-10 md:pl-3">
		<div class="mb-4 font-titolo text-[17px] font-[650] text-blu md:hidden">EduGrades</div>
		{@render children()}
	</main>
</div>
