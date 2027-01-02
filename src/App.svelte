<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import { LiveSharing } from './lib/LiveSharing.svelte.ts';
  import { Fullscreen } from './lib/Fullscreen.ts';
  import { relay_url } from './lib/live-url.ts';
  import AppShell, { scoreboard_pages, type ShellPage } from './lib/AppShell.svelte';
  import NewGame from './lib/NewGame.svelte';
  import SavedGames from './lib/SavedGames.svelte';
  import SettingsPage from './lib/Settings.svelte';
  import { Settings } from './lib/Settings.ts';
  import About from './lib/About.svelte';
  import PlayerCard from './lib/PlayerCard.svelte';
  import MatchPanel from './lib/MatchPanel.svelte';
  import ScoreControls from './lib/ScoreControls.svelte';
  import GameMenu from './lib/GameMenu.svelte';
  import Statistics from './lib/Statistics.svelte';
  import { Game } from './lib/Game.svelte.ts';
  import { Referee } from './lib/Referee.ts';
  import { Options } from './lib/Options.svelte.ts';
  import { SaveGame } from './lib/SaveGame.svelte.ts';
  import type { SaveGameId } from './lib/SaveGame.svelte.ts';

  const saveprefix: string = 'groovescore';

  const settings: Settings = new Settings(saveprefix);
  const options: Options = $state(new Options(saveprefix, 2, settings));

  const savegame: SaveGame = $state(new SaveGame(saveprefix));

  const referee: Referee = new Referee(settings.referee_voice);
  onMount(() => {
    // Start asynchronous voice discovery before the first frame.
    if (settings.referee_voice)
      window.speechSynthesis?.getVoices();
    return () => referee.flush();
  });
  const game: Game = $state(new Game(referee));
  let recent_game: SaveGameId | undefined = $state.raw(savegame.recent_game(Date.now()));
  const can_resume: boolean = $derived(game.active || recent_game !== undefined);

  const sharing: LiveSharing = new LiveSharing(relay_url, saveprefix);
  onMount(() => {
    sharing.publisher.set_title(settings.live_title);
    sharing.restore();
    return () => sharing.publisher.close();
  });

  // Observe the selected snapshot, including edits and undo/redo, independently of saves.
  $effect(() => {
    if (sharing.enabled && game.active)
      sharing.publisher.update(game.state);
  });

  const fullscreen: Fullscreen = new Fullscreen(document.documentElement, settings);

  function ui_toggle_fullscreen() {
    fullscreen.toggle();
  }

  // Hack to "live update" generic stuff once per second
  let __counter = $state(0);
  setInterval(() => {
    __counter++;
    if (sharing.enabled && game.active)
      sharing.publisher.tick(game);
  }, 1000);

  let live_update = $derived(function(thing: string): string {
    // Do something with __counter to react to changes
    let dummy = __counter;
    dummy = dummy
    return thing;
  })

  // ui pages
  type UiPage = ShellPage | 'play' | 'edit';
  let ui_page: UiPage = $state('setup');

  function is_shell_page(page: UiPage): page is ShellPage {
    return page !== 'play' && page !== 'edit';
  }

  function ui_navigate(page: ShellPage): void {
    if (page === 'saves')
      savegame.reload();
    ui_page = page;
  }

  function ui_start_play(): void {
    if (sharing.enabled)
      sharing.publisher.update(game.state, true);
    fullscreen.load();
    ui_page = 'play';
  }

  function ui_resume_game(): void {
    // Never replace in-memory progress with a potentially older autosave.
    if (!game.active && (!recent_game || !game.load(recent_game.key)))
      return;

    ui_start_play();
  }

  function ui_load_game(save_game: SaveGameId): void {
    if (save_game.status !== 'ready')
      return;

    if (!game.load(save_game.key)) {
      savegame.reload();
      return;
    }

    ui_start_play();
  }

  function ui_delete_game(save: SaveGameId): boolean {
    if (!savegame.remove(save, game.active_key))
      return false;
    if (recent_game?.key === save.key)
      recent_game = undefined;
    return true;
  }

  function ui_delete_all_games(): number {
    const removed: string[] = savegame.remove_all(game.active_key);
    if (recent_game && removed.includes(recent_game.key))
      recent_game = undefined;
    return removed.length;
  }

  function ui_new_game(): void {
    if (!options.can_new_game())
      return;

    game.new_game(options, settings.game_retention);
    options.save();
    ui_start_play();
  }

  function ui_leave_game(page: 'setup' | 'settings'): void {
    options.reload();
    savegame.reload();

    ui_page = page;
  }

  function ui_goto_play_page(): void {
    ui_page = 'play';
  }

  function ui_goto_edit_page(): void {
    ui_page = 'edit';
  }

  function ui_new_frame(): void {
    if (!game.state.can_new_frame())
      return;

    game.new_frame();

    ui_page = 'play';
  }

  // UI key events

  let ui_key_modifier: string = null;
  let ui_key_modifier_timestamp: number = 0;

  function ui_key_modifier_set(value: string): void {
    ui_key_modifier = value;
    ui_key_modifier_timestamp = Date.now();
  }

  function ui_key_modifier_get(): string {
    let age_ms: number = Date.now() - ui_key_modifier_timestamp;
    let value: string = age_ms < 1000 * 5 ? ui_key_modifier : null;

    ui_key_modifier = null;
    ui_key_modifier_timestamp = 0;

    return value;
  }

  function ui_key_down(event: KeyboardEvent) {
    // Space ends the turn even if the last scoring button still has focus.
    // Don't also activate that button on keyup.
    if (ui_page === 'play' && !show_menu && !show_stats && event.key === ' ')
      event.preventDefault();

    if (event.repeat)
      return;

    let modifier: string = ui_key_modifier_get();

    // Leave focus navigation, button activation and Escape to the dialog.
    if (show_menu || show_stats)
      return;

    if (is_shell_page(ui_page))
      return;

    if (import.meta.env.DEV)
      console.log(`key "${event.key}"`);

    if (ui_page === 'edit') {
      switch (event.key) {
	// keys specific to edit page
      case 'Escape':
	ui_goto_play_page();
	return;
	// keys accepted in both play and edit
      case 'z':
      case 'y':
      case '-':
      case '+':
	break;
	// the rest are ignored
      default:
	return;
      }
    }

    switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowRight': {
      const pid: number = event.key === 'ArrowLeft' ? 0 : 1;
      if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && game.state.can_select_player(pid)) {
	event.preventDefault();
	game.select_player(pid);
      }
      break;
    }
    case '1':
    case '2':
    case '3':
    case '4':
    case '5':
    case '6':
    case '7':
    case '8':
      let value: number = parseInt(event.key);

      if (value >= 1 && value <= 7) {
	if (modifier == 'f') {
	  if (value >= 4) {
	    if (game.state.can_commit_foul(value))
	      game.commit_foul(value);
	  }
	} else {
	  if (game.state.can_pot_ball(value))
	    game.pot_ball(value);
	}
      } else if (value == 8) {
	if (game.state.can_pot_free_ball())
	  game.pot_free_ball();
      }
      break;
    case ' ':
      if (game.state.can_end_turn())
	game.end_turn();
      break;
    case 'z':
      if (game.can_undo)
	game.undo();
      break;
    case 'y':
      if (game.can_redo)
	game.redo();
      break;
    case 'f':
      ui_key_modifier_set(event.key);
      break;
    case '+':
      if (game.state.can_plus_balls())
	game.plus_balls();
      break;
    case '-':
      if (game.state.can_minus_balls())
	game.minus_balls();
      break;
    case 'n':
      if (game.state.can_new_frame())
	game.new_frame();
      break;
    case 'm':
      ui_show_menu();
      break;
    case 's':
      ui_show_stats();
      break;
    case 'e':
      ui_goto_edit_page();
      break;
    }
  }

  let show_menu = $state(false);
  let show_stats = $state(false);

  function ui_show_menu() {
    show_menu = true;
  }

  function ui_show_stats() {
    show_stats = true;
  }

</script>

<svelte:window onkeydown={ui_key_down} />

{#if is_shell_page(ui_page)}
  <AppShell pages={scoreboard_pages} {sharing} active={game.active} page={ui_page}
	    on_navigate={ui_navigate} on_resume={can_resume ? ui_resume_game : undefined}>
    {#if ui_page === 'setup'}
      <NewGame {options} can_new_game={options.can_new_game()} on_new_game={ui_new_game} />
    {:else if ui_page === 'saves'}
      <SavedGames saves={savegame.saved_games} unavailable={savegame.unavailable} active_key={game.active_key}
		  on_load_game={ui_load_game} on_delete_game={ui_delete_game}
		  on_delete_all={ui_delete_all_games} />
    {:else if ui_page === 'settings'}
      <SettingsPage {settings} {options} {sharing} {referee} active={game.active} />
    {:else if ui_page === 'about'}
      <About />
    {/if}
  </AppShell>
{:else}
<main class="scoreboard">
  <div class='grid-container'>
    <MatchPanel {game} {sharing} editing={ui_page === 'edit'} frame_time={live_update(game.state.get_frame_time())}
		on_menu={ui_show_menu} on_continue={ui_goto_play_page} />
    {#each game.state.get_players() as player (player.pid)}
      <PlayerCard {game} {player} editing={ui_page === 'edit'} />
    {/each}
    <ScoreControls {game} editing={ui_page === 'edit'} />
  </div>

  <GameMenu bind:show={show_menu} {game} on_edit={ui_goto_edit_page} on_new_frame={ui_new_frame}
	    on_stats={ui_show_stats} on_fullscreen={ui_toggle_fullscreen} on_leave={ui_leave_game} />
  <Statistics bind:show={show_stats} state={game.state} {live_update} />
</main>
{/if}

<style>
  :global(body:has(main.scoreboard)) {
    margin: 0;
  }

  .grid-container {
    --gap: min(1.45vw, 2dvh);
    --pad: min(2vw, 2.4dvh);
    --radius: min(20px, 3vmin);
    --surface: #102b26;
    --control: #20453d;
    --ink: #f3faf7;
    --accent: #a4f6c2;
    --muted: #abc6bd;
    --line: rgb(255 255 255 / 16%);
    display: grid;
    grid-template-areas:
      'left middle right'
      'controls controls controls';
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) minmax(0, 3fr);
    grid-template-rows: minmax(0, 3fr) minmax(0, 2fr);
    gap: var(--gap);
    padding: var(--gap);
    box-sizing: border-box;
    height: 100dvh;
    background: #061612;
    color: var(--ink);
    font: 600 min(2vw, 3.2dvh)/1.1 system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .grid-container :global(.panel) {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  .scoreboard :global(.left) {
    grid-area: left;
  }

  .scoreboard :global(.middle) {
    grid-area: middle;
  }

  .scoreboard :global(.right) {
    grid-area: right;
  }

  .grid-container :global(.score-card) {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 2.6em minmax(0, 1fr) var(--status-height, 2.7em) clamp(9dvh, 44px, 14dvh);
    gap: .7dvh;
    padding-block: var(--pad);
  }

  .grid-container :global(:where(button)) {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .grid-container :global(.control) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: .5em;
    background: var(--control);
    border: 1px solid transparent;
    border-radius: calc(var(--radius) * .62);
    padding: 0;
  }

  .grid-container :global(.score-card .control svg) {
    width: 1.2em;
    color: var(--accent);
  }

  @media (hover: hover) {
    .grid-container :global(button.control:enabled:hover),
    .grid-container :global(button:hover .control) {
      border-color: var(--accent);
    }
  }

  .grid-container :global(button:focus-visible) {
    outline: 3px solid #86bfff;
    outline-offset: -3px;
  }

  .grid-container :global(button:disabled) {
    cursor: default;
  }

  .grid-container :global(.control:disabled) {
    opacity: .38;
  }
</style>
