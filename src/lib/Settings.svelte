<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import type { Fullscreen } from './Fullscreen.ts';

  interface Props {
    fullscreen: Fullscreen;
  }

  let { fullscreen }: Props = $props();
</script>

<section>
  <h2>Display</h2>
  <label>
    Fullscreen during play
    <input type='checkbox' checked={fullscreen.preference ?? false}
	   onchange={(event) => fullscreen.preference = event.currentTarget.checked} />
  </label>
</section>

<style>
  section {
    box-sizing: border-box;
    width: var(--content-width);
    margin: auto;
    padding: clamp(18px, 3vw, 32px);
    background: white;
    border: 1px solid var(--line);
    border-radius: 20px;
  }

  h2 {
    margin: 0 0 12px;
    font-size: 1.15em;
  }

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 48px;
    cursor: pointer;
  }

  input {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }
</style>
