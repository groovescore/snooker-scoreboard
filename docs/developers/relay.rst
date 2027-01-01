.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Groovescore Relay
=================

|dev|

Groovescore Relay is a Python WebSocket server. Each viewing code
connects one publisher (the scoreboard) to multiple subscribers.
Spectators and streaming overlays use the same protocol.

For a scoreboard and viewer on one computer, follow the
:ref:`local setup instructions <local-sharing>`. No hosting or external
service is needed.

.. _self-hosting-relay:

Self-hosting
------------

Run a single relay process behind a reverse proxy that supports WebSockets
and terminates TLS. Publishers and subscribers must reach the same process
because the relay keeps sessions in memory. Use a TCP health check, not
an HTTP request.

With Python 3.13 or newer, install the package from ``relay/`` with
``python -m pip install .`` and start it with ``python -m grooverelay``.
Configure the service through its environment:

``GROOVERELAY_HOST`` and ``PORT``
   The listening address and port, by default ``127.0.0.1`` and ``8765``.
   Set the address to ``0.0.0.0`` if your host requires it.

``GROOVERELAY_SECRET``
   Generate a signing secret once with
   ``python -c 'import secrets; print(secrets.token_hex(32))'`` and store
   it in your host's secret manager. Keep it across deployments so
   scoreboards can resume unexpired sessions after a restart. The relay
   generates a temporary secret if you omit it on loopback.

``GROOVERELAY_PUBLISHER_ORIGINS``
   A comma-separated list of exact scoreboard origins, for example
   ``https://scores.example.org``. Omit paths and trailing slashes.
   This restricts browser publishing, not viewing. It isn't authentication:
   non-browser clients can supply their own origin.

Set both the secret and publisher origins for a hosted relay, even if
it listens on loopback behind the proxy. Outside loopback the relay
won't start without them.

**Point both applications at your relay.** Change the production URL in
``src/lib/live-url.ts`` to your ``wss://`` address before running
``npm run build``. The publisher origin is the address serving the
scoreboard, not the relay address.

Resource limits
---------------

The relay logs the effective limits at startup. Override individual
limits with positive integers in the environment.

===========================================  =======
Variable                                     Default
===========================================  =======
``GROOVERELAY_MAX_CONNECTIONS``              200
``GROOVERELAY_MAX_PENDING``                  20
``GROOVERELAY_MAX_SESSIONS``                 500
``GROOVERELAY_MAX_PUBLISHERS``               50
``GROOVERELAY_MAX_SUBSCRIBERS_PER_SESSION``  20
``GROOVERELAY_MAX_CREATIONS_PER_MINUTE``     10
``GROOVERELAY_MAX_SCORES_PER_SECOND``        5
===========================================  =======

The activity log reports current session, publisher and subscriber
counts. A stopped or disconnected publisher frees a slot, but the
session still counts until it expires 24 hours after creation. Subscribers
waiting for a publisher count towards both connection and subscriber
limits. Pending connections have ten seconds to send their first message.

The creation limit applies across the relay. The per-second limit applies
per session, separately to scores, title updates and highlights. Exceeding
it disconnects the publisher rather than dropping the update silently.

Custom viewers
--------------

Connect to ``wss://relay.groovescore.app`` or your own relay. Send one
JSON text message with the viewing code, then listen for updates::

   {"type":"subscribe","version":1,"code":"ABC123"}

For a known session the relay sends ``session_info`` followed by the
current state. For example, these are two separate messages::

   {"type":"session_info","title":"Table 3","expires":1798735320000}
   {"type":"ready"}

``expires`` is a Unix timestamp in milliseconds. A title change sends
another ``session_info`` without necessarily changing the score.

* ``waiting`` means the relay doesn't know the code yet. ``ready`` means
  the scoreboard is connected but hasn't published a score yet.
* Each ``score`` message replaces the entire previous score. Its ``score``
  field has the ``LiveScore`` shape in ``src/lib/live-score.ts``. Don't
  infer individual shots from updates: subscribers can skip intermediate
  scores and the scorekeeper can undo actions.
* ``highlight`` messages are optional, transient and never replayed.
* On ``stopped`` or ``disconnected``, the last score is no longer live.
  Stay connected to receive updates if the scoreboard resumes.
* On ``expired``, discard the subscription. For an ``error`` message,
  retry only if ``retryable`` is true. After a connection loss, reconnect
  with backoff and subscribe again.

See ``relay/tools/subscriber.py`` for a working example and the
:doc:`../relay-policy` for use of the hosted service.
