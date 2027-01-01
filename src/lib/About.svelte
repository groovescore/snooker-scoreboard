<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { version } from '../../package.json';

  let { viewer = false }: { viewer?: boolean } = $props();
  const project: string = 'https://github.com/groovescore/snooker-scoreboard';
  const links = [
    { label: 'Privacy policy', href: 'https://groovescore.app/guide/privacy.html' },
    { label: 'Documentation', href: 'https://groovescore.app/guide/' },
    { label: 'Contact', href: 'https://groovescore.app/guide/contact.html' },
    { label: 'Source code', href: project },
    { label: 'License', href: 'https://groovescore.app/guide/license.html' },
  ] as const;
</script>

<section>
  <div>
    <h2>{viewer ? 'Groovescore Live' : 'Groovescore'}</h2>
    <p>{viewer ? 'Live snooker scores' : 'Snooker scoreboard'} · Version {version}</p>
  </div>
  <div>
    <p>
      Groovescore uses local storage only to provide its features.
      It uses no tracking cookies or analytics.
    </p>
    <p>
      {#if viewer}
	Groovescore Live sends the viewing code to the relay to receive scores.
	Your browser remembers recent sessions and viewer settings.
      {:else}
	Player names and match details stay in your browser unless you turn on
	live score sharing. Anyone with the viewing code can then follow the score.
      {/if}
    </p>
    {#each links as link (link.href)}
      <a href={link.href} target='_blank' rel='noopener noreferrer'>
	{link.label} <span aria-hidden='true'>↗</span>
      </a>
    {/each}
  </div>
  <p>© 2022–2027 Jani Nikula</p>
</section>

<style>
  section {
    box-sizing: border-box;
    width: var(--content-width);
    margin: auto;
    padding: clamp(18px, 3vw, 32px);
    display: grid;
    gap: 18px;
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  h2 {
    margin: 0;
    font-size: 1.15em;
  }

  p {
    margin: 0;
    color: #516d66;
  }

  p + p {
    margin-top: 0.75em;
  }

  a {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    color: var(--accent);
    border-bottom: 1px solid var(--line);
    text-decoration: none;
  }

  a:hover, a:focus-visible {
    text-decoration: underline;
  }
</style>
