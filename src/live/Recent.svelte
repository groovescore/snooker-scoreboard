<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import { duration } from '../lib/time-util.ts';
  import CopyUrl from './CopyUrl.svelte';
  import type { RecentSession, RecentSessions } from './RecentSessions.svelte.ts';
  import type { ViewerSettings } from './ViewerSettings.svelte.ts';

  interface Props {
    settings: ViewerSettings;
    recent: RecentSessions;
    show: (code: string) => void;
  }

  let { settings, recent, show }: Props = $props();
  let now: number = $state(Date.now());
  const current: RecentSession[] = $derived(recent.entries.filter((item: RecentSession) =>
    item.expires === undefined || item.expires > now));
  const expired: RecentSession[] = $derived(recent.entries.filter((item: RecentSession) => item.expires <= now));

  function refresh(): void {
    now = Date.now();
    recent.prune(now);
  }

  function clear_recent(): void {
    if (window.confirm('Clear all recent sessions on this device? Live sessions will not be affected.'))
      recent.clear();
  }

  onMount(refresh);

  // Update relative times once a minute, but remove actions at expiry.
  $effect(() => {
    let next: number = now + 60000;
    for (const item of current) {
      if (item.expires !== undefined)
        next = Math.min(next, item.expires);
    }
    const timer: number = window.setTimeout(refresh, next - Date.now());
    return () => window.clearTimeout(timer);
  });
</script>

<svelte:window onfocus={refresh} />

{#snippet description(item: RecentSession)}
  <div class='description'>
    <div>
      <h3>{item.title || item.code}</h3>
      <p>
        {#if item.title}<code>{item.code}</code> · {/if}
        {#if item.expires === undefined}
          Expiry unknown
        {:else if item.expires > now}
          Expires in {duration(item.expires - now)}
        {:else}
          Expired {duration(now - item.expires)} ago
        {/if}
      </p>
    </div>
    <button class='remove' aria-label={`Remove ${item.title || item.code} from recent sessions`}
            onclick={() => recent.remove(item)}>
      <svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='2' stroke-linecap='round' fill='none' aria-hidden='true'>
        <path d='M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7' />
      </svg>
    </button>
  </div>
{/snippet}

<section class='viewer-card'>
  <h2>Current</h2>
  {#each current as item (item.code)}
    <div class='session viewer-actions'>
      {@render description(item)}
      <button class='primary' onclick={() => show(item.code)}>Show score</button>
      <CopyUrl code={item.code} {recent} overlay={settings.overlay} />
    </div>
  {:else}
    <p>No current sessions.</p>
  {/each}
</section>
{#if expired.length}
  <section class='viewer-card expired'>
    <h2>Expired</h2>
    {#each expired as item}
      <div class='session'>{@render description(item)}</div>
    {/each}
    <p>Expired sessions stay on this device for 24 hours.</p>
  </section>
{/if}

{#if recent.entries.length}
  <button class='clear' onclick={clear_recent}>Clear recent sessions</button>
{/if}

<style>
  .description {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }

  .description .remove {
    flex: none;
    width: 52px;
    background: transparent;
    padding: 0;
  }

  .clear {
    display: block;
    margin: 16px auto 0;
    min-height: 52px;
    padding: 10px 16px;
    border: 1px solid currentColor;
    border-radius: 10px;
    background: none;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .description .remove, .clear {
    color: #a12032;
  }

  .description .remove:enabled:hover, .clear:hover {
    background: #fff1f2;
  }

  section {
    --heading-gap: 22px;
  }

  h3 {
    font-size: 1.05em;
    margin: 0;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  code {
    font-size: 1em;
    letter-spacing: .045em;
    font-weight: 650;
    color: var(--ink);
  }

  .session + .session {
    border-top: 1px solid var(--line);
    margin-top: 22px;
    padding-top: 22px;
  }

  .expired {
    background: #f9fbfa;
  }

  .expired h3, .expired code {
    color: #516d66;
  }

  .expired > p {
    margin-top: 20px;
  }
</style>
