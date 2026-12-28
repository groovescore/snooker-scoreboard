<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Options } from './Options.svelte.ts';
  import PlayerNameInput from './PlayerNameInput.svelte';
  import DropdownArrow from './DropdownArrow.svelte';

  interface Props {
    options: Options;
    can_new_game: boolean;
    on_new_game: () => void;
  }

  let { options, can_new_game, on_new_game }: Props = $props();
  const match_lengths: number[] = Array.from({ length: 18 }, (_, i: number) => 2 * i + 1);

  function start_game(event: SubmitEvent): void {
    event.preventDefault();
    if (can_new_game)
      on_new_game();
  }
</script>

<form onsubmit={start_game}>
  <div class='row'>
    {#each options.names as player (player.id)}
      <PlayerNameInput label={`Player ${player.id + 1}`} bind:value={player.name}
		       names={options.remembered_names} invalid={!options.valid_name(player)} />
    {/each}
  </div>

  <div class='row'>
    <fieldset>
      <legend>Reds</legend>
      <div class='segments'>
	{#each options.red_counts as count, mode (count)}
	  <label>
	    <input type='radio' name='reds' value={mode} bind:group={options.mode} />
	    <span>{count}</span>
	  </label>
	{/each}
      </div>
    </fieldset>
    <label>
      Match length
      <span class='dropdown'>
	<select bind:value={options.num_frames}>
	  <option value={-1}>Continuous play</option>
	  {#each match_lengths as frames (frames)}
	    <option value={frames}>{frames === 1 ? 'One frame' : `Best of ${frames}`}</option>
	  {/each}
	</select>
	<DropdownArrow />
      </span>
    </label>
  </div>

  <fieldset>
    <legend>First to break</legend>
    <div class='segments'>
      <label>
	<input type='radio' name='first' value={0} bind:group={options.first_to_break} />
	<span>Player 1</span>
      </label>
      <label>
	<input type='radio' name='first' value={options.RANDOM_FIRST_TO_BREAK} bind:group={options.first_to_break} />
	<span>Random</span>
      </label>
      <label>
	<input type='radio' name='first' value={1} bind:group={options.first_to_break} />
	<span>Player 2</span>
      </label>
    </div>
  </fieldset>

  <button type='submit' disabled={!can_new_game}>
    Start game
    <svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'><path d='M6 3v18l15-9z' /></svg>
  </button>
</form>

<style>
  form {
    box-sizing: border-box;
    width: var(--content-width);
    margin: auto;
    padding: clamp(16px, 3vw, 30px);
    display: grid;
    gap: 20px;
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  .row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
    gap: 16px;
  }

  label, legend {
    font-weight: 600;
  }

  .dropdown {
    display: grid;
    justify-items: end;
    margin-top: 6px;
    border: 1px solid #91a7a1;
    border-radius: 10px;
  }

  .dropdown > :global(*) {
    grid-area: 1 / 1;
  }

  select {
    appearance: none;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 50px;
    padding: 10px 58px 10px 14px;
    color: inherit;
    background: white;
    border: 0;
    border-radius: inherit;
    cursor: pointer;
    font: inherit;
    font-weight: normal;
  }

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0 0 6px;
  }

  .segments {
    display: flex;
    gap: 6px;
  }

  .segments label {
    flex: 1;
    position: relative;
    font-weight: normal;
  }

  @media (max-width: 360px) {
    .segments label {
      font-size: 1rem;
    }
  }

  input[type=radio] {
    position: absolute;
    inset: 0;
    margin: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .segments span {
    display: grid;
    place-items: center;
    min-height: 52px;
    height: 100%;
    text-align: center;
    background: #eff3f2;
    border-radius: 10px;
  }

  input:checked + span {
    color: var(--accent);
    background: #def4e9;
    box-shadow: inset 0 0 0 2px var(--accent);
    font-weight: bold;
  }

  input:focus-visible + span, select:focus-visible, button:focus-visible {
    outline: 3px solid #347aca;
    outline-offset: 3px;
  }

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 58px;
    background: var(--accent);
    color: white;
    border: 0;
    border-radius: 12px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  button svg {
    width: 1.3em;
  }

  button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }
</style>
