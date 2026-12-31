<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import type { ViewerSettings } from './ViewerSettings.svelte.ts';

  interface Props {
    settings: ViewerSettings;
    on_back?: () => void;
  }

  let { settings, on_back }: Props = $props();
  let overlay: HTMLElement;

  onMount(() => {
    if (on_back)
      overlay.focus();
  });
</script>

<section class='viewer-card'>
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
</section>
<section class='viewer-card' bind:this={overlay} tabindex='-1'>
  <h2>OBS overlay</h2>
  <label>
    Show session title
    <input type='checkbox' checked={settings.title} onchange={(event) => {
      settings.title = event.currentTarget.checked;
      settings.save();
    }} />
  </label>
  <div class='actions'>
    <button class='secondary' disabled>Preview overlay</button>
    {#if on_back}
      <button class='plain' onclick={on_back}>Back to Live score</button>
    {/if}
  </div>
  <p>To apply changes in OBS, copy a new URL and paste it into your Browser Source.</p>
</section>

<style>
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
