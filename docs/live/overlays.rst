.. SPDX-License-Identifier: AGPL-3.0-or-later
.. SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

Streaming overlays
==================

|dev|

Groovescore Live provides a transparent score overlay for live streams
and recordings. You can use it with `OBS Studio`_ or other streaming
software that supports browser sources.

Broadcasters use the same six-character viewing code as spectators.
The scoreboard and streaming software can run on separate devices and
don't need to be on the same network.

.. _OBS Studio: https://obsproject.com/

Adding the overlay in OBS Studio
--------------------------------

You can set up the overlay as soon as the scorekeeper has enabled
sharing and given you the viewing code. The overlay displays **Waiting
for live score** until a game starts.

#. In `Groovescore Live`_, enter the viewing code and select **Copy
   overlay URL**. If you've already followed the match, you can also
   copy the overlay URL from **Recent**.
#. In OBS Studio, add a **Browser** source above the video source in
   your scene. Paste the overlay URL into the **URL** field.
#. Set the source width and height to match your canvas, for example
   1920 × 1080. The score appears near the bottom of the picture.

Use the overlay URL rather than the link from the scorekeeper. The
latter opens the full spectator display, which covers the video.

.. _Groovescore Live: https://groovescore.app/main/live/

Changing the appearance
-----------------------

In Groovescore Live, go to **Settings** and select **Preview overlay**
to see how the overlay looks with a sample score. The checkerboard
represents the video underneath. You don't need a viewing code to
preview the overlay.

**The overlay settings are part of the URL.** Changing them in
Groovescore Live doesn't affect a broadcast already in progress. To
apply your changes, copy a new overlay URL and replace the one in OBS
Studio.

If **Show session title** is on, the title comes from the scoreboard.
The scorekeeper can change it during the broadcast without you having
to update the URL.

Highlights
----------

With **Show highlights** enabled, the overlay occasionally displays
information about the frame, such as the points difference and points
remaining in a close frame. Highlights temporarily replace the session
title, if any.

**Include highlights from scoreboard** adds information that the
overlay can't calculate from the score alone, such as frame time,
average shot time and the time since a player's last pot.

A brief, discreet message promoting Groovescore may appear at most once
per frame, even if you've turned off highlights and the Groovescore Live
wordmark.

If updates stop
---------------

The overlay keeps the last score on screen during an interruption.
After a minute without a live connection it shows **Live score updates
interrupted**. A long pause in play doesn't trigger the message.
Updates resume automatically when the connection is restored.

You can keep the same overlay URL across matches as long as the viewing
code stays the same. If the code expires or the scorekeeper changes it,
get the new code and replace the overlay URL in OBS Studio.
