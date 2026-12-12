/* Ultimate tic-tac-toe: menu, board, AI and online play. */
(() => {
  'use strict';
  const { Game } = UTTT;
  const $ = id => document.getElementById(id);
  const MARK = { 1: 'X', 2: 'O' };
  const PEER_PREFIX = 'sugi-uttt-';
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const PEERJS_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';

  const S = {
    mode: null, game: new Game(),
    level: 'medium', human: 1, thinking: false, aiToken: 0,
    online: null, // { peer, conn, host, code, gameNo, me, wantRematch, theyRematch, connected }
  };

  // ---------- Board ----------
  const boardEl = $('board');
  const cellEls = [], smallEls = [];
  for (let b = 0; b < 9; b++) {
    const sm = document.createElement('div');
    sm.className = 'small';
    sm.setAttribute('role', 'group');
    sm.setAttribute('aria-label', 'Board ' + (b + 1));
    for (let c = 0; c < 9; c++) {
      const btn = document.createElement('button');
      btn.className = 'cell';
      btn.dataset.m = b * 9 + c;
      sm.appendChild(btn);
      cellEls.push(btn);
    }
    const mark = document.createElement('div');
    mark.className = 'mark';
    sm.appendChild(mark);
    boardEl.appendChild(sm);
    smallEls.push(sm);
  }
  boardEl.addEventListener('click', e => {
    const btn = e.target.closest('.cell');
    if (btn) humanMove(+btn.dataset.m);
  });

  function canHumanMove() {
    const g = S.game;
    if (g.winner || S.thinking) return false;
    if (S.mode === 'ai') return g.turn === S.human;
    if (S.mode === 'online') return !!(S.online && S.online.connected && g.turn === S.online.me);
    return true;
  }

  function render() {
    const g = S.game, my = canHumanMove();
    const last = g.moves[g.moves.length - 1];
    for (let m = 0; m < 81; m++) {
      const el = cellEls[m], v = g.cells[m];
      el.className = 'cell' + (v ? ' p' + v : '') + (m === last ? ' last' : '');
      el.disabled = !my || !g.isLegal(m);
      const b = (m / 9) | 0, c = m % 9;
      el.setAttribute('aria-label', `Board ${b + 1}, square ${c + 1}${v ? ', ' + MARK[v] : ''}`);
    }
    for (let b = 0; b < 9; b++) {
      const st = g.boards[b], sm = smallEls[b];
      const active = !g.winner && !st && (g.active === -1 || g.active === b);
      sm.className = 'small' + (active ? ' active' : '') + (st === 1 || st === 2 ? ' won' : '') + (st === 3 ? ' drawn' : '') +
        (g.line && g.line.includes(b) ? ' winline' : '');
      const mk = sm.lastChild;
      mk.className = 'mark' + (st === 1 || st === 2 ? ' p' + st : '');
      mk.textContent = st === 1 || st === 2 ? MARK[st] : '';
    }
    boardEl.classList.toggle('over', !!g.winner);
    renderStatus();
  }

  function renderStatus() {
    const g = S.game;
    let text = '', p1 = 'X', p2 = 'O';
    const anywhere = !g.winner && g.active === -1 && g.moves.length > 0 ? ' · play anywhere' : '';
    if (S.mode === 'local') {
      p1 = 'Player 1'; p2 = 'Player 2';
      text = g.winner === 3 ? "It's a draw" : g.winner ? `${MARK[g.winner]} wins!` : `${markHtml(g.turn)}'s turn${anywhere}`;
    } else if (S.mode === 'ai') {
      const lv = S.level[0].toUpperCase() + S.level.slice(1);
      if (S.human === 1) { p1 = 'You'; p2 = `Computer (${lv})`; } else { p1 = `Computer (${lv})`; p2 = 'You'; }
      if (g.winner === 3) text = "It's a draw";
      else if (g.winner) text = g.winner === S.human ? 'You win! 🎉' : 'Computer wins';
      else text = g.turn === S.human ? `Your turn${anywhere}` : 'Computer is thinking…';
    } else if (S.mode === 'online') {
      const o = S.online;
      if (o.me === 1) { p1 = 'You'; p2 = 'Friend'; } else { p1 = 'Friend'; p2 = 'You'; }
      if (!o.connected) text = o.everConnected ? 'Your friend left' : 'Connecting…';
      else if (g.winner === 3) text = "It's a draw";
      else if (g.winner) text = g.winner === o.me ? 'You win! 🎉' : 'Your friend wins';
      else text = g.turn === o.me ? `Your turn${anywhere}` : "Friend's turn";
      if (o.connected && g.winner) {
        if (o.theyRematch && !o.wantRematch) text += ' · friend wants a rematch';
        else if (o.wantRematch) text += ' · waiting for friend';
      }
    }
    $('status').innerHTML = text;
    $('players').innerHTML =
      `<span class="chip x${!g.winner && g.turn === 1 ? ' turn' : ''}">X <span>${p1}</span></span>` +
      `<span class="chip o${!g.winner && g.turn === 2 ? ' turn' : ''}">O <span>${p2}</span></span>`;
    const undo = $('undo');
    undo.hidden = S.mode === 'online';
    undo.disabled = S.thinking || !canUndo();
    const again = $('again');
    if (S.mode === 'online') {
      again.textContent = 'Rematch';
      again.hidden = !g.winner;
      again.disabled = !S.online.connected || S.online.wantRematch;
    } else {
      again.textContent = 'New game';
      again.hidden = false;
      again.disabled = false;
    }
  }
  const markHtml = p => `<span class="${p === 1 ? 'x' : 'o'}">${MARK[p]}</span>`;

  // ---------- Moves ----------
  function humanMove(m) {
    if (!canHumanMove() || !S.game.isLegal(m)) return;
    const n = S.game.moves.length;
    S.game.play(m);
    if (S.mode === 'online') send({ t: 'move', n, m });
    render();
    maybeAI();
  }

  function canUndo() {
    const g = S.game;
    if (S.mode === 'local') return g.moves.length > 0;
    if (S.mode === 'ai') return g.moves.some((_, i) => (i % 2 === 0 ? 1 : 2) === S.human);
    return false;
  }
  function undo() {
    if (!canUndo()) return;
    const moves = S.game.moves.slice();
    if (S.mode === 'local') moves.pop();
    else { // back to the human's last turn
      do moves.pop(); while (moves.length && (moves.length % 2 === 0 ? 1 : 2) !== S.human);
    }
    S.game = Game.fromMoves(moves);
    S.aiToken++; S.thinking = false;
    render();
  }

  // ---------- AI ----------
  let worker = null;
  try { worker = new Worker('ai-worker.js'); } catch (_) { worker = null; }
  const pending = new Map();
  if (worker) {
    worker.onmessage = e => { const cb = pending.get(e.data.id); pending.delete(e.data.id); if (cb) cb(e.data.move); };
    worker.onerror = () => { worker = null; for (const [id, cb] of pending) { pending.delete(id); cb(null); } };
  }
  let reqId = 0;
  function computeMove(moves, level) {
    return new Promise(resolve => {
      const fallback = () => setTimeout(() => resolve(UTTT.aiMove(Game.fromMoves(moves), level)), 30);
      if (!worker) return fallback();
      const id = ++reqId;
      pending.set(id, mv => mv == null ? fallback() : resolve(mv));
      worker.postMessage({ id, moves, level });
    });
  }

  async function maybeAI() {
    const g = S.game;
    if (S.mode !== 'ai' || g.winner || g.turn === S.human || S.thinking) return;
    S.thinking = true;
    const token = ++S.aiToken;
    render();
    const started = Date.now();
    const move = await computeMove(g.moves.slice(), S.level);
    const wait = 450 - (Date.now() - started);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (token !== S.aiToken) return; // undone or left meanwhile
    S.thinking = false;
    S.game.play(move);
    render();
  }

  // ---------- Screens ----------
  function show(id) {
    $('menu').hidden = id !== 'menu';
    $('play').hidden = id !== 'play';
    window.scrollTo(0, 0);
  }
  function startGame(mode) {
    S.mode = mode;
    S.game = new Game();
    S.thinking = false; S.aiToken++;
    show('play');
    render();
    maybeAI();
  }

  document.querySelectorAll('.mode').forEach(btn => btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b === btn));
    $('ai-setup').hidden = mode !== 'ai';
    $('online-setup').hidden = mode !== 'online';
    if (mode === 'local') startGame('local');
  }));
  function segment(id, onPick) {
    const el = $(id);
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      onPick(b.dataset.v);
    });
  }
  segment('level', v => { S.level = v; save(); });
  segment('side', v => { S.human = +v; save(); });
  $('start-ai').addEventListener('click', () => startGame('ai'));

  $('back').addEventListener('click', () => {
    S.aiToken++; S.thinking = false;
    if (S.mode === 'online') leaveOnline();
    show('menu');
  });
  $('undo').addEventListener('click', undo);
  $('again').addEventListener('click', () => {
    if (S.mode === 'online') return requestRematch();
    startGame(S.mode);
  });
  $('rules-open').addEventListener('click', () => $('rules').showModal());
  $('rules-open-2').addEventListener('click', () => $('rules').showModal());

  function save() { try { localStorage.setItem('uttt-settings', JSON.stringify({ level: S.level, human: S.human })); } catch (_) {} }
  try {
    const st = JSON.parse(localStorage.getItem('uttt-settings') || '{}');
    if (st.level) { S.level = st.level; document.querySelectorAll('#level button').forEach(b => b.classList.toggle('on', b.dataset.v === st.level)); }
    if (st.human) { S.human = st.human; document.querySelectorAll('#side button').forEach(b => b.classList.toggle('on', +b.dataset.v === st.human)); }
  } catch (_) {}

  // ---------- Online (peer-to-peer over WebRTC via PeerJS) ----------
  let peerLib = null;
  function loadPeer() {
    if (peerLib) return peerLib;
    peerLib = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PEERJS_URL;
      s.onload = () => resolve(window.Peer);
      s.onerror = () => { peerLib = null; reject(new Error('Could not load the online library. Check your connection.')); };
      document.head.appendChild(s);
    });
    return peerLib;
  }
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join('');
  const onlineError = msg => { $('online-error').textContent = msg || ''; };
  const roleFor = (host, gameNo) => ((gameNo % 2 === 0) === host ? 1 : 2); // host is X in even games

  function send(msg) {
    const o = S.online;
    if (o && o.conn && o.conn.open) o.conn.send(msg);
  }

  function leaveOnline() {
    const o = S.online;
    S.online = null;
    if (o) { try { o.conn && o.conn.close(); } catch (_) {} try { o.peer && o.peer.destroy(); } catch (_) {} }
    $('online-choose').hidden = false;
    $('online-wait').hidden = true;
    if (location.search) history.replaceState(null, '', location.pathname);
  }

  async function createRoom(attempt = 0) {
    onlineError('');
    let Peer;
    try { Peer = await loadPeer(); } catch (e) { return onlineError(e.message); }
    leaveOnline();
    const code = randomCode();
    const peer = new Peer(PEER_PREFIX + code);
    const o = S.online = { peer, conn: null, host: true, code, gameNo: 0, me: 1, connected: false, everConnected: false };
    $('online-choose').hidden = true;
    $('online-wait').hidden = false;
    $('room-code').textContent = '·····';
    $('wait-msg').textContent = 'Opening a room…';
    peer.on('open', () => {
      if (S.online !== o) return;
      $('room-code').textContent = code;
      $('wait-msg').textContent = 'Waiting for your friend to join…';
    });
    peer.on('connection', conn => {
      if (S.online !== o) return conn.close();
      if (o.conn && o.conn.open) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      attachConn(o, conn);
      conn.on('open', () => {
        if (!o.everConnected) S.game = new Game();
        o.connected = o.everConnected = true;
        o.me = roleFor(true, o.gameNo);
        conn.send({ t: 'hello', gameNo: o.gameNo, moves: S.game.moves });
        S.mode = 'online';
        show('play');
        render();
      });
    });
    peer.on('error', err => {
      if (S.online !== o) return;
      if (err.type === 'unavailable-id' && attempt < 3) return createRoom(attempt + 1);
      peerError(err);
    });
  }

  async function joinRoom(code) {
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    onlineError('');
    if (code.length !== 5) return onlineError('Room codes have 5 letters and numbers.');
    let Peer;
    try { Peer = await loadPeer(); } catch (e) { return onlineError(e.message); }
    leaveOnline();
    const peer = new Peer();
    const o = S.online = { peer, conn: null, host: false, code, gameNo: 0, me: 2, connected: false, everConnected: false };
    S.mode = 'online';
    S.game = new Game();
    show('play');
    render();
    peer.on('open', () => {
      if (S.online !== o) return;
      const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      attachConn(o, conn);
    });
    peer.on('error', err => {
      if (S.online !== o) return;
      if (err.type === 'peer-unavailable') {
        show('menu'); selectMode('online');
        onlineError(`No room called ${code}. Check the code with your friend.`);
        leaveOnline();
        return;
      }
      peerError(err);
    });
  }

  function attachConn(o, conn) {
    o.conn = conn;
    conn.on('data', msg => { if (S.online === o) onMessage(o, msg); });
    conn.on('close', () => {
      if (S.online !== o || o.conn !== conn) return;
      o.connected = false; o.wantRematch = o.theyRematch = false;
      render();
    });
  }

  function onMessage(o, msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'hello': // guest receives the game from the host
        o.gameNo = msg.gameNo | 0;
        o.me = roleFor(false, o.gameNo);
        try { S.game = Game.fromMoves(Array.isArray(msg.moves) ? msg.moves : []); } catch (_) { S.game = new Game(); }
        o.connected = o.everConnected = true;
        o.wantRematch = o.theyRematch = false;
        history.replaceState(null, '', '?room=' + o.code);
        render();
        break;
      case 'full':
        show('menu'); selectMode('online');
        onlineError('That room already has two players.');
        leaveOnline();
        break;
      case 'move': {
        const g = S.game;
        if (msg.n !== g.moves.length || g.turn === o.me || !g.isLegal(msg.m)) { resync(o); break; }
        g.play(msg.m);
        render();
        break;
      }
      case 'sync': // host asks guest to adopt its moves
        if (!o.host) {
          try { S.game = Game.fromMoves(msg.moves); o.gameNo = msg.gameNo | 0; o.me = roleFor(false, o.gameNo); render(); } catch (_) {}
        }
        break;
      case 'rematch':
        o.theyRematch = true;
        if (o.wantRematch) newOnlineGame(o);
        render();
        break;
    }
  }
  function resync(o) {
    if (o.host) send({ t: 'sync', gameNo: o.gameNo, moves: S.game.moves });
  }
  function requestRematch() {
    const o = S.online;
    if (!o || !o.connected) return;
    o.wantRematch = true;
    send({ t: 'rematch' });
    if (o.theyRematch) newOnlineGame(o);
    render();
  }
  function newOnlineGame(o) {
    o.gameNo++;
    o.me = roleFor(o.host, o.gameNo);
    o.wantRematch = o.theyRematch = false;
    S.game = new Game();
  }
  function peerError(err) {
    const msg = {
      'network': 'Lost the connection to the matchmaking server.',
      'server-error': 'The matchmaking server is not answering. Try again in a minute.',
      'browser-incompatible': 'This browser does not support online play.',
      'webrtc': 'Could not connect to your friend directly. Try another network.',
    }[err.type] || 'Online play hit a problem: ' + (err.message || err.type);
    if (S.online && S.online.connected) { console.warn(err); return; }
    show('menu'); selectMode('online');
    onlineError(msg);
    leaveOnline();
  }
  function selectMode(mode) {
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    $('ai-setup').hidden = mode !== 'ai';
    $('online-setup').hidden = mode !== 'online';
  }

  $('create-room').addEventListener('click', () => createRoom());
  $('cancel-room').addEventListener('click', () => { leaveOnline(); onlineError(''); });
  $('join-form').addEventListener('submit', e => { e.preventDefault(); joinRoom($('join-code').value); });
  $('join-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('share-link').addEventListener('click', async () => {
    const o = S.online; if (!o) return;
    const url = location.origin + location.pathname + '?room=' + o.code;
    const text = `Play Ultimate Tic-Tac-Toe with me! Room ${o.code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Ultimate Tic-Tac-Toe', text, url });
      else { await navigator.clipboard.writeText(url); $('wait-msg').textContent = 'Link copied. Send it to your friend.'; }
    } catch (_) { /* share sheet closed */ }
  });

  // Opened from an invite link?
  const room = new URLSearchParams(location.search).get('room');
  if (room) { selectMode('online'); joinRoom(room); }
})();
