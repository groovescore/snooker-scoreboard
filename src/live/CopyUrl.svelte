<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { viewer_url, type OverlayOptions } from '../lib/live-url.ts';
  import type { RecentSessions } from './RecentSessions.svelte.ts';

  interface Props {
    code: string | undefined;
    overlay: OverlayOptions;
    recent: RecentSessions;
    icon?: boolean;
  }

  let { code, overlay, recent, icon = false }: Props = $props();
  const url: string = $derived(code ? viewer_url(code, overlay) : '');
  let copied: string = $state('');
  let manual: string = $state('');

  async function copy(): Promise<void> {
    const value: string = code;
    const link: string = url;
    if (!value)
      return;
    try {
      await navigator.clipboard.writeText(link);
      copied = link;
      manual = '';
      recent.remember(value);
    } catch {
      manual = link;
    }
  }
</script>

<button class='secondary' disabled={!code} onclick={copy}>
  {#if icon}
    <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linejoin='round' aria-hidden='true'>
      <rect x='8' y='8' width='13' height='13' rx='2' /><path d='M15 5V3H3v12h2' />
    </svg>
  {/if}
  Copy overlay URL
</button>
{#if url && (manual === url || copied === url)}
  <div class='result' role='status'>
    {manual === url ? 'Select and copy the URL below for your Browser Source in OBS Studio.' : 'Copied. Paste this URL into a Browser Source in OBS Studio.'}
    <code oncopy={() => recent.remember(code)}>{url}</code>
  </div>
{/if}

<style>
  .result {
    order: 1;
    grid-column: 1 / -1;
    contain: inline-size;
    padding: 14px;
    border-radius: 10px;
    background: #eef7f3;
    color: #516d66;
    overflow-wrap: anywhere;
    font-size: .9em;
  }

  code {
    display: block;
    margin-top: 5px;
    color: var(--ink);
    user-select: all;
  }
</style>
