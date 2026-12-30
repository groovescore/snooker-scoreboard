<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->
<script lang='ts'>
  import { generate } from 'lean-qr';
  import type { LiveStatus } from './LiveConnection.ts';
  import type { LiveSharing } from './LiveSharing.svelte.ts';

  interface Props {
    sharing: LiveSharing;
    active: boolean;
  }

  let { sharing, active }: Props = $props();
  let dialog: HTMLDialogElement | undefined = $state();
  let canvas: HTMLCanvasElement | undefined = $state();
  const url: string = $derived(`https://groovescore.app/live/#${sharing.code}`);
  // Refresh on entry to Settings or a new expiry, not on every clock tick.
  const remaining: number = $derived((sharing.expires ?? 0) - Date.now());

  function duration(ms: number): string {
    const hours: number = Math.floor(ms / 3600000);
    const minutes: number = Math.floor(ms / 60000) % 60;
    const parts: string[] = [];
    if (hours > 0)
      parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
    if (minutes > 0)
      parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
    return parts.join(' ') || 'less than a minute';
  }

  function message(status: LiveStatus): string {
    switch (status.type) {
      case 'idle': return '';
      case 'connecting': return 'Connecting…';
      case 'connected': return active ? sharing.label : 'Connected — no active game';
      case 'reconnecting': return 'Connection lost — reconnecting…';
      case 'expired': return 'Viewing code expired. Turn sharing on to get a new code.';
      case 'error':
	if (status.reason === 'code_collision' || status.reason === 'invalid_token')
	  return 'Viewing code unavailable. Turn sharing on to get a new code.';
	if (status.reason === 'unsupported_version')
	  return 'Sharing failed. This version of Groovescore is no longer supported by the relay.';
	return 'Sharing failed. Turn sharing on to try again.';
    }
  }

  function show_qr(): void {
    if (!canvas || !dialog)
      return;
    generate(url).toCanvas(canvas, { pad: 4 });
    dialog.showModal();
  }

  function new_code(): void {
    if (window.confirm('Get a new viewing code? Viewers will need the new code to continue following the score.'))
      sharing.publisher.enable(true);
  }
</script>

<div role='status' class={{ connected: sharing.status.type === 'connected', error: !sharing.enabled }}>
  {#if sharing.enabled}<span aria-hidden='true'>●</span>{/if}
  {message(sharing.status)}
</div>
{#if sharing.enabled && sharing.code && sharing.expires}
  <div class='details'>
    Share this link or QR code with viewers.
    <div class='address'>
      <a href={url} target='_blank' rel='noopener noreferrer'>{url}</a>
      <button class='qr' aria-label='Show QR code' title='Show QR code' onclick={show_qr}>
	<svg width='28' height='28' viewBox='0 0 24 24' stroke='currentColor' stroke-width='2'
	     stroke-linejoin='round' fill='none' aria-hidden='true'>
	  <path d='M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM5.5 6.5h2m9 0h2m-13 11h2M13 14h4v3h4m-1-4v2m-6 2v4h3m2-1h3' />
	</svg>
      </button>
    </div>
    <p class={{ error: remaining < 6 * 3600000 }}>Expires in {duration(remaining)}</p>
    <button onclick={new_code}>Get new viewing code</button>
  </div>
  <dialog bind:this={dialog} aria-labelledby='scan-title'>
    <h2 id='scan-title'>Scan to view the live score</h2>
    <canvas bind:this={canvas} aria-label='QR code for the viewing URL'></canvas>
    <p>Or enter this viewing code at<br />groovescore.app/live/</p>
    <strong>{sharing.code}</strong>
    <button onclick={() => dialog?.close()}>Close</button>
  </dialog>
{/if}

<style>
  [role='status'] {
    font-weight: 600;
    color: #895000;
  }

  [role='status']:not(:empty) {
    margin-top: 20px;
  }

  .connected, a {
    color: var(--accent);
  }

  .details {
    margin-top: 12px;
    border-top: 1px solid var(--line);
    padding-top: 12px;
  }

  .address {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 6px;
  }

  a {
    overflow-wrap: anywhere;
    text-underline-offset: 3px;
  }

  p {
    margin: 0;
    color: #516d66;
  }

  .details p {
    margin: 12px 0 20px;
  }

  .error {
    color: #a12032;
  }

  button {
    min-height: 48px;
    padding: 8px 12px;
    border: 1px solid currentColor;
    border-radius: 10px;
    font: inherit;
    font-weight: 600;
    color: var(--accent);
    background: white;
    cursor: pointer;
  }

  button:hover {
    background: #e4efea;
  }

  .qr {
    flex: none;
    width: 48px;
    padding: 8px;
    border: none;
    display: grid;
    place-items: center;
  }

  dialog {
    text-align: center;
    border: none;
    border-radius: 20px;
    color: inherit;
    padding: 24px;
  }

  dialog::backdrop {
    background: #102f2ab3;
  }

  h2 {
    margin: 0 0 12px;
    font-size: 1.15em;
  }

  canvas {
    display: block;
    width: min(340px, 65vw, 50dvh);
    image-rendering: pixelated;
    margin: auto;
  }

  strong {
    display: block;
    margin: 12px 0 20px;
    font: 700 clamp(2rem, 8vw, 3rem)/1.2 ui-monospace, monospace;
    letter-spacing: .09em;
  }
</style>
