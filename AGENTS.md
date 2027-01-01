<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org> -->

# Working on Groovescore

Groovescore is a two-player snooker scoreboard written in TypeScript and
Svelte 5. Keep scoring and persistence local to the browser.

## Architecture

- Keep scoring rules in `src/lib/State.ts`, independent of the UI.
- Route game actions through `src/lib/Game.svelte.ts` to preserve undo,
  redo and persistence semantics.
- Keep browser storage access for saved games in `src/lib/SaveGame.svelte.ts`.

## Code conventions

- Follow the surrounding code. Use `snake_case` for functions and variables,
  `PascalCase` for classes and types, and explicit TypeScript annotations for
  parameters, return types and local variables.
- Prefer string literal unions for finite sets of states and `===` and `!==`
  for comparisons.
- Treat parsed save data as `unknown` until validated. Preserve the ability
  to load released saves.
- Prefer the existing toolchain. Discuss new runtime dependencies first.
- Include `SPDX-License-Identifier` and appropriate `SPDX-FileCopyrightText`
  headers in new source files, following nearby examples.

## Verification

- Include regression tests for bug fixes.
- Run `make check`, `make test` and `make build` for application changes.
  Check UI changes in a browser when possible.
- Run `make html` for Sphinx documentation changes.

## Commits

- Keep each commit focused on one logical change.
- Use a concise, imperative `area: subject` describing what changes.
- Leave a blank line, then explain why in a short body.
- Wrap prose at 72 columns without indenting continuation lines. Leave URLs,
  commands and other verbatim text intact.
- Use ASCII in commit messages, except where needed to preserve names or
  verbatim text. Use straight quotes and hyphens, not smart quotes or
  en or em dashes.
