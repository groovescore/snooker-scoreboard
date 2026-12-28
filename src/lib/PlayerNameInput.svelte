<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { tick } from 'svelte';

  interface Props {
    label: string;
    value: string;
    names: string[];
    invalid: boolean;
  }

  const id: string = $props.id();
  let { label, value = $bindable(), names, invalid }: Props = $props();
  let picker: HTMLDivElement;
  let input: HTMLInputElement;
  let list = $state<HTMLDivElement>();
  let mode = $state<'closed' | 'browse' | 'filter'>('closed');
  let active: number = $state(-1);

  const query: string = $derived(value.trim().toUpperCase());
  const matches: string[] = $derived(mode === 'filter'
    ? names.filter((name: string) => name.toUpperCase().includes(query)) : names);
  const open: boolean = $derived(mode !== 'closed' && matches.length > 0);

  function close(): void {
    mode = 'closed';
    active = -1;
  }

  function close_outside(event: Event): void {
    if (open && !event.composedPath().includes(picker))
      close();
  }

  function choose(name: string): void {
    value = name;
    close();
  }

  function type_name(): void {
    choose('');
    input.focus();
  }

  function filter_names(): void {
    mode = 'filter';
    active = -1;
    if (list)
      list.scrollTop = 0;
  }

  async function key_down(event: KeyboardEvent): Promise<void> {
    if (event.isComposing || !names.length)
      return;

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    } else if (event.key === 'Enter' && open && event.target === input) {
      event.preventDefault();
      if (active >= 0)
        choose(matches[active]);
      else
        close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open)
        mode = 'browse';
      input.focus();
      if (event.key === 'ArrowDown')
        active = (active + 1) % matches.length;
      else
        active = active <= 0 ? matches.length - 1 : active - 1;
      await tick();
      list?.children[active]?.scrollIntoView({ block: 'nearest' });
    }
  }
</script>

<svelte:window onpointerdown={close_outside} onfocusin={close_outside} />

<div class='picker' bind:this={picker}>
  <label for={id}>{label}</label>
  <div class='entry'>
    <input {id} type='text' required maxlength='22' autocomplete='off' placeholder='Type a name'
	   bind:this={input} bind:value aria-invalid={invalid}
	   role={names.length ? 'combobox' : undefined}
	   aria-autocomplete={names.length ? 'list' : undefined}
	   aria-expanded={names.length ? open : undefined}
	   aria-controls={open ? `${id}-list` : undefined}
	   aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
	   onfocus={() => input.select()} oninput={filter_names} onkeydown={key_down} />
    {#if names.length}
      <button type='button' class='toggle' aria-label={`Remembered names for ${label}`}
	      aria-haspopup='listbox' aria-expanded={open} aria-controls={open ? `${id}-list` : undefined}
	      onclick={() => open ? close() : mode = 'browse'} onkeydown={key_down}>
	<svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' fill='none' aria-hidden='true'>
	  <path d='M5 9l7 7 7-7' />
	</svg>
      </button>
    {/if}
  </div>
  {#if open}
    <div class='popup'>
      {#if mode === 'browse'}
	<button type='button' onclick={type_name} onkeydown={key_down}>
	  <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' aria-hidden='true'>
	    <path d='M4 12h16M12 4v16' />
	  </svg>
	  Type a new name
	</button>
      {/if}
      <div class='heading' id='{id}-heading'>Remembered players</div>
      <div role='listbox' id='{id}-list' aria-labelledby='{id}-heading' bind:this={list}>
	{#each matches as name, index}
	  <button type='button' role='option' tabindex='-1' id='{id}-{index}'
		  class={active === index ? 'highlight' : ''} aria-selected={name.toUpperCase() === query}
		  onclick={() => choose(name)}>{name}</button>
	{/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
    min-width: 0;
  }

  label {
    font-weight: 600;
  }

  .entry {
    display: flex;
    margin-top: 6px;
    background: white;
    border: 1px solid #91a7a1;
    border-radius: 10px;
  }

  .entry:has([aria-invalid=true]) {
    border-color: #b31d32;
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 10px 14px;
    border: none;
    border-radius: inherit;
    color: inherit;
    font: inherit;
  }

  button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 50px;
    padding: 10px 12px;
    border: none;
    border-radius: 8px;
    background: white;
    color: var(--accent);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  input:focus-visible, button:focus-visible {
    outline: 3px solid #347aca;
    outline-offset: 2px;
  }

  .toggle {
    flex: none;
    width: 52px;
    justify-content: center;
    border-left: 1px solid var(--line);
    border-radius: 0 10px 10px 0;
    background: #eff6f2;
  }

  svg {
    width: 1.3em;
  }

  .toggle[aria-expanded=true] svg {
    transform: rotate(180deg);
  }

  .popup {
    position: absolute;
    z-index: 1;
    inset: calc(100% + 6px) 0 auto;
    padding: 5px;
    border: 1px solid #afc8be;
    border-radius: 12px;
    background: white;
    box-shadow: 0 12px 30px #132f2930;
  }

  .heading {
    margin: 6px 12px;
    color: #516d66;
  }

  [role=listbox] {
    overflow-y: auto;
    max-height: min(250px, 35dvh);
    overscroll-behavior: contain;
  }

  [role=option] {
    color: inherit;
    font-weight: normal;
    overflow-wrap: anywhere;
    text-align: left;
  }

  [aria-selected=true] {
    color: var(--accent);
    font-weight: bold;
  }

  [aria-selected=true]::after {
    content: '✓';
    margin-left: auto;
  }

  button:hover, .highlight {
    background: #def4e9;
  }
</style>
