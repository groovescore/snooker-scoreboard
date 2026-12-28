<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { SaveGameId } from './SaveGame.svelte.ts';
  import * as timeutil from './time-util.ts';

  interface Props {
    saved_games: SaveGameId[];
    on_load_game: (save_game: SaveGameId) => void;
  }

  let { saved_games, on_load_game }: Props = $props();
  const saves: SaveGameId[] = $derived(saved_games.filter((save: SaveGameId) => save.status !== 'empty'));
</script>

<div class='saves'>
  {#each saves as save (save.slot)}
    <button disabled={save.status !== 'ready'} onclick={() => on_load_game(save)}>
      <span>
	{#if save.status === 'ready'}
	  <strong>{save.player_names[0]} vs {save.player_names[1]}</strong>
	  {#if save.incomplete}
	    <span class='warning'>Incomplete history</span>
	  {/if}
	{:else if save.status === 'newer'}
	  <strong>Needs newer app</strong>
	  <span>Version {save.app_version}</span>
	{:else}
	  <strong>Cannot read save</strong>
	{/if}
	{#if save.modified_at}
	  <span>Modified {timeutil.format_date(save.modified_at)} {timeutil.format_time(save.modified_at)}</span>
	{/if}
      </span>
      {#if save.status === 'ready'}
	<svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' fill='none' aria-hidden='true'>
	  <path d='M9 6l6 6-6 6' />
	</svg>
      {/if}
    </button>
  {:else}
    <p>No saved games yet.</p>
  {/each}
</div>

<style>
  .saves {
    width: var(--content-width);
    margin: auto;
    display: grid;
    gap: 14px;
  }

  button, p {
    margin: 0;
    padding: clamp(18px, 3vw, 32px);
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    text-align: left;
    color: inherit;
    font: inherit;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  button:disabled {
    color: #516d66;
    cursor: not-allowed;
  }

  button:enabled:hover {
    border-color: var(--accent);
  }

  button:focus-visible {
    outline: 3px solid #347aca;
    outline-offset: 3px;
  }

  span span {
    display: block;
    color: #516d66;
  }

  .warning {
    color: #904700;
    font-weight: 600;
  }

  svg {
    flex: none;
    width: 1.3em;
    color: var(--accent);
  }
</style>
