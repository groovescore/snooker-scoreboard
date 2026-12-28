<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  let { expanded = false }: { expanded?: boolean } = $props();
</script>

<span aria-hidden='true' class={expanded ? 'expanded' : ''}>
  <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' fill='none'>
    <path d='M5 9l7 7 7-7' />
  </svg>
</span>

<style>
  span {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 52px;
    height: 100%;
    border-left: 1px solid var(--line);
    border-radius: 0 10px 10px 0;
    color: var(--accent);
    background: #eff6f2;
    pointer-events: none;
  }

  svg {
    width: 1.3em;
  }

  .expanded svg, :global(select:open) + span svg {
    transform: rotate(180deg);
  }

  :global(button:hover) > span, :global(select:hover) + span {
    background: #def4e9;
  }
</style>
