# Ultimate Tic-Tac-Toe

Tic-tac-toe inside tic-tac-toe, part of [SugiGames](https://net13200.github.io/SugiGames/).

Play it at **https://net13200.github.io/Ultimate-tic-tac-toe/**

## Modes

- **Vs computer**: Easy (mostly random), Medium and Hard (Monte Carlo tree search, run in a Web Worker so the page stays responsive). Pick X (first) or O (second). Undo takes back your last move and the computer's reply.
- **2 players**: take turns on one device, with undo.
- **Online**: one player creates a room and shares the 5-letter code or the invite link (`?room=CODE`); the friend opens it and the game starts. Players swap X and O on every rematch. Either player can leave, reload or lose signal and come back to the same game.

## Rules

1. The board is 9 small boards in a 3×3 grid.
2. Get 3 in a row on a small board to win it.
3. The square you play in sends your opponent to the matching small board.
4. Sent to a board that is won or full? Play in any open board.
5. Win 3 small boards in a row to win. A full small board with no winner counts for nobody.

## How online play works

There is no game server of our own. Both players connect to two free public MQTT brokers (`broker.emqx.io` and `broker.hivemq.com`) over secure WebSockets, which work on any network, mobile data included. Each player keeps one retained record on the brokers (their seat id and the move list) and only ever writes their own; the game is worked out from both records, with every move checked against the rules.

Because the game lives on the brokers, nobody has to stay on the page: the host can share the link and switch apps, a player can reload or lose signal, and the game picks up where it was. Opening the invite in a second browser (say, WhatsApp's built-in one and then Safari) moves the seat there. Rooms expire after 3 days. Anyone who knows a room code could watch that game, so don't put secrets in it.

The MQTT client is vendored in `vendor/mqtt.min.js` ([MQTT.js](https://github.com/mqttjs/MQTT.js), MIT).

## Files

Static site, no build step:

- `index.html`, `style.css`: page and look
- `game.js`: rules and AI (also runs in Node: `require('./game.js')`)
- `ai-worker.js`: runs the AI off the main thread
- `app.js`: menu, board, AI turns and online play
- `vendor/`: MQTT.js and its license
- `icon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`: home-screen icon
