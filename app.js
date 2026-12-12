/* Ultimate tic-tac-toe: menu, board, AI and online play. */
(() => {
  'use strict';
  const { Game } = UTTT;
  const $ = id => document.getElementById(id);
  const MARK = { 1: 'X', 2: 'O' };
  const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  const S = {
    mode: null, game: new Game(),
    level: 'medium', human: 1, thinking: false, aiToken: 0,
    online: null, // see the Online section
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
    if (S.mode === 'online') { const o = S.online; return !!(o && o.synced && o.theirs && !o.kicked && g.turn === o.me); }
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
    boardEl.classList.toggle('waiting', S.mode === 'online' && !!S.online && (!S.online.synced || !S.online.theirs));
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
      const away = o.theirs && !friendHere(o) ? ' · friend is away' : '';
      if (o.kicked) text = 'You joined this game on another device';
      else if (!o.synced) text = o.slow ? 'Still connecting… check your internet' : 'Connecting…';
      else if (!o.theirs) text = 'Waiting for your friend…';
      else if (g.winner === 3) text = "It's a draw";
      else if (g.winner) text = g.winner === o.me ? 'You win! 🎉' : 'Your friend wins';
      else text = (g.turn === o.me ? `Your turn${anywhere}` : "Friend's turn") + away;
      if (o.theirs && g.winner) {
        if (o.theirs.again && !o.mine.again) text += ' · friend wants a rematch';
        else if (o.mine.again) text += ' · waiting for friend';
      }
      if (!o.connected && o.synced) text += ' · reconnecting…';
    }
    $('status').innerHTML = text;
    $('invite').hidden = !(S.mode === 'online' && S.online && S.online.synced && !S.online.theirs);
    $('players').innerHTML =
      `<span class="chip x${!g.winner && g.turn === 1 ? ' turn' : ''}">X <span>${p1}</span></span>` +
      `<span class="chip o${!g.winner && g.turn === 2 ? ' turn' : ''}">O <span>${p2}</span></span>`;
    const undo = $('undo');
    undo.hidden = S.mode === 'online';
    undo.disabled = S.thinking || !canUndo();
    const again = $('again');
    if (S.mode === 'online') {
      again.textContent = 'Rematch';
      again.hidden = !g.winner || !S.online.theirs;
      again.disabled = !!(S.online.mine && S.online.mine.again);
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
    S.game.play(m);
    if (S.mode === 'online') publishMove();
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

  // ---------- Online ----------
  // No game server of our own. Both players connect to public MQTT brokers over secure
  // WebSockets (works on any network, phones included) and each keeps one retained
  // record on the broker: { id, v, game, moves, again }. A player only ever writes their
  // own record, the game is derived from both, so either player can leave, reload or
  // lose signal and pick up where they were. Two brokers are used at once for redundancy.
  const BROKERS = window.UTTT_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const TOPIC_ROOT = 'sugigames/uttt/v1/';
  const EXPIRY_S = 3 * 24 * 3600;      // rooms vanish from the brokers after 3 days
  const SEEN_EVERY = 10000, AWAY_AFTER = 35000;
  const SYNC_WAIT = 2500;              // time to collect retained records after subscribing

  let mqttLib = null;
  function loadMqtt() {
    if (window.mqtt) return Promise.resolve(window.mqtt);
    if (mqttLib) return mqttLib;
    mqttLib = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/mqtt.min.js';
      s.onload = () => resolve(window.mqtt);
      s.onerror = () => { mqttLib = null; reject(new Error('Could not load online play. Check your connection.')); };
      document.head.appendChild(s);
    });
    return mqttLib;
  }
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join('');
  const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const onlineError = msg => { $('online-error').textContent = msg || ''; };
  const roleFor = (host, gameNo) => ((gameNo % 2 === 0) === host ? 1 : 2); // host is X in even games
  const other = role => (role === 'host' ? 'guest' : 'host');
  const seatKey = code => 'uttt-seat-' + code;
  function loadSeat(code) { try { return JSON.parse(localStorage.getItem(seatKey(code))); } catch (_) { return null; } }
  function saveSeat(o) { try { localStorage.setItem(seatKey(o.code), JSON.stringify({ role: o.role, id: o.id, t: Date.now() })); } catch (_) {} }
  const friendHere = o => !!(o.seen[other(o.role)] && Date.now() - o.seen[other(o.role)] < AWAY_AFTER);
  const nextV = o => Math.max(Date.now(), ((o.mine && o.mine.v) || 0) + 1);

  async function openRoom(code, create) {
    onlineError('');
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) return onlineError('Room codes have 5 letters and numbers.');
    let mqtt;
    try { mqtt = await loadMqtt(); } catch (e) { return onlineError(e.message); }
    leaveOnline();
    const seat = create ? null : loadSeat(code);
    const o = S.online = {
      code, base: TOPIC_ROOT + code + '/',
      role: create ? 'host' : seat ? seat.role : null, id: seat ? seat.id : randomId(),
      mine: null, theirs: null, recs: { host: null, guest: null }, seen: {},
      clients: [], connected: false, synced: false, slow: false, kicked: false,
      gameNo: 0, me: create ? 1 : 2, timers: [], subscribed: 0,
    };
    if (create) { o.mine = { id: o.id, v: nextV(o), game: 0, moves: [], again: false }; saveSeat(o); }
    history.replaceState(null, '', '?room=' + code);
    S.mode = 'online';
    S.game = new Game();
    show('play');
    $('room-code').textContent = code;
    $('invite-msg').textContent = 'Send the link. You can leave this page, the game waits for you.';
    render();

    o.timers.push(setTimeout(() => { if (S.online === o && !o.synced) { o.slow = true; render(); } }, 8000));
    o.timers.push(setInterval(() => { if (S.online === o) { publishSeen(o); render(); } }, SEEN_EVERY));
    for (const url of BROKERS) {
      const c = mqtt.connect(url, {
        protocolVersion: 5, clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 30,
        clientId: 'uttt_' + randomId(),
      });
      c.on('connect', () => {
        if (S.online !== o) return c.end(true);
        o.connected = true;
        c.subscribe(o.base + '#', { qos: 1 }, err => {
          if (err || S.online !== o) return;
          o.subscribed++;
          if (!o.syncTimer && !o.synced) o.syncTimer = setTimeout(() => finishSync(o), o.role === 'host' && o.mine && !o.mine.moves.length ? 400 : SYNC_WAIT);
          if (o.synced) { publishMine(o, [c]); publishSeen(o, [c]); }
        });
        render();
      });
      c.on('message', (topic, payload) => { if (S.online === o) onRecord(o, topic.slice(o.base.length), payload); });
      c.on('close', () => { if (S.online === o) { o.connected = o.clients.some(x => x.connected); render(); } });
      c.on('error', () => {});
      o.clients.push(c);
    }
  }

  function onRecord(o, key, payload) {
    let data;
    try { data = JSON.parse(payload.toString()); } catch (_) { return; }
    if (!data || typeof data !== 'object') return;
    if (key === 'seen/host' || key === 'seen/guest') {
      const role = key.slice(5);
      if (data.id && (!o.recs[role] || o.recs[role].id === data.id)) o.seen[role] = Math.max(o.seen[role] || 0, +data.t || 0);
      render();
      return;
    }
    if (key !== 'host' && key !== 'guest') return;
    if (!Array.isArray(data.moves) || typeof data.v !== 'number') return;
    const cur = o.recs[key];
    if (cur && data.v <= cur.v) return; // stale copy from the other broker
    o.recs[key] = data;
    if (o.synced) apply(o);
  }

  function finishSync(o) {
    if (S.online !== o || o.synced) return;
    const { host, guest } = o.recs;
    if (!o.role) { // a new visitor: take the guest seat
      if (!host && o.subscribed < o.clients.length && !o.waitedMore) {
        o.waitedMore = true; // give the slower broker a chance before saying the room doesn't exist
        o.syncTimer = setTimeout(() => finishSync(o), 4000);
        return;
      }
      if (!host) {
        show('menu'); selectMode('online');
        onlineError(`No room called ${o.code}. Check the code with your friend.`);
        return leaveOnline();
      }
      o.role = 'guest';
      // An existing guest seat is taken over with its game, e.g. when the link was first
      // opened inside a chat app and then again in the real browser.
      o.mine = guest ? { ...guest, id: o.id, v: nextV(o) } : { id: o.id, v: nextV(o), game: host.game, moves: host.moves.slice(), again: false };
      saveSeat(o);
    } else {
      const rec = o.recs[o.role];
      if (rec && rec.id === o.id && (!o.mine || rec.v > o.mine.v)) o.mine = rec;
      if (!o.mine) o.mine = { id: o.id, v: nextV(o), game: 0, moves: [], again: false };
    }
    o.synced = true;
    o.recs[o.role] = o.mine;
    publishMine(o);
    publishSeen(o);
    apply(o);
  }

  // Derive the game from both records.
  function apply(o) {
    const recMine = o.recs[o.role];
    if (recMine && recMine !== o.mine) {
      if (recMine.id !== o.id) { o.kicked = true; render(); return; }
      if (recMine.v > o.mine.v) o.mine = recMine; // our own newer write echoed back
    }
    const t = o.recs[other(o.role)];
    o.theirs = t || null;
    let mine = o.mine, changed = false;
    let n = Math.max(mine.game, t ? t.game : 0);
    if (mine.game < n) { mine = { ...mine, game: n, moves: [], again: false }; changed = true; }
    if (t && t.game === n && mine.again && t.again) { n++; mine = { ...mine, game: n, moves: [], again: false }; changed = true; }
    const theirMoves = t && t.game === n ? t.moves : [];
    let moves = mine.moves;
    if (theirMoves.length > moves.length && isGame(theirMoves)) moves = theirMoves;
    else if (!isGame(moves)) moves = isGame(theirMoves) ? theirMoves : [];
    if (moves !== mine.moves) { mine = { ...mine, moves: moves.slice() }; changed = true; }
    if (changed) { mine.v = nextV(o); o.mine = o.recs[o.role] = mine; publishMine(o); }
    o.gameNo = n;
    o.me = roleFor(o.role === 'host', n);
    if (S.game.moves.join() !== moves.join()) S.game = Game.fromMoves(moves);
    render();
  }
  function isGame(moves) { try { Game.fromMoves(moves); return true; } catch (_) { return false; } }

  function publish(o, key, data, clients) {
    const msg = JSON.stringify(data);
    for (const c of clients || o.clients) {
      if (!c.connected) continue;
      c.publish(o.base + key, msg, { qos: 1, retain: true, properties: { messageExpiryInterval: EXPIRY_S } });
    }
  }
  function publishMine(o, clients) { if (o.mine && o.role && !o.kicked) publish(o, o.role, o.mine, clients); }
  function publishSeen(o, clients) {
    if (!o.role || !o.synced || document.hidden) return;
    o.seen[o.role] = Date.now();
    publish(o, 'seen/' + o.role, { id: o.id, t: Date.now() }, clients);
  }
  function publishMove() {
    const o = S.online;
    o.mine = o.recs[o.role] = { ...o.mine, v: nextV(o), game: o.gameNo, moves: S.game.moves.slice(), again: false };
    publishMine(o);
  }
  function requestRematch() {
    const o = S.online;
    if (!o || !o.synced || !o.theirs) return;
    o.mine = o.recs[o.role] = { ...o.mine, v: nextV(o), again: true };
    publishMine(o);
    apply(o);
  }

  function leaveOnline() {
    const o = S.online;
    S.online = null;
    if (o) {
      o.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
      clearTimeout(o.syncTimer);
      for (const c of o.clients) { try { c.end(true); } catch (_) {} }
    }
    if (location.search) history.replaceState(null, '', location.pathname);
  }
  function selectMode(mode) {
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    $('ai-setup').hidden = mode !== 'ai';
    $('online-setup').hidden = mode !== 'online';
  }

  // Phones pause background tabs: say hello again as soon as we're back.
  document.addEventListener('visibilitychange', () => {
    const o = S.online;
    if (!o || document.hidden) return;
    for (const c of o.clients) if (!c.connected && !c.reconnecting) { try { c.reconnect(); } catch (_) {} }
    publishSeen(o);
    render();
  });

  $('create-room').addEventListener('click', () => openRoom(randomCode(), true));
  $('join-form').addEventListener('submit', e => { e.preventDefault(); openRoom($('join-code').value, false); });
  $('join-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('share-link').addEventListener('click', async () => {
    const o = S.online; if (!o) return;
    const url = location.origin + location.pathname + '?room=' + o.code;
    const text = `Play Ultimate Tic-Tac-Toe with me! Room ${o.code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Ultimate Tic-Tac-Toe', text, url });
      else { await navigator.clipboard.writeText(url); $('invite-msg').textContent = 'Link copied. Send it to your friend.'; }
    } catch (_) { /* share sheet closed */ }
  });

  // Opened from an invite link, or reloaded during a game?
  const room = new URLSearchParams(location.search).get('room');
  if (room) { selectMode('online'); openRoom(room, false); }
})();
