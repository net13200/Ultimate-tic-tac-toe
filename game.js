/* Ultimate tic-tac-toe rules and AI. Works in the page, in a worker and in Node. */
(function (root) {
  'use strict';
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  // Players: 1 = X, 2 = O. Small board status: 0 open, 1 X, 2 O, 3 drawn.

  function lineWinner(get) {
    for (const [a, b, c] of LINES) {
      const v = get(a);
      if ((v === 1 || v === 2) && v === get(b) && v === get(c)) return v;
    }
    return 0;
  }

  class Game {
    constructor() {
      this.cells = new Uint8Array(81); // board*9 + cell
      this.boards = new Uint8Array(9);
      this.active = -1;                // board the next move must go in, -1 = any
      this.turn = 1;
      this.winner = 0;                 // 0 playing, 1 X, 2 O, 3 draw
      this.line = null;                // winning line of boards
      this.moves = [];
    }
    clone() {
      const g = new Game();
      g.cells.set(this.cells); g.boards.set(this.boards);
      g.active = this.active; g.turn = this.turn; g.winner = this.winner;
      g.line = this.line; g.moves = this.moves.slice();
      return g;
    }
    static fromMoves(moves) {
      const g = new Game();
      for (const m of moves) if (!g.play(m)) throw new Error('illegal move ' + m);
      return g;
    }
    isLegal(m) {
      if (this.winner || m < 0 || m > 80 || this.cells[m]) return false;
      const b = (m / 9) | 0;
      if (this.boards[b]) return false;
      return this.active === -1 || this.active === b;
    }
    legalMoves() {
      const out = [];
      if (this.winner) return out;
      const from = this.active === -1 ? 0 : this.active, to = this.active === -1 ? 9 : this.active + 1;
      for (let b = from; b < to; b++) {
        if (this.boards[b]) continue;
        for (let c = 0; c < 9; c++) if (!this.cells[b * 9 + c]) out.push(b * 9 + c);
      }
      return out;
    }
    play(m) {
      if (!this.isLegal(m)) return false;
      this._apply(m);
      this.moves.push(m);
      return true;
    }
    _apply(m) {
      const p = this.turn, b = (m / 9) | 0, c = m % 9;
      this.cells[m] = p;
      const base = b * 9, cells = this.cells;
      const w = lineWinner(i => cells[base + i]);
      if (w) this.boards[b] = w;
      else {
        let full = true;
        for (let i = 0; i < 9; i++) if (!cells[base + i]) { full = false; break; }
        if (full) this.boards[b] = 3;
      }
      if (this.boards[b]) this._checkGame();
      this.active = this.boards[c] ? -1 : c;
      this.turn = 3 - p;
    }
    _checkGame() {
      const bs = this.boards;
      for (const ln of LINES) {
        const v = bs[ln[0]];
        if ((v === 1 || v === 2) && v === bs[ln[1]] && v === bs[ln[2]]) { this.winner = v; this.line = ln; return; }
      }
      let open = false;
      for (let i = 0; i < 9; i++) if (!bs[i]) { open = true; break; }
      if (!open) this.winner = 3;
    }
  }

  // ---------- AI ----------
  function randomPlayout(g) {
    // Plays random moves to the end (mutates g). Grabs an instant small-board win when it sees one.
    const buf = new Int16Array(81);
    while (!g.winner) {
      let n = 0;
      const from = g.active === -1 ? 0 : g.active, to = g.active === -1 ? 9 : g.active + 1;
      for (let b = from; b < to; b++) {
        if (g.boards[b]) continue;
        const base = b * 9;
        for (let c = 0; c < 9; c++) if (!g.cells[base + c]) buf[n++] = base + c;
      }
      g._apply(buf[(Math.random() * n) | 0]);
    }
    return g.winner;
  }

  function winsSmallBoard(g, m) {
    const b = (m / 9) | 0, base = b * 9, cells = g.cells, p = g.turn;
    cells[m] = p;
    const w = lineWinner(i => cells[base + i]);
    cells[m] = 0;
    return w === p;
  }

  // Monte Carlo tree search (UCT). Returns the best move.
  function mcts(game, { iterations = Infinity, timeMs = 1000 } = {}) {
    const moves = game.legalMoves();
    if (moves.length === 1) return moves[0];
    // Win the game outright if possible.
    for (const m of moves) { const g = game.clone(); g._apply(m); if (g.winner === game.turn) return m; }

    const rootNode = { move: -1, parent: null, children: null, untried: moves.slice(), visits: 0, wins: 0, player: 3 - game.turn };
    const end = Date.now() + timeMs;
    const C = 1.2;
    let it = 0;
    while (it < iterations) {
      if ((it & 127) === 0 && Date.now() > end) break;
      it++;
      let node = rootNode;
      const g = game.clone();
      // Selection
      while (node.untried.length === 0 && node.children && node.children.length) {
        const logN = Math.log(node.visits);
        let best = null, bestV = -Infinity;
        for (const ch of node.children) {
          const v = ch.wins / ch.visits + C * Math.sqrt(logN / ch.visits);
          if (v > bestV) { bestV = v; best = ch; }
        }
        node = best;
        g._apply(node.move);
      }
      // Expansion
      if (node.untried.length && !g.winner) {
        const i = (Math.random() * node.untried.length) | 0;
        const m = node.untried[i];
        node.untried[i] = node.untried[node.untried.length - 1];
        node.untried.pop();
        const mover = g.turn;
        g._apply(m);
        const child = { move: m, parent: node, children: null, untried: g.legalMoves(), visits: 0, wins: 0, player: mover };
        (node.children || (node.children = [])).push(child);
        node = child;
      }
      // Simulation
      const result = g.winner || randomPlayout(g);
      // Backpropagation
      while (node) {
        node.visits++;
        if (result === node.player) node.wins += 1;
        else if (result === 3) node.wins += 0.5;
        node = node.parent;
      }
    }
    let best = null;
    for (const ch of rootNode.children || []) if (!best || ch.visits > best.visits) best = ch;
    return best ? best.move : moves[0];
  }

  function easyMove(game) {
    const moves = game.legalMoves();
    if (Math.random() < 0.5) {
      const wins = moves.filter(m => winsSmallBoard(game, m));
      if (wins.length) return wins[(Math.random() * wins.length) | 0];
    }
    return moves[(Math.random() * moves.length) | 0];
  }

  const LEVELS = {
    easy:   g => easyMove(g),
    medium: g => mcts(g, { iterations: 1500, timeMs: 600 }),
    hard:   g => mcts(g, { timeMs: 1500 }),
  };
  function aiMove(game, level) { return (LEVELS[level] || LEVELS.medium)(game); }

  const api = { Game, LINES, mcts, aiMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UTTT = api;
})(typeof self !== 'undefined' ? self : this);
