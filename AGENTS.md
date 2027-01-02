<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->

# Working on Groovescore

Groovescore is a two-player snooker scoreboard. The scoreboard and
Groovescore Live viewer use TypeScript and Svelte 5. The optional
WebSocket relay in `relay/` uses Python 3.13 or newer.

## Architecture

- Keep scoring rules in `src/lib/State.ts`, independent of the UI.
- Route game actions through `src/lib/Game.svelte.ts` to preserve undo,
  redo and persistence semantics.
- Keep browser storage access for saved games in `src/lib/SaveGame.svelte.ts`.
- Keep scoring and persistence local to the browser, independent of the
  relay. Publish only when sharing is enabled. Build public score snapshots
  in `src/lib/live-score.ts`; never send saved games or undo history.
- Keep the TypeScript and Python protocol validators in sync. Never expose
  publishing tokens in viewing links or logs.
- Keep the hosted relay on `main` compatible with released scoreboards
  and viewers. All builds share the same relay.

See the [developer documentation](docs/developers/index.rst):

- [Architecture](docs/developers/architecture.rst) - adding actions and deciding where
  settings belong.
- [Game state](docs/developers/game-state.rst) - scoring, frame boundaries and undo.
- [Save format](docs/developers/save-format.rst) - compatibility, migration and recovery.
- [Relay](docs/developers/relay.rst) - self-hosting and subscriber protocol.
- [Testing](docs/developers/testing.rst) - application and relay tests.
- [Deployment](docs/developers/deployment.rst) - release selection and public URLs.

## Code conventions

- Follow the surrounding code. Use `snake_case` for functions and variables,
  `PascalCase` for classes and types, and explicit TypeScript annotations for
  parameters, return types and local variables.
- In TypeScript, prefer string literal unions for finite sets of states
  and `===` and `!==` for comparisons.
- Treat parsed save data as `unknown` until validated. Preserve the ability
  to load released saves and protect recognizable newer formats.
- Prefer the existing toolchain. Discuss new runtime dependencies first.
- Keep files REUSE compliant. Include `SPDX-License-Identifier` and
  `SPDX-FileCopyrightText` headers. Omit years from project copyright
  headers, but retain years in third-party notices. Use `REUSE.toml`
  for files that cannot contain comments.

## Verification

- Include regression tests for bug fixes.
- Run `make check`, `make test` and `make build` for application changes.
  Check UI changes in a browser when possible.
- For relay changes, run `python -m unittest discover -s tests` from
  `relay/` with an editable install. For protocol changes, run both the
  application and relay tests and check sharing with the local relay.
- Run `make html` for Sphinx documentation changes.
- Run `make reuse` to check copyright and licensing metadata.

## Commits

- Keep each commit focused on one logical change.
- Use a concise, imperative `area: subject` describing what changes.
- Leave a blank line, then explain why in a short body.
- Wrap prose at 72 columns without indenting continuation lines. Leave URLs,
  commands and other verbatim text intact.
- Use ASCII in commit messages, except where needed to preserve names or
  verbatim text. Use straight quotes and hyphens, not smart quotes or
  en or em dashes.
