<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { can_remove, type SaveGameId } from './SaveGame.svelte.ts';
  import * as timeutil from './time-util.ts';

  interface Props {
    saves: SaveGameId[];
    unavailable: boolean;
    active_key: string | undefined;
    on_load_game: (save_game: SaveGameId) => void;
    on_delete_game: (save_game: SaveGameId) => boolean;
    on_delete_all: () => number;
  }

  let { saves, unavailable, active_key, on_load_game, on_delete_game, on_delete_all }: Props = $props();
  const removable: number = $derived(saves.filter((save: SaveGameId) => can_remove(save, active_key)).length);
  let failed: boolean = $state(false);
  let bulk_error: string = $state('');

  function modified(save: SaveGameId): string {
    return `${timeutil.format_date(save.modified_at)} ${timeutil.format_time(save.modified_at)}`;
  }

  function description(save: SaveGameId): string {
    return save.status === 'ready' ? `${save.player_names.join(' vs ')} (${modified(save)})` : 'this unreadable save';
  }

  function confirm_delete(save: SaveGameId): void {
    if (window.confirm(`Delete ${description(save)}? This cannot be undone.`)) {
      bulk_error = '';
      failed = !on_delete_game(save);
    }
  }

  function confirm_delete_all(): void {
    const count: number = removable;
    const active: boolean = saves.some((save: SaveGameId) => save.key === active_key);
    let message: string = `Delete ${count} saved ${count === 1 ? 'game' : 'games'}? This cannot be undone.`;
    if (active)
      message += '\nThe active game will be kept.';
    if (saves.some((save: SaveGameId) => save.status === 'newer' || save.status === 'unavailable'))
      message += '\nSaves that require a newer app or cannot be accessed will be kept.';
    if (!window.confirm(message))
      return;

    failed = false;
    const removed: number = on_delete_all();
    bulk_error = removed === count ? '' : `Could not delete all saved games. Deleted ${removed} of ${count}.`;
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
      </button>
      {#if save.key === active_key}
	<span class='active'>Active</span>
      {:else if can_remove(save, active_key)}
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
  {#if removable}
    <button class='delete-all' onclick={confirm_delete_all}>Delete all saved games</button>
  {/if}
  {#if bulk_error}
    <p role='alert'>{bulk_error}</p>
  {/if}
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

  .active {
    color: var(--accent);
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

  .delete-all {
    justify-self: center;
    min-height: 52px;
    padding: 10px 16px;
    border: 1px solid currentColor;
    border-radius: 10px;
    font-weight: 600;
  }

  .delete, .delete-all, [role=alert] {
    color: #a12032;
  }

  .delete:hover, .delete-all:hover {
    background: #fff1f2;
  }
</style>
