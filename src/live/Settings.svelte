<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import type { LiveScore } from '../lib/live-score.ts';
  import Overlay from './Overlay.svelte';
  import type { SettingsGroup, ViewerSettings } from './ViewerSettings.svelte.ts';

  interface Props {
    settings: ViewerSettings;
    configuring: SettingsGroup | undefined;
    on_back: () => void;
  }

  let { settings, configuring, on_back }: Props = $props();
  let spectator: HTMLElement;
  let overlay: HTMLElement;
  let preview: HTMLDialogElement;
  const sample: LiveScore = {
    players: [{ name: 'Angry Farmer', points: 42, frames: 2 }, { name: 'Ball Run', points: 18, frames: 1 }],
    best_of: 7, active: 0, frame_winner: null, match_winner: null,
    points_remaining: 67, respot_black: false, break: 15, break_pots: [1, 7, 1, 6],
  };

  onMount(() => {
    if (configuring)
      (configuring === 'spectator' ? spectator : overlay).focus();
  });
</script>

<section class='viewer-card' bind:this={spectator} tabindex='-1'>
  <h2>Spectator</h2>
  <label>
    Fullscreen during viewing
    <input type='checkbox' checked={settings.fullscreen} onchange={(event) => {
      settings.fullscreen = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <label>
    Auto-hide controls
    <input type='checkbox' checked={settings.auto_hide} onchange={(event) => {
      settings.auto_hide = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  {#if configuring === 'spectator'}
    <button class='plain' onclick={on_back}>Back</button>
  {/if}
</section>
<section class='viewer-card' bind:this={overlay} tabindex='-1'>
  <h2>Streaming overlay</h2>
  <label>
    Show session title
    <input type='checkbox' aria-describedby='title-help' checked={settings.title} onchange={(event) => {
      settings.title = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <p id='title-help'>Display the title set by the scorekeeper, such as the venue, table or event.</p>
  <label>
    Show Groovescore Live wordmark
    <input type='checkbox' checked={settings.wordmark} onchange={(event) => {
      settings.wordmark = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <label>
    Show highlights
    <input type='checkbox' aria-describedby='highlights-help' checked={settings.highlights} onchange={(event) => {
      settings.highlights = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <p id='highlights-help'>Occasionally display information about the current frame, such as the points difference and points remaining.</p>
  <label>
    Include highlights from scoreboard
    <input type='checkbox' disabled={!settings.highlights} checked={settings.scoreboard_highlights} onchange={(event) => {
      settings.scoreboard_highlights = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <div class='actions'>
    <button class='secondary' onclick={() => preview.showModal()}>Preview overlay</button>
    {#if configuring === 'overlay'}
      <button class='plain' onclick={on_back}>Back</button>
    {/if}
  </div>
  <p>To apply changes in OBS Studio, copy a new URL and paste it into your Browser Source.</p>
  <dialog bind:this={preview} aria-labelledby='preview-title'>
    <header>
      <h2 id='preview-title'>Overlay preview</h2>
      <button class='plain' onclick={() => preview.close()}>Close</button>
    </header>
    <div class='canvas'>
      <Overlay options={settings.overlay} score={sample} title='The Double Kiss - Table 3' />
    </div>
    <p>Sample score · The checkerboard represents transparency.</p>
  </dialog>
</section>

<style>
  dialog {
    box-sizing: border-box;
    width: min(96vw, max(320px, (100dvh - 180px) * 16 / 9), 1280px);
    max-width: none;
    max-height: 96dvh;
    padding: clamp(12px, 2vmin, 24px);
    border: none;
    border-radius: 20px;
    color: inherit;
  }

  dialog::backdrop { background: #0008; }
  header { display: flex; align-items: center; justify-content: space-between; }

  .canvas {
    position: relative;
    aspect-ratio: 16 / 9;
    margin-block: 12px;
    background: conic-gradient(#394440 25%, #52605b 0 50%, #394440 0 75%, #52605b 0) 0 0 / 32px 32px;
  }

  label, .actions {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 14px;
    min-height: 50px;
  }

  label {
    justify-content: space-between;
    cursor: pointer;
  }

  .actions {
    margin: 18px 0 16px;
    flex-wrap: wrap;
  }

  input {
    flex: none;
    width: 24px;
    height: 24px;
    accent-color: var(--accent);
    margin: 0;
    cursor: pointer;
  }

  section:focus {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
  }
</style>
