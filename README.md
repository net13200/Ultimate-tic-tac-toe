# Ultimate Tic-Tac-Toe

Tic-tac-toe inside tic-tac-toe, part of [SugiGames](https://net13200.github.io/SugiGames/).

Play it at **https://net13200.github.io/Ultimate-tic-tac-toe/**

## Modes

- **Vs computer**: Easy (mostly random), Medium and Hard (Monte Carlo tree search, run in a Web Worker so the page stays responsive). Pick X (first) or O (second). Undo takes back your last move and the computer's reply.
- **2 players**: take turns on one device, with undo.
- **Online**: one player creates a room and shares the 5-letter code or the invite link (`?room=CODE`); the friend opens it and the game starts. Players swap X and O on every rematch. If the guest reloads, they rejoin the same game.

## Rules

1. The board is 9 small boards in a 3×3 grid.
2. Get 3 in a row on a small board to win it.
3. The square you play in sends your opponent to the matching small board.
4. Sent to a board that is won or full? Play in any open board.
5. Win 3 small boards in a row to win. A full small board with no winner counts for nobody.

## How online play works

There is no game server. The two browsers connect directly over WebRTC using [PeerJS](https://peerjs.com/) (loaded from unpkg only when you pick Online), and PeerJS's free public broker only introduces them. Both sides check every move against the rules. On some strict networks (some corporate or mobile carrier NATs) a direct connection is not possible without a TURN relay.

## Files

Static site, no build step:

- `index.html`, `style.css`: page and look
- `game.js`: rules and AI (also runs in Node: `require('./game.js')`)
- `ai-worker.js`: runs the AI off the main thread
- `app.js`: menu, board, AI turns and online play
- `icon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`: home-screen icon
