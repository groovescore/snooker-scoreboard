<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { version } from '../../package.json';

  let { viewer = false }: { viewer?: boolean } = $props();
  const project: string = 'https://github.com/groovescore/snooker-scoreboard';
  const links = [
    { label: 'Documentation', href: 'https://groovescore.app/guide/' },
    { label: 'Source code', href: project },
    { label: 'Report an issue', href: `${project}/issues` },
    { label: 'GNU AGPL 3.0 or later', href: 'https://spdx.org/licenses/AGPL-3.0-or-later.html' },
  ] as const;
</script>

<section>
  <div>
    <h2>{viewer ? 'Groovescore Live' : 'Groovescore'}</h2>
    <p>{viewer ? 'Live snooker scores' : 'Snooker scoreboard'} · Version {version}</p>
  </div>
  <div>
    {#each links as link (link.href)}
      <a href={link.href} target='_blank' rel='noopener noreferrer'>
	{link.label} <span aria-hidden='true'>↗</span>
      </a>
    {/each}
  </div>
  <p>© 2022–2026 Jani Nikula</p>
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
