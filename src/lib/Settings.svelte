<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { GameRetention, Settings } from './Settings.ts';
  import type { LiveSharing } from './LiveSharing.svelte.ts';
  import LiveScoreSettings from './LiveScoreSettings.svelte';
  import DropdownArrow from './DropdownArrow.svelte';
  import type { Options } from './Options.svelte.ts';

  interface Props {
    settings: Settings;
    sharing: LiveSharing;
    active: boolean;
    options: Options;
  }

  let { settings, options, sharing, active }: Props = $props();
  let message: string = $state('');

  function remember_names(enable: boolean): void {
    settings.remember_names = enable;
    options.reload();
    message = '';
  }

  function forget(name: string): void {
    message = options.forget_name(name) ? '' : 'Could not forget this name.';
  }

  function forget_all(): void {
    if (window.confirm('Forget all player names on this device? Names in saved games will not change.'))
      message = options.forget_all_names() ? 'All remembered names cleared.' : 'Could not clear all remembered names.';
  }
</script>

<section>
  <h2>Display</h2>
  <label>
    Fullscreen during play
    <input type='checkbox' checked={settings.fullscreen ?? false}
	   onchange={(event) => settings.fullscreen = event.currentTarget.checked} />
  </label>
</section>

<section id='live-score' tabindex='-1'>
  <h2>Live score</h2>
  <label>
    Share live score
    <input type='checkbox' checked={sharing.enabled} aria-describedby='sharing-help'
	   onchange={(event) => event.currentTarget.checked ? sharing.publisher.enable() : sharing.publisher.disable()} />
  </label>
  <p id='sharing-help'>Sharing makes player names, scores and the title public.</p>
  <LiveScoreSettings {settings} {sharing} {active} />
</section>

<section>
  <h2>Saved games</h2>
  <label class='retention'>
    Keep saved games
    <span class='dropdown'>
      <select aria-describedby='retention-help'
	      bind:value={() => settings.game_retention, (limit: GameRetention) => settings.game_retention = limit}>
	<option value={3}>Last 3 games</option>
	<option value={10}>Last 10 games</option>
	<option value={25}>Last 25 games</option>
	<option value='all'>All games</option>
      </select>
      <DropdownArrow />
    </span>
  </label>
  <p id='retention-help'>When you start a new game, games beyond this limit are deleted, least recently played first.</p>
</section>

<section>
  <h2>Players</h2>
  <label>
    Remember player names
    <input type='checkbox' checked={settings.remember_names}
	   onchange={(event) => remember_names(event.currentTarget.checked)} />
  </label>
  <p>Turning this off keeps previously remembered names. Saved games always include player names.</p>
  {#if options.remembered_names.length}
    <ul aria-label='Remembered player names'>
      {#each options.remembered_names as name}
	<li>
	  <span>{name}</span>
	  <button aria-label={`Forget ${name}`} onclick={() => forget(name)}>Forget</button>
	</li>
      {/each}
    </ul>
  {/if}
  <button class='forget-all' onclick={forget_all}>Forget all player names</button>
  <p role='status'>{message}</p>
</section>

<style>
  section + section {
    margin-top: 16px;
  }

  p {
    margin: 0;
    color: #516d66;
  }

  section {
    box-sizing: border-box;
    width: var(--content-width);
    margin: auto;
    padding: clamp(18px, 3vw, 32px);
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  #live-score:focus {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
  }

  h2 {
    margin: 0 0 12px;
    font-size: 1.15em;
  }

  label, li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 48px;
  }

  label {
    cursor: pointer;
  }

  .retention {
    flex-wrap: wrap;
    margin-bottom: 12px;
  }

  .dropdown {
    display: grid;
    justify-items: end;
    border: 1px solid #91a7a1;
    border-radius: 10px;
  }

  .dropdown > :global(*) {
    grid-area: 1 / 1;
  }

  select {
    appearance: none;
    min-height: 50px;
    padding: 10px 66px 10px 14px;
    background: white;
    border: 0;
    border-radius: inherit;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  select:focus-visible {
    outline: 3px solid #347aca;
    outline-offset: 3px;
  }

  ul {
    list-style: none;
    margin: 16px 0 0;
    padding: 0;
  }

  li {
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }

  button {
    flex: none;
    min-height: 48px;
    padding: 8px 12px;
    font: inherit;
    font-weight: 600;
    color: #a12032;
    background: white;
    border: 0;
    border-radius: 10px;
    cursor: pointer;
  }

  button:hover {
    background: #fff1f2;
  }

  .forget-all {
    margin-top: 16px;
    border: 1px solid currentColor;
  }

  input {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }
</style>
