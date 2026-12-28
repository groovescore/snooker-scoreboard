<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { SaveGameId } from './SaveGame.svelte.ts';
  import * as timeutil from './time-util.ts';

  interface Props {
    saves: SaveGameId[];
    unavailable: boolean;
    active_key: string | undefined;
    on_load_game: (save_game: SaveGameId) => void;
    on_delete_game: (save_game: SaveGameId) => boolean;
  }

  let { saves, unavailable, active_key, on_load_game, on_delete_game }: Props = $props();
  let failed: boolean = $state(false);

  function modified(save: SaveGameId): string {
    return `${timeutil.format_date(save.modified_at)} ${timeutil.format_time(save.modified_at)}`;
  }

  function description(save: SaveGameId): string {
    return save.status === 'ready' ? `${save.player_names.join(' vs ')} (${modified(save)})` : 'this unreadable save';
  }

  function confirm_delete(save: SaveGameId): void {
    if (window.confirm(`Delete ${description(save)}? This cannot be undone.`))
      failed = !on_delete_game(save);
  }
</script>

<div class='saves'>
  {#if failed}
    <p role='alert'>Could not delete the saved game.</p>
  {/if}
  {#each saves as save (save.key)}
    <div class='row'>
      <button class='load' disabled={save.status !== 'ready'} onclick={() => on_load_game(save)}>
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
	    <span>Modified {modified(save)}</span>
	  {/if}
	</span>
	{#if save.status === 'ready'}
	  <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' fill='none' aria-hidden='true'>
	    <path d='M9 6l6 6-6 6' />
	  </svg>
	{/if}
      </button>
      {#if save.key === active_key}
	<span class='active'>Active</span>
      {:else if save.status === 'ready' || save.status === 'corrupt'}
	<button class='delete' aria-label={`Delete ${description(save)}`} onclick={() => confirm_delete(save)}>
	  <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' stroke-linecap='round' fill='none' aria-hidden='true'>
	    <path d='M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7' />
	  </svg>
	</button>
      {/if}
    </div>
  {:else}
    <p>{unavailable ? 'Cannot access saved games' : 'No saved games yet.'}</p>
  {/each}
</div>

<style>
  .saves {
    width: var(--content-width);
    margin: auto;
    display: grid;
    gap: 14px;
  }

  .row, p {
    margin: 0;
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  .row {
    display: flex;
    align-items: center;
  }

  button {
    display: flex;
    align-items: center;
    background: none;
    border: 0;
    font: inherit;
    cursor: pointer;
  }

  .load, p {
    padding: clamp(18px, 3vw, 32px);
  }

  .load {
    flex: 1;
    min-width: 0;
    justify-content: space-between;
    gap: 12px;
    text-align: left;
    color: inherit;
    border-radius: inherit;
    overflow-wrap: anywhere;
  }

  .load:disabled {
    color: #516d66;
    cursor: not-allowed;
  }

  .row:has(.load:enabled:hover) {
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
  }

  .load svg, .active {
    color: var(--accent);
  }

  .active {
    margin-right: 12px;
    padding: 5px 10px;
    border-radius: 20px;
    background: #def4e9;
    font-weight: 600;
    font-size: .9em;
  }

  .delete {
    justify-content: center;
    width: 52px;
    height: 52px;
    margin-right: 12px;
    border-radius: 10px;
  }

  .delete, [role=alert] {
    color: #a12032;
  }

  .delete:hover {
    background: #fff1f2;
  }

  @media (max-width: 480px) {
    .load svg {
      display: none;
    }
  }
</style>
