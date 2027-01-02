.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Privacy policy
==============

You don't need an account to use Groovescore. Groovescore doesn't use
analytics services.

Groovescore uses your browser's local storage only to provide its
features, such as saving games and remembering your preferences. It
doesn't use local storage or cookies for tracking or advertising.

Scoreboard
----------

By default, player names, match details and settings stay in your
browser, even when you're connected to the internet. The scoreboard
saves recent games, including their full scoring history, so you can
resume them later.

Closing the tab doesn't normally erase this data. If you use a shared
device, such as a tablet at your club, anyone using the same browser
profile can see the names and open saved games. See
:ref:`how to clear your browser data <clear-browser-data>`.

Live score sharing
------------------

|dev|

The scoreboard can share your score with spectators as you play.
Sharing is off by default.

If you turn on **Share live score** in Settings, viewers can see player
names, the optional session title, scores, whose turn it is, the current
break and highlights such as frame time and the time since a player's
last pot.

**Treat the live score as public.** Anyone with the link, QR code or
viewing code can follow the score and share it with others. Use nicknames
and leave personal information out of the title if you don't want to
identify the players.

Sharing applies to any game you start or resume while it's on. The
browser remembers the session and can reconnect when you reopen the
scoreboard. Turn off **Share live score** to stop sharing. Turning it
back on can reuse the same code. If you want a different audience,
choose **Get new viewing code** before starting the next game.

Stopping sharing doesn't clear the list of recent sessions on viewers'
devices or delete any recordings they may have made.

Groovescore Live
----------------

|dev|

Groovescore Live is the viewer for live scores. When you follow a match,
the viewer sends the viewing code to :ref:`groovescore-relay`. Your
browser remembers recent viewing codes, session titles and viewer
settings.

To remove recent sessions and viewer settings, see
:ref:`how to clear your browser data <clear-browser-data>`. Links to
live scores may still appear in your browser history.

.. _groovescore-relay:

Groovescore Relay
-----------------

|dev|

Groovescore Relay is the service that passes live scores from the
scoreboard to viewers. On **groovescore.app**, the connections from the
scoreboard and each viewer to the relay are encrypted.

The relay can see the IP addresses of connecting devices. It doesn't
share the scoreboard's IP address with viewers or viewers' IP addresses
with the scoreboard or other viewers.

The relay receives player names, the optional session title and live
match updates, not your saved games or full scoring history. It keeps
the latest score in memory only while the scoreboard is connected.

The session expires 24 hours after it starts. Until then, the relay can
keep the title and viewing code even if you stop sharing.

The relay application logs connection counts. It doesn't log scores,
viewing codes or the secret the scoreboard uses to resume sharing.

Groovescore Relay is hosted by Render_. As the hosting provider, Render
can see your IP address, connection details and the information sent
through the relay. Render may keep its own logs independently of the
relay application.

.. _Render: https://render.com/

Documentation and website hosting
---------------------------------

The scoreboard, viewer and documentation are hosted by GitHub_ through
GitHub Pages. When you visit the site, GitHub logs your IP address for
security purposes. See `GitHub Pages data collection`_ for details.

.. _GitHub: https://github.com/
.. _GitHub Pages data collection: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection

The scoreboard doesn't send your saved games or scores to GitHub. Live
scores are shared directly through Groovescore Relay.

This guide remembers your choice of light or dark mode in your browser.

.. _clear-browser-data:

How to clear your browser data
------------------------------

Close Groovescore and clear site data for **groovescore.app** in your
browser settings. This removes saved games, recent sessions and
preferences from that browser profile. Groovescore has no backup to
restore them from.

Questions?
----------

If you have questions or concerns about privacy, please
:doc:`contact us by email <contact>`.
