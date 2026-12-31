<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { onMount } from 'svelte';
  import About from '../lib/About.svelte';
  import AppShell, { viewer_pages, type ViewerPage } from '../lib/AppShell.svelte';
  import { normalize_code } from '../lib/live-protocol.ts';
  import type { LiveHighlight } from '../lib/live-protocol.ts';
  import { overlay_options, relay_url, type OverlayOptions } from '../lib/live-url.ts';
  import LiveScore from './LiveScore.svelte';
  import Overlay from './Overlay.svelte';
  import Recent from './Recent.svelte';
  import Settings from './Settings.svelte';
  import Spectator from './Spectator.svelte';
  import { RecentSessions } from './RecentSessions.svelte.ts';
  import { type SettingsGroup, ViewerSettings } from './ViewerSettings.svelte.ts';
  import { Viewing } from './Viewing.svelte.ts';
  import './viewer.css';

  // OBS sources are configured entirely by URL, never by browser storage.
  const overlay: OverlayOptions | undefined = overlay_options(location.search);
  const recent: RecentSessions | undefined = overlay ? undefined : new RecentSessions(relay_url);
  const settings: ViewerSettings | undefined = overlay ? undefined : new ViewerSettings();
  let renderer: ReturnType<typeof Overlay> | undefined = $state();
  const viewing: Viewing = new Viewing(relay_url, recent, (message: LiveHighlight) => renderer?.highlight(message));
  let page: ViewerPage = $state('watch');
  let input: string = $state('');
  let configuring: SettingsGroup | undefined = $state();
  let watching: boolean = $state(false);

  async function fullscreen(enable: boolean): Promise<void> {
    try {
      if (enable && !document.fullscreenElement)
        await document.documentElement.requestFullscreen?.();
      else if (!enable && document.fullscreenElement)
        await document.exitFullscreen();
    } catch {
      // Browsers may deny fullscreen even during a user interaction.
    }
  }

  function watch(): void {
    watching = true;
    window.scrollTo(0, 0);
    if (settings.fullscreen)
      void fullscreen(true);
  }

  function menu(): void {
    watching = false;
    void fullscreen(false);
  }

  function navigate(next: ViewerPage): void {
    page = next;
    configuring = undefined;
    window.scrollTo(0, 0);
  }

  function configure(group: SettingsGroup): void {
    navigate('settings');
    configuring = group;
  }

  function show(code: string): void {
    input = code;
    if (location.hash !== `#${code}`)
      history.pushState(null, '', `#${code}`);
    viewing.show(code);
    watch();
  }

  function read_code(): void {
    input = location.hash.slice(1);
    const code: string | undefined = normalize_code(input);
    if (!code) {
      viewing.close();
      if (watching)
        menu();
      navigate('watch');
      return;
    }
    if (code !== input)
      history.replaceState(null, '', `#${code}`);
    input = code;
    viewing.show(code);
    // Direct links have no user gesture for fullscreen.
    watching = !overlay;
  }

  onMount(() => {
    read_code();
    return () => viewing.close();
  });
</script>

<svelte:window onhashchange={read_code} />

{#if overlay}
  {#if viewing.code}
    {#key viewing.code}
      <Overlay bind:this={renderer} options={overlay} score={viewing.last?.score} title={viewing.last?.title}
	       live={viewing.state?.type === 'score'} />
    {/key}
  {/if}
{:else if watching}
  <Spectator {viewing} auto_hide={settings.auto_hide} on_menu={menu} on_fullscreen={fullscreen} />
{:else}
  <AppShell viewer pages={viewer_pages} {page} on_navigate={navigate}
	    on_resume={viewing.active ? () => show(viewing.code) : viewing.last ? watch : undefined}>
    {#if page === 'watch'}
      <LiveScore bind:input {settings} {recent} {show} {configure} />
    {:else if page === 'recent'}
      <Recent {settings} {recent} {show} />
    {:else if page === 'settings'}
      <Settings {settings} {configuring} on_back={() => navigate('watch')} />
    {:else}
      <About viewer />
    {/if}
  </AppShell>
{/if}
