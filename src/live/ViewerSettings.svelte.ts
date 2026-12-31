// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org>

import type { OverlayOptions } from '../lib/live-url.ts';

const key: string = 'groovescore-viewer-settings-v1';

export type SettingsGroup = 'spectator' | 'overlay';

export class ViewerSettings {
  fullscreen: boolean = $state(false);
  auto_hide: boolean = $state(false);
  title: boolean = $state(true);
  wordmark: boolean = $state(true);
  highlights: boolean = $state(true);
  scoreboard_highlights: boolean = $state(true);

  constructor() {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (typeof stored !== 'object' || stored === null)
        return;
      if ('fullscreen' in stored && typeof stored.fullscreen === 'boolean')
        this.fullscreen = stored.fullscreen;
      if ('auto_hide' in stored && typeof stored.auto_hide === 'boolean')
        this.auto_hide = stored.auto_hide;
      if ('title' in stored && typeof stored.title === 'boolean')
        this.title = stored.title;
      if ('wordmark' in stored && typeof stored.wordmark === 'boolean')
        this.wordmark = stored.wordmark;
      if ('highlights' in stored && typeof stored.highlights === 'boolean')
        this.highlights = stored.highlights;
      if ('scoreboard_highlights' in stored && typeof stored.scoreboard_highlights === 'boolean')
        this.scoreboard_highlights = stored.scoreboard_highlights;
    } catch {
      // The viewer also works without storage.
    }
  }

  get overlay(): OverlayOptions {
    return {
      title: this.title, wordmark: this.wordmark,
      highlights: this.highlights, scoreboard_highlights: this.scoreboard_highlights,
    };
  }

  save(): void {
    try {
      localStorage.setItem(key, JSON.stringify({
        fullscreen: this.fullscreen, auto_hide: this.auto_hide, ...this.overlay,
      }));
    } catch {
      // Use the preferences in memory for this visit.
    }
  }
}
