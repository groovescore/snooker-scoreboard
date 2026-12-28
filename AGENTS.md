<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- SPDX-FileCopyrightText: 2026 Jani Nikula <jani@nikula.org> -->

# Working on Groovescore

Groovescore is a two-player snooker scoreboard written in TypeScript and
Svelte 5. Keep scoring and persistence local to the browser.

## Before making changes

Check `git status --short` and preserve existing work. Read the relevant
[developer documentation](docs/developers.rst):

- [Architecture](docs/architecture.rst) — adding actions and deciding where
  settings belong.
- [Game state](docs/game-state.rst) — scoring, frame boundaries and undo.
- [Save format](docs/save-format.rst) — compatibility, migration and recovery.
- [Testing](docs/testing.rst) — regression tests and released save fixtures.

If a change requires a design decision outside the agreed scope, explain
the trade-offs, recommend an option and ask before implementing it.

## Code conventions

- Follow the surrounding code. Use `snake_case` for functions and variables,
  `PascalCase` for classes and types, and explicit TypeScript annotations for
  parameters, return types and local variables.
- Prefer string literal unions for finite sets of states and `===` and `!==`
  for comparisons. Don't convert unrelated code in the same patch.
- Treat parsed save data as `unknown` until validated. Preserve the ability
  to load released saves and protect recognizable newer formats.
- Prefer the existing toolchain. Discuss new runtime dependencies first.
- Include `SPDX-License-Identifier` and appropriate `SPDX-FileCopyrightText`
  headers in new source files, following nearby examples.

## Verification and commits

- For bug fixes, reproduce the failure with a regression test first.
- Run `make check`, `make test` and `make build` for application changes.
  Check UI changes in a browser when possible. Run `make html` for Sphinx
  changes. Report what you ran and what remains unverified.
- Work in small, independently testable increments. Separate preparatory
  refactoring from behavior changes. Don't leave unrelated drafts behind.
- When asked to commit, inspect the staged diff and include only the intended
  changes. Use an imperative `area: subject` and a short body explaining why.
  Ask before discarding work or rewriting history.
