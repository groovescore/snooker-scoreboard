// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2022 Jani Nikula <jani@nikula.org>

import type { Settings } from './Settings.ts';

// Meh, augment types to avoid type errors
declare global {
  interface Document {
    webkitFullscreenElement?: Element;
    msFullscreenElement?: Element;
    webkitExitFullscreen?: () => Promise<void>;
    msExitFullscreen?: () => Promise<void>;
  }

  interface Element {
    webkitRequestFullscreen?: () => Promise<void>;
    msRequestFullscreen?: () => Promise<void>;
  }
}

export class Fullscreen {
  private _elem: Element;
  private readonly settings: Settings;

  constructor(elem: Element, settings: Settings) {
    this._elem = elem;
    this.settings = settings;
  }

  private _enabled(): boolean {
    if (document.fullscreenElement)
      return true;

    if (document.webkitFullscreenElement)
      return true;

    if (document.msFullscreenElement)
      return true;

    return false;
  }

  private async _set(enable: boolean): Promise<void> {
    try {
      if (enable) {
        const request: Element['requestFullscreen'] = this._elem.requestFullscreen ??
          this._elem.webkitRequestFullscreen ?? this._elem.msRequestFullscreen;
        await request?.call(this._elem);
      } else {
        const exit: Document['exitFullscreen'] = document.exitFullscreen ??
          document.webkitExitFullscreen ?? document.msExitFullscreen;
        await exit?.call(document);
      }
    } catch {
      // The browser may deny fullscreen even during a user interaction.
    }
  }

  load(): void {
    const enable: boolean | undefined = this.settings.fullscreen;
    if (enable !== undefined && enable !== this._enabled())
      void this._set(enable);
  }

  toggle(): void {
    const enable: boolean = !this._enabled();

    void this._set(enable);
    this.settings.fullscreen = enable;
  }
}
