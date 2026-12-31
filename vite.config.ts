// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Vite otherwise serves the scoreboard's index.html for /live. Redirect
// rather than rewrite so relative viewer assets resolve from /live/.
function redirect_live(server: ViteDevServer | PreviewServer): void {
  server.middlewares.use((request, response, next) => {
    const url: string = request.url ?? '';
    if (url !== '/live' && !url.startsWith('/live?'))
      return next();

    response.writeHead(302, { Location: url.replace('/live', '/live/') });
    response.end();
  });
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [svelte(), {
    name: 'redirect-live',
    configureServer: redirect_live,
    configurePreviewServer: redirect_live,
  }],
  base: './',
  build: {
    rollupOptions: { input: ['index.html', 'live/index.html'] },
  },
})
