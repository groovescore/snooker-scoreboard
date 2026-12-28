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
</script>

<div class='grid-container'>
  {#each saved_games as save_game, index (save_game.slot) }
    <div class='info-card {save_game.status === "ready" ? "" : "unavailable"}' onclick={() => on_load_game(save_game)}>
      <div>Game save {index}</div>
      <div></div>
      {#if save_game.status === 'ready' || save_game.status === 'newer'}
	<div>Started</div>
	<div>{timeutil.format_date(save_game.timestamp)}</div>
	<div>{timeutil.format_time(save_game.timestamp)}</div>
	{#if save_game.incomplete}
	  <div class='highlight'>Incomplete history</div>
	{:else}
	  <div>{save_game.status === 'newer' ? `Version ${save_game.app_version}` : ''}</div>
	{/if}
      {:else}
	<div>{save_game.status === 'empty' ? '' : 'Cannot read save'}</div>
	<div></div>
	<div></div>
	<div></div>
      {/if}
      <div class='card-button'>{save_game.status === 'newer' ? 'Needs newer app' : 'Load game'}</div>
    </div>
  {/each}
</div>

<style>
  .info-card {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 1fr 1fr 1fr 1fr 1fr 1fr 1fr;
  }
</style>
