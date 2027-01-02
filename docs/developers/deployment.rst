.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Deployment
==========

The **Deploy website** workflow publishes the guide and applications
together on GitHub Pages. A push to a branch or tag rebuilds the whole
site, not just the version that triggered the workflow. Names containing
``/`` are excluded.

Release selection
-----------------

The guide at ``/guide/`` always comes from ``main``. The scoreboard at
``/scoreboard/`` comes from the last tag in Git's ``version:refname``
sort order, falling back to ``main`` if there are no eligible tags.
Publishing a GitHub Release isn't required. Pushing a tag is enough if
it sorts last.

Run ``.github/deploy-matrix.py`` after fetching tags and remote branches
to see which refs will be built and where each scoreboard will appear.
Only the latest release is built. The site root redirects to the guide;
legacy release URLs redirect to the current scoreboard.

Application paths
-----------------

|dev|

Each build that includes Groovescore Live puts the viewer alongside the
scoreboard. Sharing links resolve ``../live/`` relative to the current
page, so an experimental scoreboard links to its own viewer.

* Release: ``/scoreboard/`` and ``/live/``
* Development: ``/main/scoreboard/`` and ``/main/live/``
* Other branches: ``/experimental/<branch>/scoreboard/`` and
  ``/experimental/<branch>/live/``

Vite builds the scoreboard at ``dist/index.html`` and the viewer at
``dist/live/index.html``. Moving the scoreboard into ``scoreboard/``
changes where its relative asset URLs resolve. The workflow therefore
stages ``assets/`` both inside ``scoreboard/`` and alongside ``live/``.

Different paths on the same origin don't isolate browser storage.
See the :ref:`development-version` warning before testing with real saves.

Relay deployment
----------------

Render hosts ``wss://relay.groovescore.app`` independently of GitHub Pages
and release tags. Release, development and experimental builds share this
relay. Changes on ``main`` must remain compatible with released scoreboards
and viewers.

Set the Render service's branch to ``main`` and root directory to
``relay/``. Turn off auto-deploy so that pushes don't bypass the relay
tests. Store the service's deploy hook URL in the GitHub Actions secret
``RENDER_DEPLOY_HOOK_URL``.

Leave ``PYTHON_VERSION`` unset on Render so it reads the same
``relay/.python-version`` file as the relay tests. The ``.python-version``
at the repository root controls REUSE checks and documentation builds
independently of the relay.

The **Deploy relay** workflow runs on pushes to ``main`` that change files
under ``relay/``. To redeploy without a push, select **Actions** →
**Deploy relay** → **Run workflow** and choose ``main``. Both triggers run
the relay tests before asking Render to deploy the tested commit. A
successful workflow means Render accepted the request. Check the Render
dashboard for the deployment result.

See :doc:`relay` for self-hosting instructions.
