/* ===== Firewall Run · host (teacher / projector) ===== */
let G = null;          // authoritative game state, lives in the teacher's page
let V = {};            // refs to live DOM bits of the current host screen
let SEQ = 0, HTIMER = null, HBT = null, BOTT = [];
const FAST = () => (window.__FR_FAST ? 0.06 : 1);   // test hook only
const BOTNAMES = ['Byte', 'Pixel', 'Loop', 'Debug', 'Array', 'Cache', 'Stack', 'Heap', 'Node', 'Ping', 'Ctrl', 'Sudo', 'Null', 'Void', 'Main', 'Cout', 'Shift', 'Tab', 'Alt', 'Kernel'];

function mount(...nodes) { $('#app').replaceChildren(...nodes); }
function newGame() {
  return {
    code: genCode(), n: 30, pass: 75, tm: 1, started: false, roster: {},
    si: 0, att: 0, queue: [], qi: 0, phase: 'lobby', qseq: 0, ord: [0, 1, 2, 3], slot: {},
    qstart: 0, qlen: 0, cur: { a: {}, at: {} }, ok: {}, first: {}, xp: {}, gain: {}, streak: {}, ts: {},
    hist: [], firstPct: {}, rv: null, se: null, sc: {}, prevPct: 0, savedAt: Date.now()
  };
}
function saveHost() { if (G) { G.savedAt = Date.now(); LS.set('fr_host', G); } }
function rosterIds() { return Object.keys(G.roster); }
function okCount(qid) { const m = G.ok[qid] || {}; return Object.keys(m).filter(p => G.roster[p]).length; }
function stageOk(si) { return STAGES[si].qs.reduce((s, qid) => s + okCount(qid), 0); }
function stageTotal(si) { return rosterIds().length * STAGES[si].qs.length; }
function pctNow() { const t = stageTotal(G.si); return t ? stageOk(G.si) / t * 100 : 0; }
function needPts(si) { return Math.ceil(G.pass * stageTotal(si) / 100); }

async function hostOpen(resume) {
  G = resume || newGame();
  document.body.className = 'host';
  mount(h('div', { class: 'center' }, h('div', { class: 'card lock' }, h('i', { class: 'spin' }), 'กำลังเปิดห้อง ' + G.code + ' …')));
  const r = await connectRoom(G.code);
  if (r) { try { r.onPeers(onPeers); } catch (e) { RT.err = 'onPeers: ' + e; } }
  clearInterval(HTIMER); HTIMER = setInterval(hostTick, 250);
  clearInterval(HBT); HBT = setInterval(pub, 1000);
  renderHost(); pub(); saveHost();
}
function hostLeave() {
  clearInterval(HTIMER); clearInterval(HBT); clearBots();
  try { RT.room && RT.room.leave && RT.room.leave(); } catch (e) { /* ignore */ }
  RT.room = null; G = null;
}

/* ---------- presence in: students join + answer ---------- */
function onPeers(list) {
  if (!G) return;
  const ps = readPeers(list); let changed = false; const seen = {};
  for (const { st } of ps) {
    if (st.role !== 'p' || st.room !== G.code) continue;
    seen[st.pid] = 1;
    if (!G.started) {
      const nm = cleanName(st.name); if (!nm) continue;
      if (!G.roster[st.pid] && rosterIds().length < 60) {
        let name = nm, k = 2;
        while (rosterIds().some(p => G.roster[p].name === name)) name = nm.slice(0, 12) + ' ' + (k++);
        G.roster[st.pid] = { name }; changed = true;
      }
    } else if (G.phase === 'q' && G.roster[st.pid]) {
      if (st.k === G.qseq && Number.isInteger(st.c) && st.c >= 0 && st.c < 4 && G.cur.a[st.pid] === undefined) {
        G.cur.a[st.pid] = st.c; G.cur.at[st.pid] = clamp(Number(st.ts) || 0, 0, G.qlen * 1000); changed = true;
      }
    }
  }
  if (!G.started) for (const pid of rosterIds()) if (!G.roster[pid].bot && !seen[pid]) { delete G.roster[pid]; changed = true; }
  if (changed) onHostChange();
}
function onHostChange() {
  saveHost();
  if (G.phase === 'lobby') patchLobby();
  else if (G.phase === 'q') { patchQ(); maybeClose(); }
}
function maybeClose() {
  if (G.phase !== 'q') return;
  const ids = rosterIds();
  if (ids.length && ids.every(p => G.cur.a[p] !== undefined) && Date.now() - G.qstart > 1200) closeQuestion();
}
function onEmitErr() {
  const b = $('#emitErr'); if (!b) return;
  b.hidden = !RT.emitErr;
  b.textContent = RT.emitErr ? 'ส่งสัญญาณถึงนักเรียนไม่ได้: ' + RT.emitErr + ' (ต้องเปิดหน้านี้ด้วยบัญชีเจ้าของ)' : '';
}

/* ---------- broadcast out ---------- */
const bytesOf = o => new TextEncoder().encode(JSON.stringify(o)).length;
function xpArr(ros) { return ros.map(p => [G.xp[p] || 0, G.gain[p] || 0, G.streak[p] || 0]); }
function board(k) {
  return Object.keys(G.roster).map(p => [G.roster[p].name, G.xp[p] || 0]).sort((a, b) => b[1] - a[1]).slice(0, k);
}
function clsInfo() {
  const t = stageTotal(G.si), ok = stageOk(G.si);
  return { ok, tot: t, pct: t ? ok / t * 100 : 0, need: needPts(G.si), prev: G.prevPct };
}
function finalInfo() {
  const N = rosterIds().length; let c = 0, t = 0;
  for (const qid of Object.keys(G.first)) for (const p of Object.keys(G.first[qid])) if (G.roster[p]) { c += G.first[qid][p]; t++; }
  return {
    stages: G.hist.map(x => [x.si, Math.round(x.pct), x.att, x.passed ? 1 : 0, x.skipped ? 1 : 0, Math.round(x.first == null ? x.pct : x.first)]),
    topics: Object.entries(G.ts).map(([k, v]) => [k, v.c, v.t]), firstPct: t ? c / t * 100 : 0, n: N
  };
}
/* The room runtime allows ~4 KB, 64 entries per array and identifier-style keys per message, so players are addressed by their index in `ros`. */
function buildS() {
  const ros = rosterIds();
  const S = { k: 'g', v: 1, seq: ++SEQ, code: G.code, ph: G.phase, started: G.started, n: ros.length, want: G.n, ros, pass: G.pass };
  if (G.phase === 'lobby') { S.players = ros.map(p => G.roster[p].name); return fit(S); }
  S.si = G.si; S.att = G.att; S.qn = G.queue.length; S.qi = G.qi; S.cls = clsInfo();
  if (G.phase === 'intro') S.rq = G.queue.slice();
  if (G.phase === 'q' || G.phase === 'reveal') {
    S.qid = G.queue[G.qi]; S.qk = G.qseq; S.ord = G.ord; S.tot = G.qlen;
    if (G.phase === 'q') { S.left = Math.max(0, G.qlen - (Date.now() - G.qstart) / 1000); S.ans = ros.map((p, i) => G.cur.a[p] !== undefined ? i : -1).filter(i => i >= 0); }
    else { S.rv = G.rv; S.xp = xpArr(ros); }
  }
  if (G.phase === 'stageEnd') { const se = G.se; S.se = { passed: se.passed, pct: se.pct, okSum: se.okSum, total: se.total, need: se.need, replay: se.replay, maxPct: se.maxPct }; S.xp = xpArr(ros); S.sc = ros.map(p => G.sc[p] || 0); S.board = board(5); }
  if (G.phase === 'final') { S.fin = finalInfo(); S.xp = xpArr(ros); S.board = board(5); }
  return fit(S);
}
function fit(S) {                                   // keep under the runtime's per-message limit by dropping nice-to-have fields
  for (const k of ['players', 'board', 'sc', 'xp']) { if (bytesOf(S) <= 3800) break; delete S[k]; }
  return S;
}
function pub() { if (G && RT.room) emitG(buildS()); }

/* ---------- game flow ---------- */
function startGame() {
  if (!rosterIds().length) return;
  G.started = true; G.n = rosterIds().length; G.si = 0; G.att = 0;
  G.queue = STAGES[0].qs.slice(); G.qi = 0; G.phase = 'intro';
  saveHost(); renderHost(); pub();
}
function openQuestion() {
  const qid = G.queue[G.qi], q = BY_ID[qid];
  G.qseq++; G.ord = makeOrd(G.code, G.si, G.att, qid, G.slot[qid]); G.slot[qid] = G.ord.indexOf(q.a);
  G.cur = { a: {}, at: {} }; G.qlen = Math.round(q.t * G.tm); G.qstart = Date.now();
  G.prevPct = pctNow(); G.rv = null; G.phase = 'q';
  planBots(q); saveHost(); renderHost(); pub();
}
function closeQuestion() {
  if (!G || G.phase !== 'q') return;
  clearBots();
  const qid = G.queue[G.qi], q = BY_ID[qid], ids = rosterIds();
  const dist = [0, 0, 0, 0]; let okc = 0; G.gain = {};
  G.first[qid] = G.first[qid] || {};
  for (const pid of ids) {
    const c = G.cur.a[pid], right = c === q.a;
    if (c !== undefined) dist[c]++;
    if (G.first[qid][pid] === undefined) G.first[qid][pid] = right ? 1 : 0;
    if (G.att === 0) { const t = (G.ts[q.tp] = G.ts[q.tp] || { c: 0, t: 0 }); t.t++; if (right) t.c++; }
    if (right) {
      okc++; G.ok[qid] = G.ok[qid] || {}; G.ok[qid][pid] = 1;
      const ms = G.cur.at[pid] != null ? G.cur.at[pid] : G.qlen * 1000;
      const sp = Math.round(50 * Math.max(0, 1 - ms / (G.qlen * 1000)));
      const sk = Math.min(G.streak[pid] || 0, 5) * 10, base = G.att === 0 ? 100 : 60;
      G.gain[pid] = base + sp + sk; G.xp[pid] = (G.xp[pid] || 0) + G.gain[pid]; G.streak[pid] = (G.streak[pid] || 0) + 1;
    } else { G.gain[pid] = 0; G.streak[pid] = 0; }
  }
  G.rv = { a: q.a, dist, okc, n: ids.length }; G.phase = 'reveal';
  saveHost(); renderHost(); pub();
}
function nextStep() {
  if (G.phase === 'intro') return openQuestion();
  if (G.phase === 'reveal') { if (G.qi + 1 < G.queue.length) { G.qi++; return openQuestion(); } return endStage(); }
}
function endStage() {
  const st = STAGES[G.si], N = rosterIds().length, total = N * st.qs.length, okSum = stageOk(G.si);
  const need = needPts(G.si), passed = okSum >= need;
  const accs = st.qs.map(qid => ({ qid, ok: okCount(qid), acc: N ? okCount(qid) / N : 0 }));
  let replay = accs.filter(x => x.acc * 100 < G.pass).sort((a, b) => a.acc - b.acc).map(x => x.qid);
  if (!passed && !replay.length) replay = accs.filter(x => x.acc < 1).sort((a, b) => a.acc - b.acc).slice(0, 3).map(x => x.qid);
  replay.sort((a, b) => st.qs.indexOf(a) - st.qs.indexOf(b));
  const gain = replay.reduce((s, qid) => s + (N - okCount(qid)), 0);
  G.sc = {};
  for (const p of rosterIds()) G.sc[p] = st.qs.filter(qid => (G.ok[qid] || {})[p]).length;
  const pct = total ? okSum / total * 100 : 0;
  if (G.att === 0) G.firstPct[G.si] = pct;
  G.se = { passed, pct, okSum, total, need, replay, maxPct: total ? Math.min(100, (okSum + gain) / total * 100) : 0, accs };
  G.phase = 'stageEnd'; saveHost(); renderHost(); pub();
  if (passed) confetti();
}
function recordStage(skipped) {
  const se = G.se; G.hist.push({ si: G.si, pct: se.pct, att: G.att + 1, passed: se.passed, skipped: !!skipped, first: G.firstPct[G.si] });
}
function goNextStage(skipped) {
  recordStage(skipped);
  if (G.si + 1 < STAGES.length) { G.si++; G.att = 0; G.queue = STAGES[G.si].qs.slice(); G.qi = 0; G.phase = 'intro'; G.se = null; }
  else { G.phase = 'final'; }
  saveHost(); renderHost(); pub();
  if (G.phase === 'final') confetti();
}
function startRetry() {
  G.att++; G.queue = G.se.replay.slice(); G.qi = 0; G.phase = 'intro';
  saveHost(); renderHost(); pub();
}
function resetAll() {
  LS.del('fr_host'); hostLeave(); hostOpen(null);
}

/* ---------- bots (teacher can rehearse alone) ---------- */
function addBots(k) {
  const have = rosterIds().filter(p => G.roster[p].bot).length;
  for (let i = 0; i < k; i++) {
    const nm = 'Bot ' + BOTNAMES[(have + i) % BOTNAMES.length] + (have + i >= BOTNAMES.length ? (have + i) : '');
    G.roster['bot' + (have + i)] = { name: nm, bot: true };
  }
  onHostChange();
}
function clearBotsFromRoster() { for (const p of rosterIds()) if (G.roster[p].bot) delete G.roster[p]; onHostChange(); }
function clearBots() { BOTT.forEach(clearTimeout); BOTT = []; }
function planBots(q) {
  clearBots();
  const seq = G.qseq, acc = { E: .9, M: .72, H: .45 }[q.lv] + (G.att ? .15 : 0);
  for (const pid of rosterIds()) if (G.roster[pid].bot) {
    const d = (1.5 + Math.random() * G.qlen * 0.7) * 1000 * FAST();
    BOTT.push(setTimeout(() => {
      if (!G || G.phase !== 'q' || G.qseq !== seq || G.cur.a[pid] !== undefined) return;
      let c = q.a; if (Math.random() > acc) { const w = [0, 1, 2, 3].filter(x => x !== q.a); c = w[Math.floor(Math.random() * 3)]; }
      G.cur.a[pid] = c; G.cur.at[pid] = d; onHostChange();
    }, d));
  }
}

/* ---------- tick ---------- */
function hostTick() {
  if (!G || G.phase !== 'q') return;
  const left = G.qlen - (Date.now() - G.qstart) / 1000;
  patchTimer(left);
  if (left <= -1) closeQuestion(); else maybeClose();
}
function patchTimer(left) {
  const t = $('#hTimer'), b = $('#hTbar');
  if (t) { t.textContent = fmtTime(left); t.classList.toggle('low', left <= 5); }
  if (b) { b.firstChild.style.width = clamp(left / G.qlen * 100, 0, 100) + '%'; b.classList.toggle('low', left <= 5); }
}

/* ---------- views ---------- */
function renderHost() {
  V = {};
  if (!G) return;
  ({ lobby: hostLobby, intro: hostIntro, q: hostQ, reveal: hostQ, stageEnd: hostStageEnd, final: hostFinal })[G.phase]();
}
function hostHud(withTimer) {
  const st = STAGES[G.si], q = G.phase === 'q' || G.phase === 'reveal' ? BY_ID[G.queue[G.qi]] : null;
  return h('header', { class: 'hud' },
    h('div', { class: 'brand' }, 'FIREWALL RUN'),
    G.started ? h('div', { class: 'stagechip' }, `ด่าน ${st.no}/4 · ${st.name}` + (G.att ? ` · แก้ตัว #${G.att}` : '')) : null,
    q ? h('span', { class: 'chip' }, `ข้อ ${G.qi + 1}/${G.queue.length}`) : null,
    q ? h('span', { class: 'badge lv-' + q.lv }, LVL[q.lv].en) : null,
    h('span', { class: 'sp' }),
    h('span', { class: 'codechip' }, 'ROOM ' + G.code),
    withTimer ? h('div', { class: 'timer', id: 'hTimer' }, '') : null);
}
function meterEl(from) {
  const st = STAGES[G.si], total = stageTotal(G.si), ok = stageOk(G.si), pct = total ? ok / total * 100 : 0;
  const fill = h('i', { class: 'mfill' + (pct >= G.pass ? ' pass' : ''), style: `width:${from != null ? from : pct}%` });
  if (from != null) requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + '%'; }));
  return h('div', { class: 'meter' },
    h('div', { class: 'mlab' }, 'CREW POWER'),
    h('div', { class: 'mbar' }, fill, h('i', { class: 'mpass', style: `left:${G.pass}%` }, h('em', null, 'PASS ' + G.pass + '%'))),
    h('div', { class: 'mnum' }, `${ok}/${total}`));
}
function endBtn() {
  return h('button', { class: 'btn ghost', id: 'endBtn', onclick: () => {
    if (!V.endConfirm) { V.endConfirm = true; $('#endBtn').textContent = 'กดอีกครั้งเพื่อจบเกมและเริ่มห้องใหม่'; return; }
    resetAll();
  } }, 'จบเกม');
}

function hostLobby() {
  const nIn = h('input', { type: 'number', id: 'sN', min: 1, max: 60, value: G.n, oninput: e => { G.n = clamp(parseInt(e.target.value, 10) || 1, 1, 60); V.confirm = false; patchLobby(); saveHost(); } });
  const pIn = h('input', { type: 'number', id: 'sP', min: 50, max: 100, value: G.pass, oninput: e => { G.pass = clamp(parseInt(e.target.value, 10) || 75, 50, 100); saveHost(); } });
  const tm = h('select', { id: 'sT', onchange: e => { G.tm = parseFloat(e.target.value); saveHost(); } },
    [[0.75, 'เร็ว ×0.75'], [1, 'ปกติ ×1'], [1.5, 'ช้า ×1.5'], [2, 'ช้ามาก ×2']].map(([v, t]) => h('option', { value: v, selected: v === G.tm }, t)));
  mount(
    hostHud(false),
    h('div', { class: 'lobby' },
      h('section', { class: 'card stack' },
        h('div', { class: 'mini' }, 'รหัสห้อง'),
        h('div', { class: 'bigcode', id: 'lbCode' }, G.code),
        h('p', { class: 'mute' }, 'นักเรียนเปิดลิงก์เดียวกับหน้านี้ แล้วกด “เข้าร่วมห้อง” ใส่รหัสนี้กับชื่อเล่น'),
        h('div', { class: 'setrow' },
          h('label', { class: 'f' }, 'จำนวนผู้เข้าร่วม (คน)', nIn),
          h('label', { class: 'f' }, 'ผ่านด่านเมื่อได้ (%)', pIn),
          h('label', { class: 'f' }, 'เวลาตอบ', tm)),
        h('div', { class: 'note' }, 'คะแนนห้อง = จำนวนข้อที่ถูกของทุกคนรวมกัน ÷ (จำนวนผู้เล่น × 10 ข้อ) ผู้เล่นที่ไม่ตอบนับเป็นผิด'),
        h('div', { id: 'lbNet' }),
        h('div', { class: 'err', id: 'emitErr', hidden: true }),
        h('div', { class: 'row' },
          h('button', { class: 'btn go big', id: 'lbStart', onclick: lobbyStart }, 'เริ่มภารกิจ'),
          h('span', { class: 'sp' }),
          h('button', { class: 'btn ghost', onclick: () => addBots(5) }, '+ บอท 5 ตัว (ลองเล่น)'),
          h('button', { class: 'btn ghost', onclick: clearBotsFromRoster }, 'ลบบอท'))),
      h('section', { class: 'card stack' },
        h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline' },
          h('h2', { class: 'disp', style: 'font-size:1.3em' }, 'ทีมที่เข้าห้องแล้ว'), h('span', { class: 'count', id: 'lbCount' }, '0')),
        h('div', { class: 'roster', id: 'lbRoster' })),
    ));
  patchLobby(); onEmitErr();
}
function lobbyStart() {
  const c = rosterIds().length; if (!c) return;
  if (c < G.n && !V.confirm) { V.confirm = true; patchLobby(); return; }
  startGame();
}
function patchLobby() {
  if (!G || G.phase !== 'lobby' || !$('#lbRoster')) return;
  const ids = rosterIds(), c = ids.length;
  if (V.confirmCount !== c) { V.confirm = false; V.confirmCount = c; }
  $('#lbCount').textContent = `${c} / ${G.n}`;
  $('#lbRoster').replaceChildren(...(c ? ids.map(p => h('span', { class: 'chip' + (G.roster[p].bot ? ' bot' : '') }, G.roster[p].name)) : [h('span', { class: 'mute' }, 'ยังไม่มีใครเข้าห้อง …')]));
  const b = $('#lbStart'); b.disabled = !c;
  b.textContent = !c ? 'รอผู้เล่นเข้าห้อง' : (c < G.n ? (V.confirm ? `ยืนยัน: เริ่มด้วย ${c} คน` : `เริ่มภารกิจ (${c}/${G.n} คน)`) : `เริ่มภารกิจ (${c} คน)`);
  $('#lbNet').replaceChildren(...(RT.ok ? [] : [h('div', { class: 'err' }, 'ยังเชื่อมต่อห้องออนไลน์ไม่ได้ (' + (RT.err || 'ไม่ทราบสาเหตุ') + ') นักเรียนจะเข้าห้องไม่ได้ ลองเล่นกับบอทได้')]));
}

function hostIntro() {
  const st = STAGES[G.si], retry = G.att > 0, N = rosterIds().length, total = N * st.qs.length;
  mount(
    hostHud(false), meterEl(),
    h('div', { class: 'intro' }, h('div', { class: 'introcard' },
      h('div', { class: 'stno' }, retry ? `FIREWALL ${st.no} · ROUTE AROUND` : `FIREWALL ${st.no} / 4`),
      h('div', { class: 'stname' }, st.name),
      h('div', { class: 'disp', style: 'font-size:1.6em' }, retry ? 'รอบแก้ตัว' : st.th),
      h('p', { class: 'mute' }, retry
        ? 'เล่นเฉพาะข้อที่ห้องยังพลาด ตัวเลือกสลับตำแหน่งใหม่ คะแนนที่เคยได้ยังนับอยู่'
        : st.desc),
      h('div', { class: 'facts' },
        h('span', { class: 'chip' }, `${G.queue.length} ข้อ`),
        h('span', { class: 'chip' }, `${N} ผู้เล่น`),
        h('span', { class: 'chip' }, `เต็ม ${total} คะแนน`),
        h('span', { class: 'chip', style: 'border-color:var(--yellow);color:var(--yellow)' }, `ต้องได้ ${needPts(G.si)} (${G.pass}%)`)),
      retry ? h('div', { class: 'replist' }, G.queue.map(qid => h('span', { class: 'chip' }, `ข้อ ${st.qs.indexOf(qid) + 1} · ${TOPICS[BY_ID[qid].tp]}`))) : null,
      h('div', null, h('button', { class: 'btn go big', onclick: nextStep }, retry ? 'เริ่มรอบแก้ตัว ▶' : 'เริ่มด่าน ▶')))),
    h('footer', { class: 'ctl' }, h('span', { class: 'sp' }), endBtn()));
}

function optsEl(q, rev) {
  const dist = G.rv && G.rv.dist, N = rosterIds().length;
  return h('div', { class: 'opts' }, G.ord.map((orig, slot) => {
    const good = rev && orig === q.a;
    return h('div', { class: `opt o${slot}` + (rev ? (good ? ' good' : ' dim') : '') },
      h('b', { class: 'ltr' }, LETTERS[slot]),
      h('div', { class: 'otx' + (q.mono ? ' mono' : '') }, q.o[orig]),
      rev ? h('span', { class: 'cnt' }, (good ? '✔ ' : '') + dist[orig]) : null,
      rev ? h('i', { class: 'bar', style: `width:${N ? dist[orig] / N * 100 : 0}%` }) : null);
  }));
}
function hostQ() {
  const qid = G.queue[G.qi], q = BY_ID[qid], rev = G.phase === 'reveal';
  const N = rosterIds().length;
  const left = h('section', { class: 'qcol' },
    h('div', { class: 'qtext' }, q.q),
    q.code ? h('div', { class: 'codewrap' }, codeEl(q.code)) : null,
    q.inp ? h('div', { class: 'inp' }, 'ข้อมูลเข้า: ', h('pre', null, q.inp.trim().replace(/\n/g, ' ⏎ '))) : null);
  const right = h('section', { class: 'ocol' }, optsEl(q, rev),
    rev
      ? [h('div', { class: 'verdict' },
          h('b', { class: G.rv.okc / N * 100 >= G.pass ? 'lv-E' : 'lv-H' }, `ห้องตอบถูก ${G.rv.okc}/${N} คน (${Math.round(G.rv.okc / N * 100)}%)`),
          h('span', { class: 'mute' }, `ตอบถูกคือข้อ ${LETTERS[G.ord.indexOf(q.a)]}`)),
        h('div', { class: 'card why' }, h('h3', null, 'เฉลย · ทบทวน'), h('p', null, rich(q.w)))]
      : h('div', { class: 'card waitbox' },
          h('div', { class: 'lock' }, h('span', { id: 'hAnsTxt' }, '')),
          h('div', { class: 'pbar' }, h('i', { id: 'hAnsBar', style: 'width:0%' })),
          h('div', { class: 'who', id: 'hWho' })));
  const ctl = h('footer', { class: 'ctl' },
    rev
      ? h('button', { class: 'btn go big', onclick: nextStep }, G.qi + 1 < G.queue.length ? 'ข้อต่อไป ▶' : 'สรุปผลด่าน ▶')
      : [h('button', { class: 'btn go', onclick: closeQuestion }, 'ปิดรับคำตอบ · เฉลย ▶'),
        h('button', { class: 'btn', onclick: () => { G.qlen += 15; pub(); } }, '+15 วินาที')],
    h('span', { class: 'sp' }), endBtn());
  mount(hostHud(!rev), rev ? h('div', { class: 'tbar' }, h('i', { style: 'width:0%' })) : h('div', { class: 'tbar', id: 'hTbar' }, h('i', { style: 'width:100%' })),
    meterEl(rev ? G.prevPct : null), h('main', { class: 'qwrap' }, left, right), ctl);
  if (!rev) { patchQ(); patchTimer(G.qlen - (Date.now() - G.qstart) / 1000); }
}
function patchQ() {
  if (!G || G.phase !== 'q' || !$('#hAnsTxt')) return;
  const ids = rosterIds(), done = ids.filter(p => G.cur.a[p] !== undefined), wait = ids.filter(p => G.cur.a[p] === undefined);
  $('#hAnsTxt').textContent = `ตอบแล้ว ${done.length}/${ids.length} คน`;
  $('#hAnsBar').style.width = (ids.length ? done.length / ids.length * 100 : 0) + '%';
  $('#hWho').replaceChildren(...wait.slice(0, 14).map(p => h('span', { class: 'chip' }, G.roster[p].name)), ...(wait.length > 14 ? [h('span', { class: 'mute' }, `+${wait.length - 14}`)] : []));
}

function hostStageEnd() {
  const st = STAGES[G.si], se = G.se, last = G.si + 1 >= STAGES.length;
  const weak = se.accs.filter(x => x.acc < 1).sort((a, b) => a.acc - b.acc).slice(0, 4);
  const ctl = h('footer', { class: 'ctl' },
    se.passed
      ? h('button', { class: 'btn go big', onclick: () => goNextStage(false) }, last ? 'ดูสรุปภารกิจ ▶' : 'ไปด่านถัดไป ▶')
      : [h('button', { class: 'btn pri big', onclick: startRetry }, `เริ่มรอบแก้ตัว (${se.replay.length} ข้อ) ▶`),
        h('button', { class: 'btn', onclick: () => goNextStage(true) }, last ? 'จบภารกิจ (ข้ามด่านนี้)' : 'ข้ามด่าน (ครูตัดสิน)')],
    h('span', { class: 'sp' }), endBtn());
  mount(hostHud(false), meterEl(),
    h('div', { class: 'endwrap' },
      h('div', { class: 'verd ' + (se.passed ? 'ok' : 'no') }, se.passed ? 'FIREWALL BREACHED!' : 'LOCKDOWN!'),
      h('div', { class: 'bigpct' }, Math.round(se.pct) + '%'),
      h('p', { class: 'mute', style: 'text-align:center' }, `คะแนนรวมห้อง ${se.okSum}/${se.total} · ต้องได้ ${se.need} (${G.pass}%)` +
        (se.passed ? '' : ` · ถ้ารอบแก้ตัวถูกครบทุกคนจะได้สูงสุด ${Math.round(se.maxPct)}%`)),
      h('div', { class: 'two' },
        h('section', { class: 'card' }, h('h3', { class: 'disp', style: 'font-size:1.15em;margin-bottom:.5em' }, weak.length ? 'ข้อที่ห้องยังพลาด' : 'ห้องตอบถูกครบทุกข้อ'),
          h('table', { class: 'tbl' }, h('tbody', null, weak.map(x => h('tr', null,
            h('td', null, 'ข้อ ' + (st.qs.indexOf(x.qid) + 1)), h('td', null, TOPICS[BY_ID[x.qid].tp]),
            h('td', { class: 'pix', style: 'font-size:.65em' }, Math.round(x.acc * 100) + '%')))))),
        h('section', { class: 'card' }, h('h3', { class: 'disp', style: 'font-size:1.15em;margin-bottom:.5em' }, 'MVP ตอนนี้'), rankEl(board(5)))),
      se.passed || !se.replay.length ? null : h('div', { class: 'note' }, 'รอบแก้ตัวจะเล่นเฉพาะข้อ ' + se.replay.map(q => st.qs.indexOf(q) + 1).join(', ') + ' (ตัวเลือกสลับใหม่) คะแนนที่ได้แล้วไม่หาย')),
    ctl);
}
function rankEl(b) {
  return h('ol', { class: 'rank' }, b.map(([n, x], i) => h('li', null, h('span', { class: 'no' }, i + 1), h('span', null, n), h('span', { class: 'xp' }, x + ' XP'))));
}
function summaryText() {
  const f = finalInfo(), lines = ['สรุปภารกิจ Firewall Run · ห้อง ' + G.code, `ผู้เล่น ${f.n} คน · ตอบถูกรอบแรกรวม ${Math.round(f.firstPct)}%`, ''];
  f.stages.forEach(s => lines.push(`ด่าน ${s[0] + 1} ${STAGES[s[0]].name}: ${s[1]}% (รอบแรก ${s[5]}%) ใช้ ${s[2]} รอบ ${s[4] ? '· ครูข้ามด่าน' : s[3] ? '· ผ่าน' : '· ไม่ผ่าน'}`));
  lines.push('', 'หัวข้อที่ควรทบทวน (ถูกรอบแรกน้อย → มาก):');
  f.topics.sort((a, b) => a[1] / a[2] - b[1] / b[2]).forEach(t => lines.push(`- ${TOPICS[t[0]]}: ${Math.round(t[1] / t[2] * 100)}%`));
  lines.push('', 'MVP: ' + board(5).map(x => x[0] + ' ' + x[1] + ' XP').join(', '));
  return lines.join('\n');
}
function hostFinal() {
  const f = finalInfo(), tp = f.topics.slice().sort((a, b) => a[1] / a[2] - b[1] / b[2]);
  const allPass = f.stages.every(s => s[3] || s[4]);
  const box = h('div', { id: 'copyOut' });
  mount(hostHud(false),
    h('div', { class: 'endwrap' },
      h('div', { class: 'verd ' + (f.stages.every(s => s[3]) ? 'ok' : 'no') }, f.stages.every(s => s[3]) ? 'MISSION COMPLETE!' : 'MISSION ENDED'),
      h('p', { class: 'mute', style: 'text-align:center' }, `ผู้เล่น ${f.n} คน · ตอบถูกรอบแรกรวม ${Math.round(f.firstPct)}%`),
      h('div', { class: 'two' },
        h('section', { class: 'card' }, h('h3', { class: 'disp', style: 'font-size:1.15em;margin-bottom:.5em' }, 'ผลแต่ละด่าน'),
          h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['ด่าน', 'คะแนนห้อง', 'รอบ', 'ผล'].map(t => h('th', null, t)))),
            h('tbody', null, f.stages.map(s => h('tr', null, h('td', null, STAGES[s[0]].name), h('td', null, s[1] + '%' + (s[2] > 1 ? ` (รอบแรก ${s[5]}%)` : '')), h('td', null, s[2]), h('td', { class: s[4] ? 'mute' : s[3] ? 'lv-E' : 'lv-H' }, s[4] ? 'ครูข้าม' : s[3] ? (s[2] > 1 ? 'ผ่านรอบแก้ตัว' : 'ผ่านรอบแรก') : 'ไม่ผ่าน')))))),
        h('section', { class: 'card' }, h('h3', { class: 'disp', style: 'font-size:1.15em;margin-bottom:.5em' }, 'MVP'), rankEl(board(5)))),
      h('section', { class: 'card stack' },
        h('h3', { class: 'disp', style: 'font-size:1.15em' }, 'หัวข้อที่ห้องยังอ่อน (ตอบถูกในรอบแรก)'),
        tp.map(t => { const p = Math.round(t[1] / t[2] * 100); return h('div', { class: 'hbar' }, h('span', null, TOPICS[t[0]]), h('div', { class: 't' }, h('i', { style: `width:${p}%;background:${p >= G.pass ? 'var(--ok)' : p >= 50 ? 'var(--yellow)' : 'var(--bad)'}` })), h('span', { class: 'v' }, p + '%')); }),
        h('div', { class: 'mini' }, 'แท่งสีแดง/เหลืองคือหัวข้อที่ควรทบทวนซ้ำก่อนเรียนต่อ'))),
    h('footer', { class: 'ctl' },
      h('button', { class: 'btn cy', onclick: async () => {
        const txt = summaryText(); let ok = false;
        try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) { /* fall back to a visible box */ }
        const o = $('#copyOut'); o.replaceChildren(ok ? h('div', { class: 'note' }, 'คัดลอกสรุปแล้ว') : h('textarea', { class: 'copybox', readonly: true, onfocus: e => e.target.select() }, txt));
      } }, 'คัดลอกสรุป'),
      h('button', { class: 'btn go', onclick: resetAll }, 'เริ่มห้องใหม่'),
      h('span', { class: 'sp' }), box));
}
