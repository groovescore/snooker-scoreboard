<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Game } from './Game.svelte.ts';

  interface Props {
    game: Game;
    editing: boolean;
    frame_time: string;
    on_menu: () => void;
    on_continue: () => void;
  }

  let { game, editing, frame_time, on_menu, on_continue }: Props = $props();
</script>

<div class='score-card middle' onclick={editing ? on_continue : on_menu}>
  <div>{frame_time}</div>
  <div>Frames ({game.state.max_frames || game.state.num_frames})</div>
  <div>
    Points
    <div>(Remaining {game.state.num_points()})</div>
    {#if game.save_failed}
      <div class='highlight' role='alert'>Game not saved</div>
    {/if}
  </div>
  <div>Break</div>
  {#if !editing && game.state.respot_black}
    <div class='highlight'>re-spot black</div>
  {:else}
    <div></div>
  {/if}
  {#if editing}
    <div title='Shortcut: [ESC]' class='card-button'>Continue play</div>
  {:else}
    <div class='card-button'>Menu</div>
  {/if}
</div>
