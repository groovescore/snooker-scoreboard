<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Options } from './Options.svelte.ts';
  import type { SaveGameId } from './SaveGame.svelte.ts';
  import * as timeutil from './time-util.ts';
  import { version } from '../../package.json';

  interface Props {
    options: Options;
    saved_games: SaveGameId[];
    can_new_game: boolean;
    on_new_game: () => void;
    on_load_game: (save_game: SaveGameId) => void;
  }

  let { options, saved_games, can_new_game, on_new_game, on_load_game }: Props = $props();
</script>

<div class='grid-container'>
  <div class='name-input-card middle {can_new_game ? "" : "unavailable"}' onclick={on_new_game}>
    <div class='info-card-copyright' onclick={(e) => e.stopPropagation()}><a href="https://groovescore.app">&copy; 2022-2025 Jani Nikula<br>License: AGPL 3.0 or later &#x1f517;</a></div>
    <div>GrooveScore</div>
    <div>Snooker</div>
    <div>Scoreboard</div>
    <div></div>
    <div>Version {version}</div>
    <div class='card-button'>New game</div>
  </div>
  {#each options.names as player_name (player_name.id)}
    <div class='name-input-card {player_name.id === 0 ? "left" : "right"} {options.valid_name(player_name) ? "" : "invalid"}'>
      <input class='name-input' size=22 minlength=1 maxlength=22 placeholder='enter name' bind:value='{player_name.name}'/>
      {#if player_name.id === 0}
	{#if options.num_frames > 0}
	  <div>Best of {options.num_frames} frames</div>
	{:else}
	  <div>Continuous play</div>
	{/if}
	<div><input type="range" bind:value={options.num_frames} min="-1" max="35" step="2"></div>
	<div>{options.num_reds} Reds</div>
	<div><input type="range" bind:value={options.mode} min="{options.mode_min}" max="{options.mode_max}"></div>
	{#if options.randomize}
	  <div>Randomize first to break</div>
	{:else}
	  <div>Player {options.first_to_break + 1} first to break</div>
	{/if}
	<div><input type="range" bind:value={options.first_to_break} min="0" max="2"></div>
      {:else}
	<div></div>
	<div></div>
	<div></div>
	<div></div>
	<div></div>
	<div></div>
      {/if}
    </div>
  {/each}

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
  .name-input-card {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 2fr 1fr 1fr 1fr 1fr 1fr 1fr;
  }

  .name-input {
    /* FIXME: the height is too much */
    background-color: inherit;
    border-radius: 2vmin;
    color: inherit;
    font-family: inherit;
    font-size: inherit;
    text-align: inherit;
    text-transform: inherit;
  }

  .info-card {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 1fr 1fr 1fr 1fr 1fr 1fr 1fr;
  }

  .info-card-copyright {
    font-size: 40%;
  }

  a {
    color: inherit;
    text-decoration: inherit;
  }

  .name-input-card.invalid {
    border-color: red;
  }
</style>
