<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2022, 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { value_to_csscolor } from './ball-colors.ts';

  interface Props {
    value: number;
    count?: number;
    active: boolean;
    on_pot: () => void;
  }

  let { value, count, active, on_pot }: Props = $props();
  const name: string = $derived(['', 'red', 'yellow', 'green', 'brown', 'blue', 'pink', 'black'][value]);
</script>

{#if count !== undefined}
  <span class='ball dim' role='img' aria-label='{name}: {count}' style:--csscolor={value_to_csscolor(value)}>
    <span class='value'>{count}</span>
  </span>
{:else}
  <button class='ball' title='Shortcut: {value}' aria-label='Pot {name}'
	  style:--csscolor={value_to_csscolor(value)} disabled={!active} onclick={on_pot}>
    <span class='value'>{value}</span>
  </button>
{/if}

<style>
  .ball {
    display: grid;
    width: 100%;
    aspect-ratio: 1;
    border: none;
    padding: 0;
    border-radius: 50%;
    background-image: radial-gradient(circle at 66% 25%, white, var(--csscolor), black);
  }

  .dim, button:disabled {
    filter: brightness(50%);
  }

  @media (hover: hover) {
    button:enabled:hover {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
  }

  .value {
    display: grid;
    place-items: center;
    text-shadow: 2px 2px 6px black;
    color: white;
    font-size: 175%;
    font-weight: 400;
    /* The highlight makes centred numbers look low. Raise them by 4% of
       the ball diameter for optical centring. */
    transform: translateY(-4%);
  }
</style>
