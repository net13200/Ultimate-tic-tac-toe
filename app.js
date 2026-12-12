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
      const here = o.theirs && friendHere(o);
      const friend = `Friend<i class="presence${here ? ' here' : ''}" title="${here ? 'On the page now' : 'Away'}"></i>`;
      if (o.me === 1) { p1 = 'You'; p2 = friend; } else { p1 = friend; p2 = 'You'; }
      if (o.kicked) text = o.role ? 'This seat is now played on another device' : 'Which player are you?';
      else if (!o.synced) text = o.slow ? 'Still connecting… check your internet' : 'Connecting…';
      else if (!o.theirs) text = 'Waiting for your friend…';
      else if (g.winner === 3) text = "It's a draw";
      else if (g.winner) text = g.winner === o.me ? 'You win! 🎉' : 'Your friend wins';
      else text = g.turn === o.me ? `Your turn${anywhere}` : (here ? "Friend's turn" : "Friend's turn · friend is away");
      if (o.theirs && g.winner) {
        if (o.theirs.again && !(o.mine && o.mine.again)) text += ' · friend wants a rematch';
        else if (o.mine && o.mine.again) text += ' · waiting for friend';
      }
      if (o.synced && Date.now() - o.opened > 6000 && !o.transports.some(t => t.connected)) text += '<small>offline · will sync when back</small>';
    }
    $('status').innerHTML = text;
    $('alerts-open').hidden = !(S.mode === 'online' && S.online && S.online.synced && !S.online.kicked);
    if (S.mode === 'online' && S.online) $('alerts-open').classList.toggle('on', !!(S.online.mine && S.online.mine.alert));
    $('reclaim').hidden = !(S.mode === 'online' && S.online && S.online.kicked);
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
  try { worker = new Worker('ai-worker.js?v=__V__'); } catch (_) { worker = null; }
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
    selectMode(mode);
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
    if (S.mode === 'online') {
      try { localStorage.removeItem('uttt-resume'); } catch (_) {}
      leaveOnline(); selectMode('online');
    }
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
  // No game server of our own. Each player keeps one record per room:
  //   { id, v, game, moves, again, alert }
  // and only ever writes their own. The game is worked out from both records, so players
  // can take turns hours apart ("async"), reload, switch apps or lose signal.
  // Records travel over two kinds of relay at once, and each phone also keeps a copy:
  //  - ntfy.sh over plain HTTPS (port 443, works on nearly every network; cached 12 h)
  //  - public MQTT brokers over secure WebSockets (instant; kept 7 days)
  // Presence ("seen") messages tell each side whether the other is on the page right now.
  const BROKERS = window.UTTT_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const NTFY = window.UTTT_NTFY !== undefined ? window.UTTT_NTFY : 'https://ntfy.sh';
  const TOPIC_ROOT = 'sugigames/uttt/v1/';
  const ntfyTopic = code => 'sugigames-uttt-v1-' + code;
  const EXPIRY_S = 7 * 24 * 3600;
  const SYNC_WAIT = 2500;            // time to collect stored records for a newcomer
  const MQTT_PING = 10000, MQTT_TTL = 35000;
  const NTFY_PING = 60000, NTFY_TTL = 150000;
  const NTFY_REFRESH = 6 * 3600 * 1000; // re-post my record so the 12 h cache never runs dry
  const GAME_URL = code => location.origin + location.pathname + '?room=' + code;

  let mqttLib = null;
  function loadMqtt() {
    if (window.mqtt) return Promise.resolve(window.mqtt);
    if (!BROKERS.length) return Promise.reject(new Error('no brokers'));
    if (mqttLib) return mqttLib;
    mqttLib = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/mqtt.min.js?v=__V__';
      s.onload = () => resolve(window.mqtt);
      s.onerror = () => { mqttLib = null; reject(new Error('Could not load MQTT')); };
      document.head.appendChild(s);
    });
    return mqttLib;
  }
  const randomCode = () => Array.from({ length: 5 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join('');
  const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const onlineError = msg => { $('online-error').textContent = msg || ''; };
  const roleFor = (host, gameNo) => ((gameNo % 2 === 0) === host ? 1 : 2); // host is X in even games
  const other = role => (role === 'host' ? 'guest' : 'host');
  const isGame = moves => { try { Game.fromMoves(moves); return true; } catch (_) { return false; } };
  const validRec = d => d && typeof d === 'object' && typeof d.v === 'number' && Array.isArray(d.moves) && typeof d.game === 'number';

  // ---- Saved rooms (this device's copy) ----
  const roomKey = code => 'uttt-room-' + code;
  function loadRoom(code) {
    try {
      const r = JSON.parse(localStorage.getItem(roomKey(code)));
      if (r) return r;
      const seat = JSON.parse(localStorage.getItem('uttt-seat-' + code)); // older version
      return seat ? { code, role: seat.role, id: seat.id, recs: { host: null, guest: null } } : null;
    } catch (_) { return null; }
  }
  function storeRoom(r) { try { localStorage.setItem(roomKey(r.code), JSON.stringify(r)); } catch (_) {} }
  function saveRoom(o) {
    if (!o.role) return;
    storeRoom({ code: o.code, role: o.role, id: o.id, recs: o.recs, alert: o.alert, pub: o.pub || 0, t: Date.now() });
  }
  function savedRooms() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('uttt-room-')) { try { const r = JSON.parse(localStorage.getItem(k)); if (r && r.role) out.push(r); } catch (_) {} }
      }
    } catch (_) {}
    return out.sort((a, b) => (b.t || 0) - (a.t || 0));
  }

  // Work out the current game from both records.
  function derive(recs, role) {
    const mine = recs[role], t = recs[other(role)];
    if (!mine) return null;
    let n = Math.max(mine.game, t ? t.game : 0);
    if (t && mine.game === n && t.game === n && mine.again && t.again) n++;
    const a = mine.game === n ? mine.moves : [], b = t && t.game === n ? t.moves : [];
    let moves = a;
    if (b.length > a.length && isGame(b)) moves = b;
    else if (!isGame(a)) moves = isGame(b) ? b : [];
    return { n, moves, me: roleFor(role === 'host', n), theirs: t || null };
  }

  // ---- Transports ----
  function mqttTransport(o, url, mqtt) {
    const t = { name: url, ready: false, connected: false, kind: 'mqtt' };
    const c = mqtt.connect(url, { protocolVersion: 5, clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 30, clientId: 'uttt_' + randomId() });
    c.on('connect', () => {
      t.connected = true;
      c.subscribe(o.base + '#', { qos: 1 }, err => { if (!err && S.online === o) { t.ready = true; transportReady(o, t); } });
      changed(o);
    });
    c.on('message', (topic, payload) => {
      let d; try { d = JSON.parse(payload.toString()); } catch (_) { return; }
      incoming(o, topic.slice(o.base.length), d);
    });
    c.on('close', () => { t.connected = false; changed(o); });
    c.on('error', () => {});
    t.publish = (key, data, retain = true) => {
      if (c.connected) c.publish(o.base + key, JSON.stringify(data), { qos: 1, retain, properties: { messageExpiryInterval: EXPIRY_S } });
    };
    t.wake = () => { if (!c.connected && !c.reconnecting) { try { c.reconnect(); } catch (_) {} } };
    t.close = () => { try { c.end(true); } catch (_) {} };
    return t;
  }

  function ntfyTransport(o) {
    const t = { name: 'ntfy', ready: false, connected: false, kind: 'ntfy' };
    const url = NTFY + '/' + ntfyTopic(o.code);
    let es = null, closed = false, lastId = null;
    const open = () => {
      if (closed) return;
      if (es) es.close();
      es = new EventSource(url + '/sse?since=' + (lastId || '12h'));
      es.onopen = () => { t.connected = true; t.ready = true; transportReady(o, t); changed(o); };
      es.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (_) { return; }
        if (m.event !== 'message') return;
        lastId = m.id;
        let b; try { b = JSON.parse(m.message); } catch (_) { return; }
        if (b && b.k) incoming(o, b.k, b.d);
      };
      es.onerror = () => { t.connected = false; changed(o); if (es.readyState === 2) setTimeout(open, 5000); };
    };
    open();
    t.publish = (key, data) => { fetch(url, { method: 'POST', body: JSON.stringify({ k: key, d: data }), keepalive: true }).catch(() => {}); };
    t.beacon = (key, data) => { try { navigator.sendBeacon(url, JSON.stringify({ k: key, d: data })); } catch (_) {} };
    t.wake = () => { if (!es || es.readyState === 2) open(); };
    t.close = () => { closed = true; if (es) es.close(); };
    return t;
  }

  // ---- Room lifecycle ----
  async function openRoom(code, create) {
    onlineError('');
    code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) return onlineError('Room codes have 5 letters and numbers.');
    leaveOnline();
    const local = create ? null : loadRoom(code);
    const o = S.online = {
      code, base: TOPIC_ROOT + code + '/',
      role: create ? 'host' : local ? local.role : null,
      id: local ? local.id : randomId(),
      recs: (local && local.recs) || { host: null, guest: null },
      alert: local ? local.alert || null : null, pub: local ? local.pub || 0 : 0,
      mine: null, theirs: null, seen: {}, transports: [], timers: [],
      synced: false, slow: false, kicked: false, opened: Date.now(), gameNo: 0, me: create ? 1 : 2, here: false, published: new Set(),
    };
    if (create) {
      o.mine = o.recs.host = { id: o.id, v: Date.now(), game: 0, moves: [], again: false };
      o.synced = true;
    } else if (o.role) {
      const r = o.recs[o.role];
      o.mine = r && r.id === o.id ? r : { id: o.id, v: Date.now(), game: 0, moves: [], again: false };
      o.recs[o.role] = o.mine;
      o.synced = true; // we have our own copy: show it right away
    }
    history.replaceState(null, '', '?room=' + code);
    try { localStorage.setItem('uttt-resume', code); } catch (_) {}
    S.mode = 'online';
    S.game = new Game();
    show('play');
    $('room-code').textContent = code;
    $('invite-msg').textContent = 'Send the link. You can leave this page, the game waits for you.';
    if (o.synced) { saveRoom(o); apply(o); } else render();

    o.timers.push(setTimeout(() => { if (S.online === o && !o.synced) { o.slow = true; render(); } }, 9000));
    o.timers.push(setInterval(() => { if (S.online === o) { ping(o, 'mqtt'); updatePresence(o); } }, MQTT_PING));
    o.timers.push(setInterval(() => { if (S.online === o) ping(o, 'ntfy'); }, NTFY_PING));
    if (NTFY) o.transports.push(ntfyTransport(o));
    try {
      const mqtt = await loadMqtt();
      if (S.online === o) for (const url of BROKERS) o.transports.push(mqttTransport(o, url, mqtt));
    } catch (_) { /* ntfy alone still works */ }
    if (!o.transports.length) { o.slow = true; render(); }
  }

  function transportReady(o, t) {
    if (S.online !== o) return;
    if (!o.synced) {
      if (!o.syncTimer) o.syncTimer = setTimeout(() => finishSync(o), SYNC_WAIT);
      return;
    }
    // Share my record on this relay: always on MQTT (free), on ntfy once per visit or when its cache could run dry.
    if (t.kind === 'mqtt' || !o.published.has(t) || Date.now() - o.pub > NTFY_REFRESH) {
      publishTo(o, t, o.role, o.mine);
    }
    o.published.add(t);
    sendSeen(o, t);
  }

  function incoming(o, key, d) {
    if (S.online !== o || !d || typeof d !== 'object') return;
    if (key === 'seen/host' || key === 'seen/guest') {
      const role = key.slice(5), cur = o.seen[role];
      if (typeof d.t === 'number' && (!cur || d.t > cur.t)) { o.seen[role] = d; updatePresence(o); }
      return;
    }
    if ((key !== 'host' && key !== 'guest') || !validRec(d)) return;
    const cur = o.recs[key];
    if (cur && d.v <= cur.v) return; // an older copy from another relay
    if (key === o.role && d.id === o.id && o.mine && d.v <= o.mine.v) return;
    o.recs[key] = d;
    if (o.synced) apply(o);
  }

  function finishSync(o) {
    if (S.online !== o || o.synced) return;
    const { host, guest } = o.recs;
    if (!host && !o.waitedMore) { // give slower relays a chance before saying the room doesn't exist
      o.waitedMore = true;
      o.syncTimer = setTimeout(() => finishSync(o), 4000);
      return;
    }
    if (!host) {
      show('menu'); selectMode('online');
      onlineError(`No room called ${o.code}. Check the code with your friend.`);
      return leaveOnline();
    }
    // Both seats taken: this is someone coming back from another browser (Safari, the
    // home-screen app and WhatsApp's browser each keep their own storage). Ask who they are.
    if (guest) { o.synced = true; o.kicked = true; render(); askSeat(o); return; }
    takeSeat(o, 'guest');
    sendAlert(o, 'Your friend joined. Your move!');
  }

  // Sit in a seat, taking its game along. The device that had it shows the seat picker.
  function takeSeat(o, role) {
    const rec = o.recs[role], host = o.recs.host;
    o.role = role;
    o.kicked = false;
    o.mine = rec ? { ...rec, id: o.id, v: Math.max(Date.now(), rec.v + 1), alert: null }
                 : { id: o.id, v: Date.now(), game: host ? host.game : 0, moves: host ? host.moves.slice() : [], again: false };
    o.recs[role] = o.mine;
    o.synced = true;
    o.published = new Set();
    saveRoom(o);
    for (const t of o.transports) if (t.ready) transportReady(o, t);
    apply(o);
  }
  function askSeat(o) {
    const d = derive({ host: o.recs.host, guest: o.recs.guest }, 'host') || { n: 0, moves: [] };
    const hostMark = MARK[roleFor(true, d.n)], guestMark = MARK[roleFor(false, d.n)];
    $('seat-host').innerHTML = `I created this room<small>plays ${hostMark} this game</small>`;
    $('seat-guest').innerHTML = `I was invited<small>plays ${guestMark} this game</small>`;
    $('seat-code').textContent = o.code;
    if (!$('seat').open) $('seat').showModal();
  }
  $('seat-host').addEventListener('click', () => { $('seat').close(); if (S.online) takeSeat(S.online, 'host'); });
  $('seat-guest').addEventListener('click', () => { $('seat').close(); if (S.online) takeSeat(S.online, 'guest'); });
  $('reclaim').addEventListener('click', () => { if (S.online) askSeat(S.online); });


  function apply(o) {
    if (!o.role) { // watching without a seat
      const d = derive(o.recs, 'host');
      if (d && S.game.moves.join() !== d.moves.join()) S.game = Game.fromMoves(d.moves);
      render();
      return;
    }
    const recMine = o.recs[o.role];
    if (recMine && recMine.id !== o.id) { o.kicked = true; saveRoom(o); render(); return; }
    if (recMine && recMine.v > o.mine.v) o.mine = recMine;
    const before = { me: o.me, turn: S.game.turn, len: S.game.moves.length, n: o.gameNo, winner: S.game.winner };
    const d = derive(o.recs, o.role);
    o.theirs = d.theirs;
    let mine = o.mine;
    if (mine.game !== d.n || mine.moves.join() !== d.moves.join() || (mine.again && mine.game !== d.n)) {
      mine = { ...mine, game: d.n, moves: d.moves.slice(), again: mine.game === d.n ? mine.again : false, v: Math.max(Date.now(), mine.v + 1) };
      o.mine = o.recs[o.role] = mine;
      publishMine(o);
    }
    o.gameNo = d.n;
    o.me = d.me;
    if (S.game.moves.join() !== d.moves.join()) S.game = Game.fromMoves(d.moves);
    saveRoom(o);
    const g = S.game;
    const fresh = d.n !== before.n ? g.moves.length > 0 : g.moves.length > before.len;
    if (fresh && !g.winner && g.turn === o.me) notify(o, 'Your turn!');
    else if (fresh && g.winner && !before.winner) notify(o, g.winner === o.me ? 'You won!' : g.winner === 3 ? "It's a draw" : 'Your friend won');
    render();
  }

  // ---- Sending ----
  function publishTo(o, t, key, data) {
    if (!o.role || o.kicked) return;
    t.publish(key, data);
    if (t.kind === 'ntfy' && key === o.role) { o.pub = Date.now(); saveRoom(o); }
  }
  function publishMine(o) { for (const t of o.transports) if (t.ready || t.kind === 'ntfy') publishTo(o, t, o.role, o.mine); }
  function seenMsg(o, kind, leaving) { return { id: o.id, t: Date.now(), ttl: leaving ? 0 : kind === 'mqtt' ? MQTT_TTL : NTFY_TTL }; }
  function sendSeen(o, t, leaving) {
    if (!o.role || !o.synced || o.kicked || (document.hidden && !leaving)) return;
    if (t.kind === 'mqtt') t.publish('seen/' + o.role, seenMsg(o, 'mqtt', leaving));
    else if (leaving && t.beacon) t.beacon('seen/' + o.role, seenMsg(o, 'ntfy', true));
    else t.publish('seen/' + o.role, seenMsg(o, 'ntfy', leaving));
  }
  function ping(o, kind) {
    // ntfy pings only when MQTT can't reach anyone, to stay well inside ntfy's free limits
    if (kind === 'ntfy' && o.transports.some(t => t.kind === 'mqtt' && t.connected)) return;
    for (const t of o.transports) if (t.kind === kind && t.ready) sendSeen(o, t);
  }
  function publishMove() {
    const o = S.online;
    o.mine = o.recs[o.role] = { ...o.mine, v: Math.max(Date.now(), o.mine.v + 1), game: o.gameNo, moves: S.game.moves.slice(), again: false };
    saveRoom(o);
    publishMine(o);
    const g = S.game;
    sendAlert(o, g.winner ? (g.winner === 3 ? "It's a draw." : 'Game over. Tap to see the board.') : 'Your turn!');
  }
  function requestRematch() {
    const o = S.online;
    if (!o || !o.synced || !o.theirs) return;
    o.mine = o.recs[o.role] = { ...o.mine, v: Math.max(Date.now(), o.mine.v + 1), again: true };
    publishMine(o);
    if (!o.theirs.again) sendAlert(o, 'Your friend wants a rematch.');
    apply(o);
  }

  // ---- Presence and notifications ----
  function friendHere(o) {
    const s = o.seen[other(o.role)], t = o.theirs;
    return !!(s && t && s.id === t.id && s.ttl > 0 && Date.now() - s.t < s.ttl);
  }
  function updatePresence(o) {
    const here = friendHere(o);
    if (here && !o.here && o.synced) toast('Your friend is here · playing live');
    o.here = here;
    render();
  }
  function changed(o) { if (S.online === o) render(); }

  // Push to the friend's phone through the ntfy app, if they turned alerts on.
  function sendAlert(o, text) {
    const t = o.theirs;
    if (!NTFY || !t || !t.alert || friendHere(o) || !/^[A-Za-z0-9_-]{10,64}$/.test(t.alert)) return;
    fetch(NTFY + '/' + t.alert, {
      method: 'POST', body: text + ' (room ' + o.code + ')',
      headers: { Title: 'Ultimate Tic-Tac-Toe', Click: GAME_URL(o.code), Tags: 'video_game' },
    }).catch(() => {});
  }
  const baseTitle = document.title;
  function notify(o, text) {
    if (!document.hidden) { if (navigator.vibrate) navigator.vibrate(60); return; }
    document.title = '● ' + text + ' · ' + baseTitle;
    try {
      if (window.Notification && Notification.permission === 'granted') {
        const n = new Notification('Ultimate Tic-Tac-Toe', { body: text, icon: 'icon-192.png', tag: 'uttt-' + o.code });
        n.onclick = () => { window.focus(); n.close(); };
      }
    } catch (_) {}
  }
  let toastTimer = null;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.hidden = false;
    if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  function leaveOnline() {
    const o = S.online;
    S.online = null;
    if (o) {
      for (const t of o.transports) { try { sendSeen(o, t, true); } catch (_) {} }
      o.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
      clearTimeout(o.syncTimer);
      setTimeout(() => o.transports.forEach(t => t.close()), 300);
      saveRoom(o);
    }
    if (location.search) history.replaceState(null, '', location.pathname);
    renderGames();
  }
  function selectMode(mode) {
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    $('ai-setup').hidden = mode !== 'ai';
    $('online-setup').hidden = mode !== 'online';
    if (mode === 'online') refreshGames();
  }

  // Phones pause background tabs: tell the friend when we leave and come back.
  document.addEventListener('visibilitychange', () => {
    const o = S.online;
    if (!document.hidden) document.title = baseTitle;
    if (!o) return;
    if (document.hidden) { for (const t of o.transports) if (t.ready) sendSeen(o, t, true); return; }
    for (const t of o.transports) t.wake();
    for (const t of o.transports) if (t.ready) sendSeen(o, t);
    render();
  });
  addEventListener('pagehide', () => { const o = S.online; if (o) for (const t of o.transports) if (t.ready) sendSeen(o, t, true); });

  // ---- Turn alerts dialog ----
  $('alerts-open').addEventListener('click', () => {
    const o = S.online; if (!o) return;
    if (!o.alert) { o.alert = 'uttt-' + randomId() + randomId().slice(0, 6); saveRoom(o); }
    $('alert-topic').textContent = o.alert;
    $('alert-sub').href = NTFY + '/' + o.alert;
    $('alerts-on').checked = !!o.mine && o.mine.alert === o.alert;
    $('browser-on').checked = !!(window.Notification && Notification.permission === 'granted');
    $('browser-row').hidden = !window.Notification;
    $('alerts').showModal();
  });
  $('alerts-on').addEventListener('change', e => {
    const o = S.online; if (!o || !o.mine) return;
    o.mine = o.recs[o.role] = { ...o.mine, v: Math.max(Date.now(), o.mine.v + 1), alert: e.target.checked ? o.alert : null };
    saveRoom(o); publishMine(o); render();
  });
  $('browser-on').addEventListener('change', async e => {
    if (!e.target.checked || !window.Notification) return;
    try { e.target.checked = (await Notification.requestPermission()) === 'granted'; } catch (_) { e.target.checked = false; }
  });
  $('alert-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('alert-topic').textContent); $('alert-copy').textContent = 'Copied'; setTimeout(() => { $('alert-copy').textContent = 'Copy'; }, 1500); } catch (_) {}
  });

  // ---- Your games (menu) ----
  function gameLine(r) {
    const d = derive(r.recs || {}, r.role);
    if (!d) return { text: 'Joining…', mine: false };
    if (!d.theirs) return { text: 'Waiting for your friend', mine: false };
    const g = (() => { try { return Game.fromMoves(d.moves); } catch (_) { return new Game(); } })();
    if (g.winner === 3) return { text: 'Draw', mine: false };
    if (g.winner) return { text: g.winner === d.me ? 'You won' : 'Your friend won', mine: false };
    return g.turn === d.me ? { text: 'Your turn', mine: true } : { text: "Friend's turn", mine: false };
  }
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
  }
  function renderGames() {
    const list = $('games'), rooms = savedRooms().slice(0, 8);
    $('games-box').hidden = !rooms.length;
    list.innerHTML = '';
    for (const r of rooms) {
      const st = gameLine(r);
      const li = document.createElement('li');
      li.innerHTML = `<button class="game-open${st.mine ? ' yours' : ''}"><b>${r.code}</b><span>${st.text}</span><small>${ago(r.t || 0)}</small></button>` +
        `<button class="game-del" aria-label="Forget room ${r.code}">×</button>`;
      li.firstChild.addEventListener('click', () => openRoom(r.code, false));
      li.lastChild.addEventListener('click', () => { try { localStorage.removeItem(roomKey(r.code)); } catch (_) {} renderGames(); });
      list.appendChild(li);
    }
  }
  // Check ntfy's cache for news in saved games, and keep their records fresh there.
  let refreshing = false;
  async function refreshGames() {
    renderGames();
    if (!NTFY || refreshing) return;
    refreshing = true;
    const rooms = savedRooms().slice(0, 8);
    await Promise.all(rooms.map(async r => {
      try {
        const res = await fetch(NTFY + '/' + ntfyTopic(r.code) + '/json?poll=1&since=12h');
        const lines = (await res.text()).split('\n').filter(Boolean);
        let changed = false;
        for (const line of lines) {
          let m, b; try { m = JSON.parse(line); b = JSON.parse(m.message); } catch (_) { continue; }
          if (!b || (b.k !== 'host' && b.k !== 'guest') || !validRec(b.d)) continue;
          const cur = r.recs[b.k];
          if (!cur || b.d.v > cur.v) { r.recs[b.k] = b.d; changed = true; }
        }
        const mine = r.recs[r.role];
        const g = derive(r.recs, r.role);
        const over = g && (() => { try { return !!Game.fromMoves(g.moves).winner; } catch (_) { return true; } })();
        if (mine && mine.id === r.id && !over && Date.now() - (r.pub || 0) > NTFY_REFRESH) {
          await fetch(NTFY + '/' + ntfyTopic(r.code), { method: 'POST', body: JSON.stringify({ k: r.role, d: mine }) });
          r.pub = Date.now(); changed = true;
        }
        if (changed) { const keepT = r.t; storeRoom({ ...r, t: keepT }); }
      } catch (_) {}
    }));
    refreshing = false;
    if (!S.online) renderGames();
  }

  $('create-room').addEventListener('click', () => openRoom(randomCode(), true));
  $('join-form').addEventListener('submit', e => { e.preventDefault(); openRoom($('join-code').value, false); });
  $('join-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('share-link').addEventListener('click', async () => {
    const o = S.online; if (!o) return;
    const url = GAME_URL(o.code);
    const text = `Play Ultimate Tic-Tac-Toe with me! Room ${o.code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Ultimate Tic-Tac-Toe', text, url });
      else { await navigator.clipboard.writeText(url); $('invite-msg').textContent = 'Link copied. Send it to your friend.'; }
    } catch (_) { /* share sheet closed */ }
  });

  // Opened from an invite link, or reloaded during a game?
  const room = new URLSearchParams(location.search).get('room');
  // If the phone reloaded the page (or relaunched the home-screen app) mid-game, go straight back.
  const resume = (() => { try { return localStorage.getItem('uttt-resume'); } catch (_) { return null; } })();
  if (room) { selectMode('online'); openRoom(room, false); }
  else if (resume && loadRoom(resume)) { selectMode('online'); openRoom(resume, false); }
  else renderGames();
})();
