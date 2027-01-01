.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Live score sharing
==================

|dev|

You can turn on live score sharing from the scoreboard. Spectators can
then follow your games in :doc:`viewer` on their own devices, and
broadcasters can display the score as an :doc:`overlay <overlays>`
on a video stream.

Sharing requires an internet connection. Groovescore Relay is the
service that passes live scores from the scoreboard to viewers.

.. image:: sharing.svg
   :width: 100%
   :alt: One Groovescore scoreboard sends the score through Groovescore Relay to multiple spectators and streaming overlays in Groovescore Live.

Starting a session
------------------

Turn on **Share live score** in the scoreboard's **Settings**. You can
do this during a game or set up sharing in advance. If there's no active
game, viewers can connect and wait for play to start.

Share the link or show the QR code. Both open the score directly in
Groovescore Live. Alongside the QR code, you'll find a six-character
viewing code and the address where spectators can enter it.

An optional title helps viewers identify the venue, table or event.
You can change it during play without changing the viewing code.
The scoreboard remembers the title for future sessions until you
change or clear it.

**Treat the live score as public.** Anyone with the viewing code can
see the player names, title and score, and can pass the code on to
others. See the :doc:`../privacy` and :doc:`../relay-policy`.

Sharing across matches
----------------------

Think of live score sharing as sharing a table rather than a single
match. This lets spectators follow consecutive matches and broadcasters
keep the same streaming overlay throughout a session.

**The viewing code belongs to the sharing session, not to a game.**
Ending a match doesn't stop sharing. If you start a new game or load
a saved one, everyone following the same code sees that game instead.

Turn off **Share live score** to stop sending updates. Turning it back
on before the code expires normally reuses the same code. If you want
a different audience, choose **Get new viewing code** before starting
or loading the next game. Viewers will need the new link or code, and
broadcasters will need to update their overlay URLs.

Viewing codes expire 24 hours after the session starts. Starting a new
game or reconnecting doesn't extend that time. You can check the time
remaining in **Settings**. If the code expires during play, turn sharing
on again to get a new code.

Connection interruptions
------------------------

If the connection drops, you can keep scoring offline as usual. The
scoreboard reconnects automatically and sends viewers the latest score.

Closing the scoreboard isn't the same as turning off sharing. If you
reopen it in the same browser before the code expires, it can reconnect
to the session automatically. Resume the game to share its score again.

.. toctree::
   :maxdepth: 1
   :hidden:

   viewer
   overlays
