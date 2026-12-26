/* ===== Firewall Run · student (phone) ===== */
const St = { pid: null, name: '', code: '', joined: false, S: null, recvAt: 0, ack: false, ans: null, pick: null, qk: null, qRecv: 0, key: '', xp: 0, lastHB: 0, tick: null };

function stuInit() {
  const sv = LS.get('fr_stu');
  St.pid = (sv && sv.pid) || rid(8);
  if (sv) { St.name = sv.name || ''; }
  return sv;
}
function saveStu() { LS.set('fr_stu', { pid: St.pid, name: St.name, code: St.code, ans: St.ans, at: Date.now() }); }

function stuJoinView(msg, code, name) {
  document.body.className = 'stu';
  const hash = (location.hash || '').replace('#', '').toUpperCase();
  const cIn = h('input', {
    type: 'text', id: 'jCode', class: 'codein', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
    placeholder: 'K7QM', value: code || (/^[A-Z0-9]{4}$/.test(hash) ? hash : ''),
    oninput: e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  });
  const nIn = h('input', { type: 'text', id: 'jName', maxlength: 14, autocomplete: 'off', placeholder: 'ชื่อเล่น', value: name != null ? name : St.name });
  const go = () => {
    const c = cIn.value.trim().toUpperCase(), n = cleanName(nIn.value);
    if (c.length !== 4) { stuJoinView('รหัสห้องมี 4 ตัวอักษร ดูจากหน้าจอครู', c, nIn.value); return; }
    if (!n) { stuJoinView('ใส่ชื่อเล่นก่อนเข้าห้อง', c, ''); return; }
    stuJoin(c, n);
  };
  [cIn, nIn].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }));
  mount(h('div', { class: 'center' }, h('div', { class: 'hero' },
    h('h1', { class: 'logo' }, 'FIREWALL', h('br'), h('span', null, 'RUN')),
    h('div', { class: 'card joinbox' },
      h('label', { class: 'f' }, 'รหัสห้อง (4 ตัว)', cIn),
      h('label', { class: 'f' }, 'ชื่อเล่น (จะขึ้นบนจอครู)', nIn),
      msg ? h('div', { class: 'err' }, msg) : null,
      h('button', { class: 'btn pri big', onclick: go }, 'เข้าร่วมภารกิจ ▶')),
    h('button', { class: 'btn ghost', onclick: renderLanding }, '← กลับ'))));
}

async function stuJoin(code, name) {
  St.code = code; St.name = cleanName(name); St.joined = false; St.S = null; St.key = ''; St.ack = false; St.pick = null; St.qk = null;
  const sv = LS.get('fr_stu'); if (sv && sv.code === code && sv.ans) St.ans = sv.ans; else St.ans = null;
  document.body.className = 'stu';
  mount(h('div', { class: 'center' }, h('div', { class: 'card lock' }, h('i', { class: 'spin' }), 'กำลังเข้าห้อง ' + code + ' …')));
  const r = await connectRoom(code);
  if (!r) { stuJoinView('เข้าห้องไม่ได้: ' + (RT.err || 'ไม่ทราบสาเหตุ') + ' ลองใหม่อีกครั้ง', code, St.name); return; }
  r.on('g', onState);
  St.joined = true; ROLE = 'stu'; saveStu(); pushPresence();
  clearInterval(St.tick); St.tick = setInterval(stuTick, 250);
  renderStu();
}
function pushPresence() {
  if (!RT.room) return;
  const p = { pid: St.pid, name: St.name, room: St.code, role: 'p', ack: St.ack ? 1 : 0 };
  if (St.ans) { p.k = St.ans.k; p.c = St.ans.c; p.ts = St.ans.ts; }
  try { RT.room.presence(p); } catch (e) { /* retry on next change */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && St.joined) pushPresence(); });
function stuLeave() {
  clearInterval(St.tick); try { RT.room && RT.room.leave && RT.room.leave(); } catch (e) { /* ignore */ }
  RT.room = null; St.joined = false; St.S = null; ROLE = null; LS.del('fr_stu'); renderLanding();
}

function onState(raw) {
  const S = unwrapMsg(raw);
  if (!S || S.code !== St.code) return;
  St.S = S; St.recvAt = performance.now(); St.lastHB = Date.now();
  const mi = S.ros.indexOf(St.pid);
  if (S.xp && mi >= 0 && S.xp[mi]) St.xp = S.xp[mi][0];
  if (!St.ack) { St.ack = true; pushPresence(); }
  if (S.ph === 'q' && S.qk !== St.qk) {
    St.qk = S.qk; St.qRecv = performance.now(); St.pick = null;
    if (St.ans && St.ans.k === S.qk) St.pick = { slot: S.ord.indexOf(St.ans.c), orig: St.ans.c };
  }
  if (S.ph === 'reveal' && S.qk !== St.qk) { St.qk = S.qk; St.pick = St.ans && St.ans.k === S.qk ? { slot: S.ord.indexOf(St.ans.c), orig: St.ans.c } : null; }
  const key = [S.ph, S.si, S.att, S.qk, S.started, S.ros.includes(St.pid) ? 1 : 0].join('|');
  if (key !== St.key) { St.key = key; renderStu(); } else patchStu();
}
function leftNow() { const S = St.S; return S && S.ph === 'q' ? S.left - (performance.now() - St.recvAt) / 1000 : 0; }
function inRoster() { return !!(St.S && St.S.ros.includes(St.pid)); }

function pick(slot) {
  const S = St.S;
  if (!S || S.ph !== 'q' || St.pick || leftNow() <= 0 || !inRoster()) return;
  const orig = S.ord[slot], ts = Math.round(performance.now() - St.qRecv);
  St.pick = { slot, orig }; St.ans = { k: S.qk, c: orig, ts };
  saveStu(); pushPresence(); renderStu();
}

function stuTick() {
  if (!St.joined) return;
  if (St.S && Date.now() - St.lastHB > 7000) { const b = $('#stuBanner'); if (b) { b.hidden = false; b.textContent = 'รอสัญญาณจากครู … (ถ้านานเกินไป ให้ครูเช็กหน้าจอ)'; } }
  else { const b = $('#stuBanner'); if (b) b.hidden = true; }
  patchStu();
}
function patchStu() {
  const S = St.S; if (!S) return;
  if (S.ph === 'q') {
    const left = leftNow(), t = $('#sTimer'), b = $('#sTbar');
    if (t) { t.textContent = fmtTime(left); t.classList.toggle('low', left <= 5); }
    if (b) { b.firstChild.style.width = clamp(left / S.tot * 100, 0, 100) + '%'; b.classList.toggle('low', left <= 5); }
    const a = $('#sAns'); if (a) a.textContent = `ตอบแล้ว ${(S.ans || []).length}/${S.n} คน`;
    if (left <= 0 && !St.pick && !St.timeUpShown) { St.timeUpShown = S.qk; renderStu(); }
  }
  if (S.ph === 'lobby') {
    const c = $('#sCount'); if (c) c.textContent = `${S.n} / ${S.want}`;
    const r = $('#sRoster'); if (r && S.players) r.replaceChildren(...S.players.map((n, i) => h('span', { class: 'chip' + (S.ros[i] === St.pid ? ' me' : '') }, n)));
  }
}

/* ---------- views ---------- */
function stuHud(S) {
  const st = S && S.started ? STAGES[S.si] : null;
  return h('header', { class: 'hud' },
    h('span', { class: 'chip me' }, St.name),
    st ? h('span', { class: 'stagechip', style: 'font-size:.9em' }, `ด่าน ${st.no} · ${st.name}`) : null,
    h('span', { class: 'sp' }),
    h('span', { class: 'xpbadge' }, St.xp + ' XP'));
}
function stuMeter(S) {
  const c = S.cls; if (!c) return null;
  return h('div', { class: 'meter' },
    h('div', { class: 'mbar' }, h('i', { class: 'mfill' + (c.pct >= S.pass ? ' pass' : ''), style: `width:${c.pct}%` }), h('i', { class: 'mpass', style: `left:${S.pass}%` }, h('em', null, 'PASS ' + S.pass + '%'))),
    h('div', { class: 'mnum' }, `${c.ok}/${c.tot}`));
}
function stuShell(S, ...body) {
  mount(h('div', { class: 'wrap' }, stuHud(S), h('div', { class: 'err', id: 'stuBanner', hidden: true, style: 'margin:.5em .9em 0' }), ...body));
}
function renderStu() {
  const S = St.S;
  if (!S) {
    stuShell(null, h('div', { class: 'stuwait' }, h('div', { class: 'card stack' },
      h('div', { class: 'lock' }, h('i', { class: 'spin' }), 'เข้าห้อง ' + St.code + ' แล้ว'),
      h('p', { class: 'mute' }, 'กำลังรอสัญญาณจากครู ถ้านานเกิน 10 วินาที ให้ตรวจว่ารหัสถูกต้อง และครูเปิดหน้าเกมค้างไว้'),
      h('button', { class: 'btn ghost', onclick: stuLeave }, 'ออกจากห้อง'))));
    return;
  }
  if (S.started && !inRoster()) {
    stuShell(S, h('div', { class: 'stuwait' }, h('div', { class: 'card stack' }, h('h2', { class: 'disp' }, 'ห้องเริ่มเล่นแล้ว'),
      h('p', { class: 'mute' }, 'รายชื่อผู้เล่นถูกล็อกไว้ตอนเริ่ม ดูตามบนจอครูได้เลย หรือบอกครูให้เปิดห้องใหม่'),
      h('button', { class: 'btn ghost', onclick: stuLeave }, 'ออกจากห้อง'))));
    return;
  }
  ({ lobby: stuLobby, intro: stuIntro, q: stuQ, reveal: stuReveal, stageEnd: stuEnd, final: stuFinal })[S.ph](S);
  patchStu();
}
function stuLobby(S) {
  stuShell(S, h('div', { class: 'stuwait' },
    h('div', { class: 'card stack' },
      h('div', { class: 'mini' }, 'ห้อง ' + S.code),
      h('h2', { class: 'disp', style: 'font-size:1.5em' }, 'เข้าห้องแล้ว รอครูเริ่มภารกิจ'),
      h('div', { class: 'count', id: 'sCount' }, `${S.n} / ${S.want}`),
      h('div', { class: 'roster', id: 'sRoster', style: 'max-height:40vh' })),
    h('button', { class: 'btn ghost', onclick: stuLeave }, 'ออกจากห้อง')));
}
function stuIntro(S) {
  const st = STAGES[S.si], retry = S.att > 0;
  stuShell(S, stuMeter(S), h('div', { class: 'stuwait' }, h('div', { class: 'card stack', style: 'text-align:center' },
    h('div', { class: 'stno' }, retry ? `FIREWALL ${st.no} · ROUTE AROUND` : `FIREWALL ${st.no} / 4`),
    h('div', { class: 'pix', style: 'font-size:1.5em;line-height:1.3' }, st.name),
    h('div', { class: 'disp', style: 'font-size:1.2em' }, retry ? 'รอบแก้ตัว' : st.th),
    h('p', { class: 'mute' }, retry ? `เล่นเฉพาะ ${S.qn} ข้อที่ห้องยังพลาด ตัวเลือกสลับตำแหน่งใหม่` : st.desc),
    h('div', { class: 'lock', style: 'justify-content:center' }, h('i', { class: 'spin' }), 'รอครูกดเริ่มด่าน'))));
}
function optBtn(S, q, slot, cls, extra) {
  return h(extra && extra.static ? 'div' : 'button', { class: `opt o${slot} ${cls || ''}`, disabled: extra && extra.disabled, onclick: extra && extra.onclick },
    h('b', { class: 'ltr' }, LETTERS[slot]), h('div', { class: 'otx' + (q.mono ? ' mono' : '') }, q.o[S.ord[slot]]), extra && extra.mark ? h('span', { class: 'mark' }, extra.mark) : h('span'));
}
function qHead(S, q) {
  return h('div', null,
    h('div', { class: 'qhead' }, h('span', { class: 'chip' }, `ข้อ ${S.qi + 1}/${S.qn}`), h('span', { class: 'badge lv-' + q.lv }, LVL[q.lv].en)),
    h('div', { class: 'qtext' }, q.q),
    q.code ? h('div', { class: 'codewrap' }, codeEl(q.code)) : null,
    q.inp ? h('div', { class: 'inp' }, 'ข้อมูลเข้า: ', h('pre', null, q.inp.trim().replace(/\n/g, ' ⏎ '))) : null);
}
function stuQ(S) {
  const q = BY_ID[S.qid], done = !!St.pick || St.ans && St.ans.k === S.qk, over = leftNow() <= 0;
  const opts = h('div', { class: 'opts' }, S.ord.map((orig, slot) => optBtn(S, q, slot, (St.pick && St.pick.slot === slot) ? 'picked' : (done || over ? 'dim' : ''),
    { disabled: done || over, onclick: () => pick(slot), mark: St.pick && St.pick.slot === slot ? '✔' : '' })));
  stuShell(S, stuMeter(S),
    h('div', { class: 'timer', id: 'sTimer', style: 'padding:.3em .9em 0' }, ''),
    h('div', { class: 'tbar', id: 'sTbar' }, h('i', { style: 'width:100%' })),
    h('main', { class: 'qwrap' }, qHead(S, q), opts,
      h('div', { class: 'waitbox' },
        done ? h('div', { class: 'lock' }, h('i', { class: 'spin' }), 'ล็อกคำตอบแล้ว รอเพื่อน …')
          : over ? h('div', { class: 'lock', style: 'color:var(--bad)' }, 'หมดเวลา รอเฉลย …') : null,
        h('div', { class: 'mini', id: 'sAns' }, ''))));
}
function stuReveal(S) {
  const q = BY_ID[S.qid], mine = St.pick ? St.pick.orig : null, right = mine === q.a;
  const mi = S.ros.indexOf(St.pid), xi = (S.xp && S.xp[mi]) || [St.xp, 0, 0], gain = xi[1], streak = xi[2];
  const opts = h('div', { class: 'opts' }, S.ord.map((orig, slot) => {
    const good = orig === q.a, bad = mine === orig && !good;
    return optBtn(S, q, slot, good ? 'good' : bad ? 'wrong' : 'dim', { static: true, mark: good ? '✔' : bad ? '✘' : '' });
  }));
  stuShell(S, stuMeter(S), h('main', { class: 'qwrap' },
    h('div', { class: 'verdict' },
      h('b', { class: right ? 'lv-E' : 'lv-H', style: 'font-size:1.5em' }, right ? 'ถูกต้อง!' : mine == null ? 'ไม่ทันตอบ' : 'พลาด'),
      right ? h('span', { class: 'gain' }, '+' + gain + ' XP') : null,
      right && streak > 1 ? h('span', { class: 'combo' }, 'COMBO x' + streak) : null),
    qHead(S, q), opts,
    h('div', { class: 'mini', style: 'margin-top:.7em' }, `ห้องตอบถูก ${S.rv.okc}/${S.rv.n} คน`),
    h('div', { class: 'card why' }, h('h3', null, 'เฉลย · ทบทวน'), h('p', null, rich(q.w))),
    h('div', { class: 'lock', style: 'margin-top:1em;color:var(--mute)' }, h('i', { class: 'spin' }), 'รอครูไปข้อต่อไป')));
}
function stuEnd(S) {
  const se = S.se, st = STAGES[S.si], mine = S.sc ? S.sc[S.ros.indexOf(St.pid)] : null;
  stuShell(S, stuMeter(S), h('div', { class: 'stuwait' },
    h('div', { class: 'verd ' + (se.passed ? 'ok' : 'no') }, se.passed ? 'FIREWALL BREACHED!' : 'LOCKDOWN!'),
    h('div', { class: 'bigpct' }, Math.round(se.pct) + '%'),
    h('p', { class: 'mute', style: 'text-align:center' }, `คะแนนรวมห้อง ${se.okSum}/${se.total} · ต้องได้ ${se.need}`),
    mine != null ? h('div', { class: 'card', style: 'text-align:center' }, h('div', { class: 'mini' }, 'ที่คุณทำได้ในด่านนี้'), h('div', { class: 'gain' }, `${mine}/${st.qs.length} ข้อ`)) : null,
    se.passed ? null : h('div', { class: 'note' }, `รอบแก้ตัวจะเล่น ${se.replay.length} ข้อที่ห้องยังพลาด ตัวเลือกสลับใหม่ ทุกคนช่วยกันเก็บคะแนน`),
    h('div', { class: 'card' }, h('h3', { class: 'disp', style: 'margin-bottom:.4em' }, 'MVP'), rankEl(S.board || [])),
    h('div', { class: 'lock', style: 'color:var(--mute)' }, h('i', { class: 'spin' }), 'รอครูไปต่อ')));
  if (se.passed && St.endFx !== S.si + '.' + S.att) { St.endFx = S.si + '.' + S.att; confetti(); }
}
function stuFinal(S) {
  const f = S.fin, xs = S.xp || [], mi = S.ros.indexOf(St.pid), mine = (xs[mi] || [St.xp])[0];
  const rank = 1 + xs.filter(v => v[0] > mine).length;
  stuShell(S, h('div', { class: 'stuwait' },
    h('div', { class: 'verd ' + (f.stages.every(x => x[3]) ? 'ok' : 'no') }, f.stages.every(x => x[3]) ? 'MISSION COMPLETE!' : 'MISSION ENDED'),
    h('div', { class: 'card', style: 'text-align:center' }, h('div', { class: 'mini' }, 'อันดับของคุณ'), h('div', { class: 'bigpct' }, '#' + rank), h('div', { class: 'gain' }, mine + ' XP')),
    h('div', { class: 'card' }, h('h3', { class: 'disp', style: 'margin-bottom:.4em' }, 'ผลแต่ละด่าน'),
      h('table', { class: 'tbl' }, h('tbody', null, f.stages.map(s => h('tr', null, h('td', null, STAGES[s[0]].name), h('td', { class: 'pix', style: 'font-size:.65em' }, s[1] + '%'), h('td', { class: s[4] ? 'mute' : s[3] ? 'lv-E' : 'lv-H' }, s[4] ? 'ข้าม' : s[3] ? 'ผ่าน' : 'ไม่ผ่าน')))))),
    h('div', { class: 'card' }, h('h3', { class: 'disp', style: 'margin-bottom:.4em' }, 'MVP'), rankEl(S.board || [])),
    h('button', { class: 'btn ghost', onclick: stuLeave }, 'ออกจากห้อง')));
  if (St.endFx !== 'final') { St.endFx = 'final'; confetti(); }
}
