<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import { group_voices, referee_voices, speak, voice_id, type VoiceGroup } from './Speech.ts';
  import type { GameRetention, Settings } from './Settings.ts';
  import type { LiveSharing } from './LiveSharing.svelte.ts';
  import LiveScoreSettings from './LiveScoreSettings.svelte';
  import DropdownArrow from './DropdownArrow.svelte';
  import type { Options } from './Options.svelte.ts';
  import type { Referee } from './Referee.ts';

  interface Props {
    settings: Settings;
    referee: Referee;
    sharing: LiveSharing;
    active: boolean;
    options: Options;
  }

  let { settings, options, sharing, referee, active }: Props = $props();
  let message: string = $state('');

  const speech: SpeechSynthesis | undefined = typeof SpeechSynthesisUtterance === 'undefined' ? undefined : window.speechSynthesis;
  let voices: SpeechSynthesisVoice[] = $state.raw([]);
  let selected: string = $state('');
  let voice: SpeechSynthesisVoice | undefined = $derived(voices.find((v: SpeechSynthesisVoice) => voice_id(v) === selected));
  let groups: VoiceGroup[] = $derived(group_voices(voices));
  let group: VoiceGroup | undefined = $derived(voice && groups.find((g: VoiceGroup) =>
    g.base === voice || g.variants.includes(voice)));
  let base_id: string = $derived(group ? voice_id(group.base) : selected ? 'unavailable' : '');
  let preview: symbol | undefined = $state();
  let speech_error: string = $state('');

  onMount((): void | (() => void) => {
    selected = settings.referee_voice;
    if (!speech)
      return;
    const refresh = (): void => {
      voices = referee_voices(speech.getVoices());
    };
    speech.addEventListener('voiceschanged', refresh);
    refresh();
    return () => {
      stop_preview();
      speech.removeEventListener('voiceschanged', refresh);
    };
  });

  function select_voice(id: string): void {
    stop_preview();
    selected = id;
    settings.referee_voice = id;
    referee.set_voice(id);
    speech_error = '';
  }

  function stop_preview(): void {
    if (!preview)
      return;

    preview = undefined;
    speech.cancel();
  }

  function test_voice(): void {
    if (!speech || !voice)
      return;

    // cancel() stops all speech, so don't share the browser queue with game calls.
    if (referee.busy) {
      speech_error = 'Wait for referee announcements to finish before testing.';
      return;
    }

    const sample: symbol = Symbol();
    function finish(error: string): void {
      // A cancelled sample may report an error after another one starts.
      if (preview === sample) {
        preview = undefined;
        speech_error = error;
      }
    }

    speech_error = '';
    preview = sample;
    speak(selected, 'Frame two. John to break. John, 72.',
	  () => finish(''), () => finish('Could not play the selected voice.'));
  }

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

<section>
  <h2>Audio</h2>
  <label class='voice'>
    Referee voice
    <span class='dropdown'>
      <select aria-describedby='voice-help' disabled={!voices.length && !selected}
	      bind:value={() => base_id, select_voice}>
	<option value=''>Off</option>
	{#if selected && !voice}
	  <option value='unavailable' disabled>Saved voice unavailable</option>
	{/if}
	{#each groups as { base }}
	  <option value={voice_id(base)}>{base.lang} — {base.name}</option>
	{/each}
      </select>
      <DropdownArrow />
    </span>
  </label>
  {#if group && group.variants.length}
    <label class='voice'>
      Voice variant
      <span class='dropdown'>
	<select bind:value={() => selected, select_voice}>
	  <option value={base_id}>Default</option>
	  {#each group.variants as variant}
	    <option value={voice_id(variant)}>{variant.name.slice(group.base.name.length + 1)}</option>
	  {/each}
	</select>
	<DropdownArrow />
      </span>
    </label>
  {/if}
  <button class='test' disabled={!voice && !preview} onclick={preview ? stop_preview : test_voice}>
    {preview ? 'Stop' : 'Test voice'}
  </button>
  <p id='voice-help'>The referee announces frames, running breaks and fouls during play.</p>
  <p>Available voices and their quality vary considerably by device. Test the voice on the device you plan to use for scoring.</p>
  <p role='status'>
    {#if !speech}
      Speech synthesis is not supported in this browser.
    {:else if !voices.length}
      No eligible English voices available.
    {:else if speech_error}
      {speech_error}
    {/if}
  </p>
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

  .voice, .retention {
    flex-wrap: wrap;
    margin-bottom: 12px;
  }

  .dropdown {
    display: grid;
    justify-items: end;
    border: 1px solid #91a7a1;
    border-radius: 10px;
  }

  .voice .dropdown {
    width: min(65%, 28rem);
    box-sizing: border-box;
    grid-template-columns: minmax(0, 1fr);
  }

  @media (max-width: 580px) {
    .voice .dropdown {
      width: 100%;
    }
  }

  .voice select {
    width: 100%;
    text-overflow: ellipsis;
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

  .test {
    min-width: 8em;
    color: var(--accent);
    border: 1px solid currentColor;
    margin-bottom: 12px;
  }

  .test:hover {
    background: #edf9f4;
  }

  .test:disabled, select:disabled {
    opacity: 0.6;
    cursor: default;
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
