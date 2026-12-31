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

<style>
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
