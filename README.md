# Ultimate Tic-Tac-Toe

Tic-tac-toe inside tic-tac-toe, part of [SugiGames](https://net13200.github.io/SugiGames/).

Play it at **https://net13200.github.io/Ultimate-tic-tac-toe/**

## Modes

- **Vs computer**: Easy (mostly random), Medium and Hard (Monte Carlo tree search, run in a Web Worker so the page stays responsive). Pick X (first) or O (second). Undo takes back your last move and the computer's reply.
- **2 players**: take turns on one device, with undo.
- **Online, at your own pace**: create a room and share the 5-letter code or the invite link (`?room=CODE`). You don't need to play at the same time: take your turn whenever you like, and the menu's **Your games** list shows where it's your turn. When you're both on the page, moves appear instantly and a green dot shows your friend is there. Optional **turn alerts** (🔔) push a notification through the free [ntfy](https://ntfy.sh) app when it's your turn, even with the page closed. Players swap X and O on every rematch.

## Rules

1. The board is 9 small boards in a 3×3 grid.
2. Get 3 in a row on a small board to win it.
3. The square you play in sends your opponent to the matching small board.
4. Sent to a board that is won or full? Play in any open board.
5. Win 3 small boards in a row to win. A full small board with no winner counts for nobody.

## How online play works

There is no game server of our own. Each player keeps one record per room (their seat id and the move list) and only ever writes their own; the game is worked out from both records, with every move checked against the rules. Each phone keeps its own copy too, so nothing is lost if a relay forgets.

Records travel over two kinds of free public relay at the same time:

- **[ntfy.sh](https://ntfy.sh)** over plain HTTPS on port 443, which gets through nearly any network. It caches messages for 12 hours; whenever you open the game your record is posted again, so the cache doesn't run dry.
- **Public MQTT brokers** (`broker.emqx.io`, `broker.hivemq.com`) over secure WebSockets, for instant moves and presence. Records are kept for 7 days.

Presence messages tell each side whether the other is on the page, so the game can say "friend is away" and send turn alerts only when they're not looking. Turn alerts are posted to a private ntfy topic that the friend subscribes to in the ntfy app.

If the phone reloads the page or relaunches the home-screen app, the game you had open reopens by itself. Safari, a home-screen app and WhatsApp's built-in browser each keep their own storage, so opening a full room from another one asks **Which player are you?** and moves your seat there; the device that had the seat offers **That's me, play here** to take it back. Anyone who knows a room code could watch that game, so don't put secrets in it.

The MQTT client is vendored in `vendor/mqtt.min.js` ([MQTT.js](https://github.com/mqttjs/MQTT.js), MIT). The deploy workflow stamps `?v=<commit>` onto the scripts so phones always load fresh code.

## Files

Static site, no build step:

- `index.html`, `style.css`: page and look
- `game.js`: rules and AI (also runs in Node: `require('./game.js')`)
- `ai-worker.js`: runs the AI off the main thread
- `app.js`: menu, board, AI turns and online play
- `vendor/`: MQTT.js and its license
- `icon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`: home-screen icon
