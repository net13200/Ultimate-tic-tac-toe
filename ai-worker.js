importScripts('game.js' + self.location.search);
self.onmessage = e => {
  const { id, moves, level } = e.data;
  const g = UTTT.Game.fromMoves(moves);
  self.postMessage({ id, move: UTTT.aiMove(g, level) });
};
