// Friends, chat and voice calls. Talks to the account server's /ws/social (overdrive/server/social.py).
// Only friends can message or call each other. Uses the helpers in app.js ($, S, esc, toast, modal...).
'use strict';
const Social = (() => {
  const X = { status: 'off', friends: [], incoming: [], outgoing: [], blocked: [], call: null, ring: null, open: false, chat: null, msgs: {}, drafts: {}, game: null };
  let ws = null, want = false, tries = 0, timer = 0, ringer = 0, typingAt = 0, typingOff = 0;
  const low = (s) => String(s || '').toLowerCase();
  const friend = (n) => X.friends.find((f) => low(f.name) === low(n));
  const send = (m) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
  const pic = (p) => esc(p.avatar ? (/^https?:/.test(p.avatar) ? p.avatar : S.server.url + p.avatar) : letterAvatar(p.name));
  const face = (p, on) => `<span class="so-face ${on === undefined ? '' : on ? 'on' : 'off'}"><img src="${pic(p)}" alt=""></span>`;
  const I = {
    people: '<svg viewBox="0 0 24 24"><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-7 2-7 5v2h14v-2c0-3-3-5-7-5Zm8-2a3.2 3.2 0 1 0-1.700-5.900 5.800 5.800 0 0 1-.1 5.500c.5.300 1.100.400 1.800.400Zm.5 2c-.6 0-1.100 0-1.600.100 1.300 1.100 2.100 2.600 2.100 4.400V20h4v-2c0-2.800-2-5-4.500-5Z"/></svg>',
    call: '<svg viewBox="0 0 24 24"><path d="M6.600 10.800a15 15 0 0 0 6.600 6.600l2.200-2.200c.3-.3.7-.4 1-.2 1.100.4 2.300.6 3.600.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.300.2 2.500.6 3.600.1.300 0 .7-.2 1z"/></svg>',
    end: '<svg viewBox="0 0 24 24"><path transform="rotate(135 12 12)" d="M6.600 10.800a15 15 0 0 0 6.600 6.600l2.200-2.200c.3-.3.7-.4 1-.2 1.100.4 2.300.6 3.600.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.300.2 2.500.6 3.600.1.300 0 .7-.2 1z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><path d="M12 15a3.500 3.500 0 0 0 3.500-3.500v-6a3.500 3.500 0 0 0-7 0v6A3.500 3.500 0 0 0 12 15Zm6-3.500a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.900V22h2v-2.600a8 8 0 0 0 7-7.900z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="m6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M14.500 5 16 6.500 10.500 12l5.500 5.500-1.500 1.500-7-7z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="m3 20 18-8L3 4v6l12 2-12 2z"/></svg>',
  };

  // ------------------------------------------------------------------------------------------------ connection
  const signedIn = () => !!(S.session && S.session.token);
  async function connect() {
    clearTimeout(timer);
    if (!want || !signedIn() || ws) return;
    X.status = 'connecting'; paint();
    if (tries || !S.server.url) await findServer();                  // the server's address can change, so look it up again
    if (!want || !signedIn() || ws) return;
    if (!S.server.url || S.server.status === 'down') return again();
    let hello = false; const sock = ws = new WebSocket(S.server.url.replace(/^http/, 'ws') + '/ws/social');
    sock.binaryType = 'arraybuffer';
    const slow = setTimeout(() => { if (!hello) sock.close(); }, 12000);
    sock.onopen = () => sock.send(JSON.stringify({ t: 'auth', token: S.session && S.session.token }));
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      if (typeof e.data !== 'string') { Voice.hear(new Uint8Array(e.data)); return; }
      const m = JSON.parse(e.data);
      if (m.t === 'hello') { hello = true; tries = 0; X.status = 'on'; if (X.game) send({ t: 'playing', game: X.game }); if (X.chat) send({ t: 'history', to: X.chat }); }
      on(m);
    };
    sock.onclose = () => {
      clearTimeout(slow); if (ws !== sock) return; ws = null;
      if (X.call) toast(null, 'Call ended', 'The connection to the Ruff Dogs servers dropped.');
      endCall(); stopRing(); again();
    };
  }
  function again() {
    if (!want || X.status === 'elsewhere') { paint(); return; }
    X.status = 'down'; tries++; paint();
    timer = setTimeout(connect, Math.min(120, 3 * 1.8 ** (tries - 1)) * 1000 * (0.8 + Math.random() * 0.4));
  }
  function start() { stop(); want = signedIn(); tries = 0; paint(); if (want) connect(); }
  function stop() {
    want = false; clearTimeout(timer); const s = ws; ws = null; if (s) s.close();
    endCall(); stopRing(); clearTimeout(typingOff);
    Object.assign(X, { status: 'off', friends: [], incoming: [], outgoing: [], blocked: [], chat: null, msgs: {}, drafts: {}, typing: null }); show(false); paint();
  }

  // ------------------------------------------------------------------------------------------------ news from the server
  const looking = (n) => X.open && low(X.chat) === low(n) && document.hasFocus();
  function on(m) {
    if (m.t === 'state') {
      Object.assign(X, { friends: m.friends, incoming: m.incoming, outgoing: m.outgoing, blocked: m.blocked });
      if (X.chat && !friend(X.chat)) X.chat = null;                  // no longer friends
      paint(); seen();
    } else if (m.t === 'dm') {
      const k = low(m.with), l = X.msgs[k] || (X.msgs[k] = []);
      if (!l.some((x) => x.id === m.msg.id)) l.push(m.msg);
      if (low(X.typing) === k) X.typing = null;
      if (low(m.msg.from) === k && !looking(m.with)) { if (!X.open || low(X.chat) !== k) note(friend(m.with) || { name: m.with }, m.with, m.msg.text, () => openChat(m.with)); Voice.beep([[660, 0, 0.12], [880, 0.09, 0.18]]); }
      paintMsgs(); seen();
    } else if (m.t === 'history') { X.msgs[low(m.with)] = m.msgs; paintMsgs(); seen(); }
    else if (m.t === 'typing') { X.typing = m.from; paintTyping(); clearTimeout(typingOff); typingOff = setTimeout(() => { X.typing = null; paintTyping(); }, 3500); }
    else if (m.t === 'requested') { note(m.from, 'Friend request', `${m.from.name} wants to be your friend.`, () => { X.chat = null; show(true); }); Voice.beep([[520, 0, 0.14], [780, 0.12, 0.2]]); }
    else if (m.t === 'notice') toast(null, 'Friends', m.msg);
    else if (m.t === 'error') {
      if (m.re === 'request' && X.open && !X.chat) { const e = $('#so-err'); if (e) e.textContent = m.msg; } else toast(null, "That didn't work", m.msg);
    }
    else if (m.t === 'ring') {
      X.ring = m; paintRing(); clearInterval(ringer);
      const r = () => Voice.beep([[587, 0, 0.25], [740, 0.18, 0.25], [880, 0.36, 0.4]], 0.11); r(); ringer = setInterval(r, 2200);
    }
    else if (m.t === 'ring.stop') { if (X.ring && X.ring.id === m.id) stopRing(); }
    else if (m.t === 'call') onCall(m);
    else if (m.t === 'call.end') { if (X.call) Voice.beep([[440, 0, 0.14], [330, 0.12, 0.22]]); endCall(); }
    else if (m.t === 'kicked') { X.status = 'elsewhere'; paint(); }
    else if (m.t === 'denied') { want = false; X.status = 'off'; toast(null, 'Signed out', 'Please sign in to your Ruff Dogs account again.'); signOut(); }
  }
  function seen() { const f = X.chat && friend(X.chat); if (f && f.unread && looking(f.name)) send({ t: 'read', to: f.name }); }
  window.addEventListener('focus', seen);
  function note(who, title, text, click) {
    if (!S.settings.notify) return;
    const t = document.createElement('div'); t.className = 'toast so-note';
    t.innerHTML = `${face(who)}<div><b>${esc(title)}</b><span>${esc(text.length > 90 ? text.slice(0, 90) + '…' : text)}</span></div>`;
    t.onclick = () => { t.remove(); click(); }; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 6000);
  }

  // ------------------------------------------------------------------------------------------------ calls
  function onCall(m) {
    const was = X.call; X.call = Object.assign(m, { muted: !!(m.members.find((p) => low(p.name) === low(S.session.name)) || {}).muted });
    if (!was) {
      stopRing();
      Voice.start((b) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 12000) ws.send(b); })
        .catch((e) => { toast(null, e.listening ? 'Microphone' : 'Voice chat', e.message); if (!e.listening) send({ t: 'call.leave' }); });
    } else if (m.members.length > was.members.length) Voice.beep([[523, 0, 0.12], [784, 0.1, 0.2]]);
    Voice.keep(m.members.map((p) => p.name)); paint();
  }
  function endCall() { Voice.stop(); if (X.call) { X.call = null; paint(); } }
  function stopRing() { clearInterval(ringer); if (X.ring) { X.ring = null; paintRing(); } }
  const shine = {};
  Voice.onLevel = (k, l) => {
    const n = k || low(S.session && S.session.name);
    if (l > 0.012) { clearTimeout(shine[n]); document.querySelectorAll('[data-talk]').forEach((e) => { if (e.dataset.talk === n) e.classList.add('talk'); });
      shine[n] = setTimeout(() => document.querySelectorAll('[data-talk]').forEach((e) => { if (e.dataset.talk === n) e.classList.remove('talk'); }), 250); }
  };
  function mute() { if (!X.call) return; Voice.muted = !X.call.muted; X.call.muted = Voice.muted; send({ t: 'call.mute', on: Voice.muted }); paintDock(); }

  // ------------------------------------------------------------------------------------------------ drawing
  function build() {
    if ($('#social')) return;
    const b = document.createElement('button'); b.className = 'icon-btn'; b.id = 'so-btn'; b.title = 'Friends'; b.innerHTML = I.people + '<b hidden></b>';
    b.onclick = () => show(!X.open); $('.top-right').insertBefore(b, $('#me-chip'));
    const p = document.createElement('aside'); p.id = 'social'; p.hidden = true; document.body.append(p);
    for (const id of ['so-dock', 'so-ring']) { const d = document.createElement('div'); d.id = id; d.hidden = true; document.body.append(d); }
    p.addEventListener('click', click); $('#so-dock').addEventListener('click', click); $('#so-ring').addEventListener('click', click);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && X.open && $('#modal').hidden) { if (X.chat) closeChat(); else show(false); } });
  }
  function show(on) { build(); X.open = on; $('#social').hidden = !on; $('#so-btn').classList.toggle('on', on); document.body.classList.toggle('so-open', on); paint(); seen(); }
  function openChat(n) {
    const f = friend(n); if (!f) return; X.chat = f.name; X.open || show(true); paint(); paintMsgs(true); send({ t: 'history', to: f.name }); seen();
    const i = $('#so-text'); if (i) i.focus();
  }
  function closeChat() { X.chat = null; paint(); }
  function paint() {
    if (!$('#top') || !S.session) { if ($('#social')) { $('#social').hidden = true; $('#so-dock').hidden = $('#so-ring').hidden = true; } return; }
    build();
    const n = X.incoming.length + X.friends.reduce((a, f) => a + f.unread, 0), b = $('#so-btn b'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
    paintDock(); paintRing();
    const p = $('#social'); p.hidden = !X.open; if (!X.open) return;
    const kind = X.status !== 'on' ? 'off' : X.chat ? 'chat:' + low(X.chat) : 'list';
    if (p.dataset.kind !== kind) {                                    // build each screen once, so typing is never wiped by an update
      p.dataset.kind = kind;
      p.innerHTML = kind === 'off' ? '<div class="so-head"><h3>Friends</h3><button class="so-ic" data-so="close" title="Close">' + I.x + '</button></div><div class="so-empty" id="so-off"></div>'
        : kind === 'list' ? `<div class="so-head"><h3>Friends</h3><button class="so-ic" data-so="close" title="Close">${I.x}</button></div>
          <form class="so-add"><input id="so-add" maxlength="16" placeholder="Add a friend by username" autocomplete="off" spellcheck="false"><button class="btn play small">ADD</button></form><div class="so-err" id="so-err"></div><div class="so-list" id="so-list"></div>`
        : `<div class="so-head" id="so-who"></div><div class="so-msgs" id="so-msgs"></div><div class="so-typing" id="so-typing"></div>
          <form class="so-send"><input id="so-text" maxlength="240" placeholder="Message ${esc(X.chat)}" autocomplete="off"><button class="so-ic gold" title="Send">${I.send}</button></form>`;
      wireForms(p); if (X.chat && kind !== 'off') paintMsgs(true);
    }
    if (kind === 'off') $('#so-off').innerHTML = !signedIn() ? '<b>Sign in to add friends</b><p>Guests can play every game, but friends, chat and calls need a free Ruff Dogs account.</p><button class="btn play small" data-so="signin">SIGN IN</button>'
      : X.status === 'elsewhere' ? '<b>You\'re signed in somewhere else</b><p>Friends and chat work on one computer at a time.</p><button class="btn play small" data-so="here">USE IT HERE</button>'
      : X.status === 'connecting' && !tries ? '<p>Connecting…</p>' : '<b>Can\'t reach the Ruff Dogs servers</b><p>Friends will show up here as soon as they\'re back. Trying again by itself.</p><button class="btn ghost small" data-so="retry">TRY NOW</button>';
    else if (kind === 'list') paintList(); else paintWho();
  }
  const where = (f) => !f.online ? 'Offline' : f.game ? 'Playing ' + ((S.byId[f.game] || {}).title || 'a game') : f.inCall ? 'In a call' : 'Online';
  function paintList() {
    const row = (p, sub, btns, cls = '') => `<div class="so-row ${cls}" data-n="${esc(p.name)}">${face(p, p.online)}<div class="tx"><b>${esc(p.name)}</b><span>${esc(sub)}</span></div>${btns}</div>`;
    const sec = (t, l) => l.length ? `<h4>${t} <i>${l.length}</i></h4>${l.join('')}` : '';
    const fs = [...X.friends].sort((a, b) => a.name.localeCompare(b.name));
    const fr = (f) => row(f, where(f), `${f.unread ? `<em>${f.unread}</em>` : ''}${f.online && !f.inCall && !inCall(f.name) ? `<button class="so-ic" data-so="call" title="Call ${esc(f.name)}">${I.call}</button>` : ''}<button class="so-ic" data-so="more" title="More">${ICON.dots}</button>`, 'chat ' + (f.online ? '' : 'dim'));
    $('#so-list').innerHTML = sec('Friend requests', X.incoming.map((p) => row(p, 'Wants to be your friend', '<button class="btn play small" data-so="accept">ACCEPT</button><button class="so-ic" data-so="decline" title="Decline">' + I.x + '</button>')))
      + sec('Online', fs.filter((f) => f.online).map(fr)) + sec('Offline', fs.filter((f) => !f.online).map(fr))
      + sec('Sent requests', X.outgoing.map((p) => row(p, 'Waiting for an answer', '<button class="btn ghost small" data-so="cancel">CANCEL</button>')))
      + sec('Blocked', X.blocked.map((p) => row(p, "Can't contact you", '<button class="btn ghost small" data-so="unblock">UNBLOCK</button>')))
      + (X.friends.length || X.incoming.length || X.outgoing.length ? '' : '<div class="so-empty"><b>No friends here yet</b><p>Type a friend\'s Ruff Dogs username above. Once they accept, you can chat and call each other.</p></div>');
  }
  const inCall = (n) => X.call && (X.call.members.some((p) => low(p.name) === low(n)) || X.call.ringing.some((p) => low(p.name) === low(n)));
  function paintWho() {
    const f = friend(X.chat); if (!f) return;
    $('#so-who').innerHTML = `<button class="so-ic" data-so="back" title="Back">${I.back}</button>${face(f, f.online)}<div class="tx"><b>${esc(f.name)}</b><span>${esc(where(f))}</span></div>
      ${f.online && !f.inCall && !inCall(f.name) ? `<button class="so-ic" data-so="call" title="Call">${I.call}</button>` : ''}<button class="so-ic" data-so="more" title="More">${ICON.dots}</button><button class="so-ic" data-so="close" title="Close">${I.x}</button>`;
    $('#so-who').dataset.n = f.name;
  }
  function paintMsgs(jump) {
    const box = $('#so-msgs'); if (!box || !X.chat) return;
    const l = X.msgs[low(X.chat)], low_ = box.scrollHeight - box.scrollTop - box.clientHeight < 60; let day = '', prev = null;
    box.innerHTML = !l ? '' : !l.length ? `<div class="so-empty"><p>Say hi to ${esc(X.chat)}! Only the two of you see this chat.</p></div>` : l.map((m) => {
      const d = new Date(m.ts * 1000), dd = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), mine = low(m.from) !== low(X.chat);
      const head = dd !== day ? `<div class="day">${dd}</div>` : '', gap = head || !prev || prev.from !== m.from || m.ts - prev.ts > 300; day = dd; prev = m;
      return `${head}<div class="msg ${mine ? 'me' : ''} ${gap ? 'gap' : ''}"><span>${esc(m.text)}</span><time>${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time></div>`;
    }).join('');
    if (jump || low_) box.scrollTop = box.scrollHeight;
    paintTyping();
  }
  function paintTyping() { const t = $('#so-typing'); if (t) t.textContent = X.typing && low(X.typing) === low(X.chat) ? `${X.typing} is typing…` : ''; }
  function paintDock() {
    const d = $('#so-dock'); if (!d) return; const c = X.call; d.hidden = !c; if (!c) { d.innerHTML = ''; return; }
    d.innerHTML = `<div class="ppl">${c.members.map((p) => `<div class="p" data-talk="${esc(low(p.name))}" data-n="${esc(p.name)}" ${low(p.name) === low(S.session.name) ? '' : 'data-so="vol" role="button" title="Volume"'}>${face(p)}<span>${esc(p.name)}${p.muted ? ' (muted)' : ''}</span></div>`).join('')}
      ${c.ringing.map((p) => `<div class="p wait">${face(p)}<span>Calling ${esc(p.name)}…</span></div>`).join('')}</div>
      <div class="acts"><button class="btn small ${c.muted ? 'stop' : 'ghost'}" data-so="mute">${I.mic} ${c.muted ? 'UNMUTE' : 'MUTE'}</button><button class="btn ghost small" data-so="mic">MIC</button><button class="btn ghost small" data-so="invite">ADD</button><button class="btn stop small" data-so="hang">${I.end} LEAVE</button></div>`;
  }
  function paintRing() {
    const d = $('#so-ring'); if (!d) return; const r = X.ring; d.hidden = !r; if (!r) { d.innerHTML = ''; return; }
    d.innerHTML = `${face(r.from)}<div class="tx"><b>${esc(r.from.name)} is calling</b><span>${r.others.length ? 'With ' + esc(r.others.join(', ')) : 'Voice call'}</span></div><button class="btn install small" data-so="answer">${I.call} ANSWER</button><button class="btn stop small" data-so="nope">DECLINE</button>`;
  }

  // ------------------------------------------------------------------------------------------------ buttons
  function wireForms(p) {
    const a = p.querySelector('.so-add'), s = p.querySelector('.so-send');
    if (a) a.onsubmit = (e) => {
      e.preventDefault(); const i = $('#so-add'), n = i.value.trim(), er = $('#so-err'); er.textContent = ''; if (!n) return;
      if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { er.textContent = 'Usernames are 3 to 16 letters, numbers or _'; return; }
      if (send({ t: 'request', to: n })) i.value = '';
    };
    if (s) {
      const i = $('#so-text'), k = low(X.chat), to = X.chat; i.value = X.drafts[k] || '';
      i.oninput = () => { X.drafts[k] = i.value; if (i.value && Date.now() - typingAt > 2500) { typingAt = Date.now(); send({ t: 'typing', to }); } };
      s.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim(); if (t && send({ t: 'dm', to, text: t })) { i.value = ''; delete X.drafts[k]; typingAt = 0; } };
    }
  }
  function ask(title, text, yes, go) {
    const m = modal('social', '', `<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="acts"><button class="btn ghost small" data-close>CANCEL</button><button class="btn stop small" id="so-yes">${yes}</button></div>`);
    m.querySelector('#so-yes').onclick = () => { closeModal(); go(); };
  }
  function more(n) {
    const m = modal('social', '', `<h3>${esc(n)}</h3><div style="display:grid;gap:8px"><button class="btn ghost small" id="so-m">MESSAGE</button><button class="btn ghost small" id="so-u">REMOVE FRIEND</button><button class="btn stop small" id="so-b">BLOCK</button></div><div class="acts"><button class="btn ghost small" data-close>CLOSE</button></div>`);
    m.querySelector('#so-m').onclick = () => { closeModal(); openChat(n); };
    m.querySelector('#so-u').onclick = () => ask(`Remove ${n}?`, "You won't be able to chat or call until one of you sends a new friend request.", 'REMOVE', () => send({ t: 'unfriend', to: n }));
    m.querySelector('#so-b').onclick = () => ask(`Block ${n}?`, "They'll be removed from your friends and can't send you requests, messages or calls. They aren't told.", 'BLOCK', () => send({ t: 'block', to: n }));
  }
  async function pickMic() {
    const l = await Voice.mics().catch(() => []), cur = store.get('rd_mic', '');
    const m = modal('social', '', `<h3>Microphone</h3><p>${l.length ? 'Pick the one you talk into.' : 'No microphone found. Plug one in and try again.'}</p><div style="display:grid;gap:8px">${l.map((d, i) => `<button class="btn small ${d.deviceId === cur || (!cur && i === 0) ? 'play' : 'ghost'}" data-mic="${esc(d.deviceId)}">${esc(d.label || 'Microphone ' + (i + 1))}</button>`).join('')}</div><div class="acts"><button class="btn ghost small" data-close>CLOSE</button></div>`);
    m.querySelectorAll('[data-mic]').forEach((b) => b.onclick = () => { closeModal(); Voice.useMic(b.dataset.mic === 'default' ? '' : b.dataset.mic).catch(() => toast(null, 'Microphone', "Couldn't use that microphone.")); });
  }
  function volume(n) {
    const m = modal('social', '', `<h3>${esc(n)}'s volume</h3><p>Only changes what you hear.</p><input type="range" min="0" max="2" step="0.05" value="${Voice.volume(n)}" style="width:100%"><div class="acts"><button class="btn ghost small" data-close>DONE</button></div>`);
    m.querySelector('input').oninput = (e) => Voice.volume(n, +e.target.value);
  }
  function invite() {
    const l = X.friends.filter((f) => f.online && !f.inCall && !inCall(f.name));
    const m = modal('social', '', `<h3>Add to call</h3><p>${l.length ? 'Pick a friend to ring.' : 'None of your other friends are online right now.'}</p><div style="display:grid;gap:8px">${l.map((f) => `<button class="btn ghost small" data-inv="${esc(f.name)}">${esc(f.name)}</button>`).join('')}</div><div class="acts"><button class="btn ghost small" data-close>CLOSE</button></div>`);
    m.querySelectorAll('[data-inv]').forEach((b) => b.onclick = () => { closeModal(); send({ t: 'call.start', to: b.dataset.inv }); });
  }
  function click(e) {
    const b = e.target.closest('[data-so]'), host = e.target.closest('[data-n]'), n = host && host.dataset.n;
    if (!b) { if (host && host.classList.contains('chat')) openChat(n); return; }
    const a = b.dataset.so;
    if (a === 'close') show(false); else if (a === 'back') closeChat();
    else if (a === 'signin') { show(false); showLogin(); }
    else if (a === 'here') { X.status = 'off'; start(); show(true); }
    else if (a === 'retry') connect();
    else if (['accept', 'decline', 'cancel', 'unblock'].includes(a)) send({ t: a, to: n });
    else if (a === 'call') send({ t: 'call.start', to: n });
    else if (a === 'more') more(n); else if (a === 'vol') volume(n);
    else if (a === 'mute') mute(); else if (a === 'mic') pickMic(); else if (a === 'invite') invite();
    else if (a === 'hang') { send({ t: 'call.leave' }); endCall(); }
    else if (a === 'answer') { const id = X.ring.id; stopRing(); if (X.call) endCall(); send({ t: 'call.accept', id }); }
    else if (a === 'nope') { send({ t: 'call.decline', id: X.ring.id }); stopRing(); }
  }
  return { start, stop, show, X, playing(id) { X.game = id || null; send({ t: 'playing', game: X.game }); } };
})();
