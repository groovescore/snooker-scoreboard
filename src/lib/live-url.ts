// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

export const relay_url: string = import.meta.env.DEV ? 'ws://127.0.0.1:8765' : 'wss://relay.groovescore.app';

export type OverlayOptions = { title: boolean, wordmark: boolean, highlights: boolean, scoreboard_highlights: boolean };

export function viewer_url(code: string, overlay?: OverlayOptions): string {
  const origin: string = import.meta.env.DEV ? location.origin : 'https://groovescore.app';
  const branch: string | undefined = import.meta.env.DEV ? undefined : import.meta.env.VITE_BRANCH;
  const url: URL = new URL(branch ? `/${encodeURIComponent(branch)}/live/` : '/live/', origin);
  if (overlay) {
    url.searchParams.set('mode', 'overlay');
    url.searchParams.set('title', overlay.title ? '1' : '0');
    url.searchParams.set('wordmark', overlay.wordmark ? '1' : '0');
    url.searchParams.set('highlights', overlay.highlights ? '1' : '0');
    url.searchParams.set('scoreboard_highlights', overlay.scoreboard_highlights ? '1' : '0');
  }
  url.hash = code;
  return url.href;
}

export function overlay_options(search: string): OverlayOptions | undefined {
  const params: URLSearchParams = new URLSearchParams(search);
  if (params.get('mode') !== 'overlay')
    return undefined;
  return {
    title: params.get('title') !== '0',
    wordmark: params.get('wordmark') !== '0',
    highlights: params.get('highlights') !== '0',
    scoreboard_highlights: params.get('scoreboard_highlights') !== '0',
  };
}
