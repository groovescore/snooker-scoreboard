<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Settings } from './Settings.ts';

  interface Props {
    settings: Settings;
    on_remember_names_change: () => void;
  }

  let { settings, on_remember_names_change }: Props = $props();

  function remember_names(enable: boolean): void {
    settings.remember_names = enable;
    on_remember_names_change();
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

<section>
  <h2>Players</h2>
  <label>
    Remember player names
    <input type='checkbox' checked={settings.remember_names}
	   onchange={(event) => remember_names(event.currentTarget.checked)} />
  </label>
  <p>Turning this off keeps previously remembered names. Saved games always include player names.</p>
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

  h2 {
    margin: 0 0 12px;
    font-size: 1.15em;
  }

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 48px;
    cursor: pointer;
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
