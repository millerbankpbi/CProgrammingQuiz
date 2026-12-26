'use strict';
/* ===== Firewall Run · core: data, helpers, room wrapper ===== */
const BANK = __BANK__;
const BY_ID = Object.fromEntries(BANK.map(q => [q.id, q]));
const STAGES = [
  { no: 1, name: 'BOOT UP',   th: 'เริ่มระบบ',          desc: 'โครงสร้างโปรแกรม · ตัวแปร · ชนิดข้อมูล · รับค่า' },
  { no: 2, name: 'COMPUTE',   th: 'คำนวณ',              desc: 'ตัวดำเนินการ · / และ % · แปลงชนิด · ตรรกะ' },
  { no: 3, name: 'DECIDE',    th: 'ตัดสินใจและวนซ้ำ',    desc: 'if · switch · while · for · do-while · break · continue' },
  { no: 4, name: 'DEEP LOOP', th: 'ลูปลึกและ array',     desc: 'ตัวสะสม · แยกหลัก · ลูปซ้อน · array · จำนวนเฉพาะ' }
];
STAGES.forEach(s => { s.qs = BANK.filter(q => q.s === s.no).map(q => q.id); });
const TOPICS = {
  base: 'พื้นฐานโปรแกรม', var: 'ตัวแปรและชนิดข้อมูล', op: 'ตัวดำเนินการ', cond: 'เงื่อนไข if / switch / ตรรกะ',
  loop: 'ลูป while / for / do-while', ctrl: 'break / continue / flag', trace: 'ไล่ค่า ตัวสะสม แยกหลัก', nest: 'ลูปซ้อน', arr: 'array'
};
const LVL = { E: { th: 'ง่าย', en: 'EASY' }, M: { th: 'กลาง', en: 'MID' }, H: { th: 'ยาก', en: 'HARD' } };
const LETTERS = 'ABCD';

const $ = (s, r) => (r || document).querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NSK = k => (window.__FR_NS || '') + k;   // namespace hook, only used by tests that share one browser profile
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem(NSK(k))); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(NSK(k), JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } },
  del(k) { try { localStorage.removeItem(NSK(k)); } catch (e) { /* ignore */ } }
};

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(2)) {
    if (c == null || c === false) continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
function rich(text) {            // `code` -> <code>; everything else stays text
  const f = document.createDocumentFragment();
  String(text).split('`').forEach((part, i) => {
    if (!part) return;
    if (i % 2) f.append(h('code', null, part)); else f.append(part);
  });
  return f;
}
const KW = new Set('int double float char bool long short unsigned string const if else for while do switch case default break continue return true false using namespace void'.split(' '));
const FN = new Set('cout cin endl sqrt pow getline setw fixed setprecision'.split(' '));
function codeEl(src) {
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?(?:LL)?\b)|([A-Za-z_][A-Za-z_0-9]*)/g;
  const pre = h('pre', { class: 'code' + (src.split('\n').length > 7 ? ' long' : '') });
  const code = document.createElement('code');
  code.style.cssText = 'background:none;border:0;padding:0;color:inherit;font-size:1em';
  let last = 0, m;
  while ((m = re.exec(src))) {
    if (m.index > last) code.append(src.slice(last, m.index));
    let cls = null;
    if (m[1]) cls = 'c'; else if (m[2]) cls = 's'; else if (m[3]) cls = 'n';
    else if (KW.has(m[4])) cls = 'k'; else if (FN.has(m[4])) cls = 'p';
    if (cls) { const sp = document.createElement('span'); sp.className = cls; sp.textContent = m[0]; code.append(sp); }
    else code.append(m[0]);
    last = re.lastIndex;
  }
  if (last < src.length) code.append(src.slice(last));
  pre.append(code);
  return pre;
}
function cleanName(s) {      // the room runtime rejects control / format / private-use characters in any string we send
  return String(s == null ? '' : s).replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Cn}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}
function rid(n) { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function genCode() { const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += ch[Math.floor(Math.random() * ch.length)]; return s; }
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return s; }

/* seeded shuffle so the whole class sees the same new order in a retry round */
function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeOrd(code, si, att, qid, prevSlot) {          // ord[slot] = original option index
  if (att === 0) return [0, 1, 2, 3];
  const q = BY_ID[qid];
  for (let k = 0; k < 30; k++) {
    const r = mulberry(hashStr(code + '|' + si + '|' + att + '|' + qid + '|' + k));
    const p = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    if (p.indexOf(q.a) !== prevSlot && p.some((v, i) => v !== i)) return p;
  }
  return [3, 2, 1, 0];
}

/* ===== room wrapper (Claude `room` capability: presence + admin-only events) ===== */
const RT = { room: null, ok: false, err: '', emitErr: '' };
async function connectRoom(code) {
  RT.room = null; RT.ok = false; RT.err = '';
  try {
    if (!window.claude || typeof window.claude.use !== 'function') { RT.err = 'ไม่พบระบบห้องออนไลน์'; return null; }
    let r = await window.claude.use('room');
    if (!r) { RT.err = 'เชื่อมต่อห้องออนไลน์ไม่ได้'; return null; }
    RT.room = r; RT.ok = true;
    return r;
  } catch (e) { RT.err = String((e && e.message) || e); return null; }
}
function readPeers(list) {                // runtime gives { peers: [{ peer, isMe, guest, presence }], joined, left, updated }
  const arr = list && Array.isArray(list.peers) ? list.peers : Array.isArray(list) ? list : Object.values(list || {});
  const out = [];
  for (const p of arr) {
    if (!p || typeof p !== 'object') continue;
    let st = p;
    for (const k of ['state', 'presence', 'data']) if (p[k] && typeof p[k] === 'object' && p[k].pid) { st = p[k]; break; }
    if (st && st.pid && st.role) out.push({ st, guest: !!p.guest });
  }
  return out;
}
function unwrapMsg(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.k === 'g') return m;
  for (const k of ['data', 'payload', 'detail']) if (m[k] && m[k].k === 'g') return m[k];
  return null;
}
async function emitG(S) {
  if (!RT.room) return;
  try { await RT.room.emit('g', S); if (RT.emitErr) { RT.emitErr = ''; if (typeof onEmitErr === 'function') onEmitErr(); } }
  catch (e) { RT.emitErr = String((e && e.message) || e); if (typeof onEmitErr === 'function') onEmitErr(); }
}

/* ===== confetti (one burst, canvas, respects reduced motion) ===== */
function confetti() {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let cv = $('#fx'); if (cv) cv.remove();
  cv = h('canvas', { id: 'fx' }); document.body.append(cv);
  const ctx = cv.getContext('2d'); const W = cv.width = innerWidth, H = cv.height = innerHeight;
  const cols = ['#ff4d8d', '#3ee6ff', '#ffd84d', '#9b7bff', '#3ddc97'];
  const ps = Array.from({ length: 120 }, () => ({ x: W / 2, y: H * 0.35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, s: 6 + Math.random() * 8, c: cols[Math.floor(Math.random() * 5)], r: Math.random() * 6, vr: (Math.random() - .5) * .4 }));
  let t = 0;
  (function f() {
    ctx.clearRect(0, 0, W, H); t++;
    for (const p of ps) { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t < 110) requestAnimationFrame(f); else cv.remove();
  })();
}
