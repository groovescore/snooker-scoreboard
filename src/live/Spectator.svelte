<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { LiveScore } from '../lib/live-score.ts';
  import SpectatorControls from './SpectatorControls.svelte';
  import type { Viewing } from './Viewing.svelte.ts';

  interface Props {
    viewing: Viewing;
    auto_hide: boolean;
    on_menu: () => void;
    on_fullscreen: (enable: boolean) => void;
  }

  let { viewing, auto_hide, on_menu, on_fullscreen }: Props = $props();
  const score: LiveScore | undefined = $derived(viewing.last?.score);
  const title: string = $derived(viewing.last?.title ?? '');
  const winner: number | null = $derived(score?.match_winner ?? score?.frame_winner ?? null);
  const flag: string = 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0';
  const trophy: string = 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v1a6 6 0 0 0 5 6M18 5h4v1a6 6 0 0 1-5 6M12 15v6M7 21h10';
</script>

<main class={{ empty: !score }}>
  <div class='brand'>Groovescore <span>Live</span></div>
  <SpectatorControls {auto_hide} {on_menu} {on_fullscreen} />
  {#if score}
    <header>
      <h1>
	{#if title}
	  <bdi>{title}</bdi>
	{:else}
	  <bdi>{score.players[0].name}</bdi> vs <bdi>{score.players[1].name}</bdi>
	{/if}
      </h1>
      <small>
	{#if score.best_of}
	  Best of {score.best_of}
	{:else}
	  Frames played {score.players[0].frames + score.players[1].frames}
	{/if}
      </small>
    </header>
    <section aria-label='Score'>
      {#each score.players as player, index}
	<article class={{ active: winner === null && score.active === index, winner: winner === index }}>
	  <h2>
	    {#if winner === index}
	      <svg viewBox='0 0 24 24' aria-hidden='true'>
		<path d={score.match_winner !== null ? trophy : flag} />
	      </svg>
	    {/if}
	    <bdi>{player.name}</bdi>
	  </h2>
	  <strong style:--digits={String(player.points).length}>{player.points}</strong>
	  <div class='frames'>Frames <b>{player.frames}</b></div>
	</article>
      {/each}
    </section>
    <footer role='status'>
      {#if viewing.notice}
	<span class='notice'>{viewing.notice}</span>
      {:else if winner !== null}
	<span class='result'>
	  <bdi>{score.players[winner].name}</bdi> wins the {score.match_winner !== null ? 'match' : 'frame'}
	</span>
      {:else if score.respot_black}
	<span class='result'>Respotted black</span>
      {:else}
	<span>Break <b>{score.break}</b></span>
	<span>Points remaining <b>{score.points_remaining}</b></span>
      {/if}
    </footer>
  {:else}
    <div class='waiting'>
      <div class='notice' role='status'>{viewing.notice}</div>
      <div>Viewing code <b>{viewing.code}</b></div>
    </div>
  {/if}
</main>

<style>
  :global(body):has(main) { margin: 0; }

  main {
    --mint: #a4f6c2;
    --muted: #abc6bd;
    --size: clamp(44px, 6vmin, 72px);
    --inset: min(3vmin, 24px);
    box-sizing: border-box;
    min-height: 100dvh;
    padding: 3vmin;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    gap: 3vmin;
    text-align: center;
    background: #061612;
    color: #f3faf7;
    font: 550 16px/1.2 system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  .brand {
    position: fixed;
    top: var(--inset);
    left: var(--inset);
    display: flex;
    align-items: center;
    height: var(--size);
    color: #91cbb1;
    font-weight: 700;
    letter-spacing: -.035em;
    font-size: max(12px, min(1.65vw, 2.5vmin));
  }

  .brand span { font-weight: 500; margin-left: .28em; }

  header, h1, h2, footer, .result {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  header {
    flex-direction: column;
    gap: 1.2vmin;
    font-size: min(3.2vw, 5dvh);
    letter-spacing: -.02em;
  }

  h1, h2, .result {
    margin: 0;
    max-width: 100%;
    min-width: 0;
    gap: .3em;
    white-space: nowrap;
  }

  h1 { font: inherit; }
  h2 { font-size: min(3.3vw, 6dvh); letter-spacing: -.035em; }
  bdi { overflow: hidden; text-overflow: ellipsis; }
  small { color: var(--muted); font-size: max(12px, 2.7vmin); letter-spacing: 0; }

  section {
    display: grid;
    gap: 2.5vmin;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  article {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: center;
    justify-items: center;
    gap: 2vmin;
    background: #102b26;
    border: solid max(2px, .45vmin) transparent;
    border-radius: 3vmin;
    padding: 2vmin;
  }

  .active, .winner { border-color: var(--mint); }
  .active h2::before {
    content: '';
    border-block: .28em solid transparent;
    border-left: .42em solid var(--mint);
  }

  svg {
    width: 1.05em;
    flex: none;
    stroke: var(--mint);
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
    fill: none;
  }

  strong {
    font-size: min(21vw, 34dvh, 63vw / var(--digits));
    letter-spacing: -.065em;
    padding-right: .065em;
    line-height: 1;
  }

  .frames, footer { font-size: min(2.6vw, 4.6dvh); color: var(--muted); }
  b { color: white; font-size: 1.22em; margin-left: .15em; }
  footer { gap: 4vmin; min-height: 1.47em; }
  footer span:first-child b { color: var(--mint); }
  footer span + span { border-left: 1px solid #ffffff40; padding-left: 4vmin; }
  .result { color: var(--mint); font-weight: 650; }
  .notice { color: #ffca78; font-weight: 650; }

  main.empty { grid-template-rows: auto; align-content: center; }
  .waiting { display: grid; gap: 2.5vmin; color: var(--muted); font-size: max(16px, 3.3vmin); }
  .waiting .notice { font-size: clamp(22px, min(6vw, 7dvh), 96px); letter-spacing: -.025em; }
  .waiting b { letter-spacing: .08em; }

  @media (orientation: landscape) {
    header { min-height: var(--size); padding-inline: max(116px, 15vw); }
  }

  @media (orientation: portrait) {
    /* Center the board as a unit, leaving room for the controls above it. */
    main:not(.empty) {
      height: 100dvh;
      grid-template-rows: minmax(calc(var(--size) + 8px), 1fr) repeat(3, auto) 1fr;
      gap: 0;
    }

    .brand { font-size: 4vw; }
    header { grid-row: 2; font-size: 5.1vw; }
    section { grid-row: 3; margin-block: clamp(2vw, 50dvh - 50vw, 5vw); }
    footer { grid-row: 4; }
    small { font-size: 3.9vw; }
    article { gap: 4vw; padding-block: 6vw; }
    h2 { font-size: 4.7vw; }
    .frames, footer { font-size: 4.5vw; }
  }
</style>
