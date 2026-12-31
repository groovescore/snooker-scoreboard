<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onDestroy } from 'svelte';
  import { value_to_csscolor } from '../lib/ball-colors.ts';
  import type { LiveHighlight } from '../lib/live-protocol.ts';
  import type { LiveScore } from '../lib/live-score.ts';
  import type { OverlayOptions } from '../lib/live-url.ts';
  import { Highlights } from './Highlights.svelte.ts';
  import { break_balls } from './overlay.ts';

  interface Props {
    score?: LiveScore;
    title?: string;
    options: OverlayOptions;
    live?: boolean;
  }

  let { score, title, options, live = true }: Props = $props();
  const winner: number | null = $derived(score?.match_winner ?? score?.frame_winner ?? null);
  const player: number | null = $derived(winner ?? score?.active ?? null);
  const flag: string = 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0';
  const trophy: string = 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v1a6 6 0 0 0 5 6M18 5h4v1a6 6 0 0 1-5 6M12 15v6M7 21h10';
  let interrupted: boolean = $state(false);
  const highlights: Highlights = new Highlights();
  let caption: HTMLElement;
  let measure: HTMLElement;

  export function highlight(message: LiveHighlight): void {
    if (!live || !options.highlights || !options.scoreboard_highlights)
      return;
    highlights.from_scoreboard(message, (text: string, named: boolean): boolean => {
      // Reserve the separator and at least an ellipsis for a truncated name.
      measure.classList.toggle('named', named);
      measure.textContent = named ? `· ${text}` : text;
      const fits: boolean = measure.getBoundingClientRect().width <= caption.getBoundingClientRect().width;
      measure.textContent = '';
      return fits;
    });
  }

  $effect(() => highlights.update(live ? score : undefined, options.highlights));
  onDestroy(() => highlights.clear());

  // Time the loss of live scoring, not the age of an unchanged score.
  $effect(() => {
    if (live || !score) {
      interrupted = false;
      return undefined;
    }
    const timer: ReturnType<typeof setTimeout> = setTimeout(() => interrupted = true, 60000);
    return () => clearTimeout(timer);
  });
</script>

{#snippet marker(index: number)}
  <span class='marker' aria-hidden='true'>
    {#if winner === index}
      <svg viewBox='0 0 24 24'>
	<path d={score.match_winner !== null ? trophy : flag} />
      </svg>
    {:else if player === index}
      <span class='triangle'></span>
    {/if}
  </span>
{/snippet}

{#snippet points(value: number | undefined)}
  <span class='points' style:--digits={String(value ?? 0).length}>{value}</span>
{/snippet}

<div class='overlay'>
  {#if options.wordmark}
    <div class='brand'>Groovescore <span>Live</span></div>
  {/if}
  <div class='strip'>
    <div class='score'>
      {@render marker(0)}
      <bdi class='name'>{score?.players[0].name}</bdi>
      {@render points(score?.players[0].points)}
      <span class='frames'>
	{#if score}
	  <span>{score.players[0].frames}</span>
	  <small>{score.best_of ? `(${score.best_of})` : '–'}</small>
	  <span>{score.players[1].frames}</span>
	{/if}
      </span>
      {@render points(score?.players[1].points)}
      <bdi class='name right'>{score?.players[1].name}</bdi>
      {@render marker(1)}
    </div>
    <div class='details'>
      <span class={['side', { right: player === 1 }]}>
	{#if winner !== null}
	  {score.match_winner !== null ? 'Match winner' : 'Frame winner'}
	{:else if player !== null && score.break > 0}
	  Break {score.break}
	  <span class='pots'>
	    {#each break_balls(score) as ball}
	      <span class='pot' style:--color={value_to_csscolor(ball.value)}>{ball.count ?? ''}</span>
	    {/each}
	  </span>
	{/if}
      </span>
      <span class='measure highlight' aria-hidden='true' bind:this={measure}></span>
      <bdi class='caption' bind:this={caption}>
	{#if !score}
	  Waiting for live score
	{:else if interrupted}
	  Live score updates interrupted
	{:else if score.respot_black}
	  Respotted black
	{:else if highlights.player_name}
	  <span class='highlight'><bdi>{highlights.player_name}</bdi> · {highlights.message}</span>
	{:else if highlights.message}
	  {highlights.message}
	{:else if options.title}
	  {title}
	{/if}
      </bdi>
    </div>
  </div>
</div>

<style>
  /* The browser source and the Settings preview supply the canvas size. */
  .overlay {
    container-type: inline-size;
    position: absolute;
    inset: 0;
    color: #f3faf7;
    font: 600 1rem/1 system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  .brand {
    position: absolute;
    top: 4%;
    left: 4%;
    color: #91cbb1;
    font-size: 1.65cqw;
    font-weight: 700;
    letter-spacing: -.035em;
    text-shadow: 0 1px 4px #000;
  }

  .brand span { font-weight: 500; }

  .strip {
    position: absolute;
    bottom: 4%;
    left: 11%;
    width: 78%;
    font-size: 1.65cqw;
    text-align: center;
    white-space: nowrap;
  }

  .score, .details {
    display: grid;
    align-items: center;
    height: 3.35cqw;
  }

  .score {
    grid-template-columns: 2.8cqw 1fr 5.4cqw 10.4cqw 5.4cqw 1fr 2.8cqw;
    background: #102b26;
  }

  .name, .caption, .highlight bdi {
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name { text-align: left; }
  .name.right { text-align: right; }

  .points {
    display: grid;
    place-items: center;
    height: 100%;
    background: #20453d;
    font-size: min(1.16em, 7cqw / var(--digits));
    font-weight: 750;
  }

  .frames {
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    height: 100%;
    background: #061612;
  }

  small { color: #abc6bd; font-size: .8em; }
  .marker { display: grid; place-items: center; color: #a4f6c2; }
  .triangle { border-block: .54cqw solid transparent; border-left: .8cqw solid currentColor; }
  .marker:last-child .triangle { transform: rotate(180deg); }

  svg {
    width: 1.75cqw;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }

  .details {
    background: black;
    color: white;
    font-size: .88em;
    grid-template-columns: 19.5cqw minmax(0, 1fr) 19.5cqw;
    column-gap: .5cqw;
    padding-inline: 2.8cqw;
  }

  .measure { position: absolute; visibility: hidden; width: max-content; }
  .measure:global(.named)::before { content: '…'; }
  .caption { grid-column: 2; grid-row: 1; }
  .highlight { display: flex; justify-content: center; gap: .3em; direction: ltr; }
  .side { grid-column: 1; grid-row: 1; display: flex; align-items: center; gap: .55cqw; }
  .side.right { grid-column: 3; justify-content: flex-end; }
  .pots { display: flex; gap: .08cqw; }

  .pot {
    width: 1cqw;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 66% 25%, white, var(--color) 40%, black);
    box-shadow: inset 0 0 0 .06cqw #fff6;
    display: grid;
    place-items: center;
  }

  .pot:not(:empty) {
    width: 1.42cqw;
    font-size: .91cqw;
    font-weight: 750;
    text-shadow: 0 1px 2px black, 0 0 3px black;
  }
</style>
