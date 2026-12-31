<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { scoreboard_icon } from '../lib/AppShell.svelte';
  import { normalize_code } from '../lib/live-protocol.ts';
  import CopyUrl from './CopyUrl.svelte';
  import type { RecentSessions } from './RecentSessions.svelte.ts';
  import type { ViewerSettings } from './ViewerSettings.svelte.ts';

  interface Props {
    input: string;
    settings: ViewerSettings;
    recent: RecentSessions;
    show: (code: string) => void;
    configure: () => void;
  }

  let { input = $bindable(), settings, recent, show, configure }: Props = $props();
  const code: string | undefined = $derived(normalize_code(input.trim()));
  let editing: boolean = $state(false);
  const invalid: boolean = $derived(!!input && !code && (!editing || input.trim().length >= 6));

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    if (code)
      show(code);
  }
</script>

<section class='viewer-card'>
  <form onsubmit={submit}>
    <label for='code'>Enter a viewing code</label>
    <p id='hint'>Ask the scorekeeper for the six-character code.</p>
    <input id='code' type='text' placeholder='ABC123' autocomplete='off' autocapitalize='characters'
	   spellcheck='false' aria-invalid={invalid} aria-describedby='hint feedback'
	   bind:value={input} onfocus={() => editing = true} onblur={() => editing = false} />
    <div id='feedback' role='status'>
      {#if invalid}Enter six letters or digits. The letter U isn’t used.{/if}
    </div>
    <button class='primary' disabled={!code}>
      <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='1.8' stroke-linejoin='round'
	   stroke-linecap='round' fill='none' aria-hidden='true'><path d={scoreboard_icon} /></svg>
      Show score
    </button>
  </form>
  <div class='viewer-actions'>
    <div>
      <h2>Streaming overlay</h2>
      <p>Session title {settings.title ? 'on' : 'off'}, wordmark {settings.wordmark ? 'on' : 'off'},
        highlights {settings.highlights ? 'on' : 'off'}.</p>
    </div>
    <CopyUrl {code} {recent} overlay={settings.overlay} icon />
    <button class='plain' onclick={configure}>
      <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' aria-hidden='true'>
	<path d='M3 6h3m5 0h10M3 18h10m5 0h3M6 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M13 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0' />
      </svg>
      Configure
    </button>
  </div>
</section>

<style>
  form {
    max-width: 380px;
    margin: auto;
    padding: 10px 0;
    text-align: center;
  }

  label {
    font-weight: 700;
    font-size: 1.15em;
  }

  #hint {
    margin-top: 8px;
    text-wrap: balance;
  }

  input {
    box-sizing: border-box;
    width: 100%;
    margin-top: 24px;
    padding: 14px 0 14px .22em;
    font: 700 clamp(1.65rem, 6vw, 2.4rem)/1.2 ui-monospace, monospace;
    letter-spacing: .22em;
    text-align: center;
    text-transform: uppercase;
    color: var(--ink);
    border: 1px solid #91a7a1;
    border-radius: 10px;
  }

  input::placeholder {
    color: #91a7a1;
    font-weight: 500;
  }

  input[aria-invalid=true] {
    border-color: #a12032;
  }

  #feedback:not(:empty) {
    margin-top: 12px;
    font-size: 1rem;
    color: #a12032;
  }

  form button {
    width: 100%;
    min-height: 52px;
    margin-top: 20px;
  }

  .viewer-actions {
    margin-top: 24px;
    padding-top: 24px;
    border-top: 1px solid var(--line);
  }
</style>
