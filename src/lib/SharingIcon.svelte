<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  let { size = '1.3em' }: { size?: string } = $props();
</script>

<svg width={size} height={size} viewBox='0 0 24 24' stroke='currentColor' stroke-width='2'
     stroke-linecap='round' fill='none' aria-hidden='true'>
  <circle cx='12' cy='12' r='2' fill='currentColor' />
  <path d='M7.76 7.76a6 6 0 0 0 0 8.48M16.24 7.76a6 6 0 0 1 0 8.48M4.93 4.93a10 10 0 0 0 0 14.14M19.07 4.93a10 10 0 0 1 0 14.14' />
</svg>
