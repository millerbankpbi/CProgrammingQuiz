/* ===== Firewall Run · boot, landing, state across republish ===== */
let ROLE = null;

function renderLanding() {
  document.body.className = 'stu';
  const sh = LS.get('fr_host');
  const canResume = sh && Date.now() - (sh.savedAt || 0) < 5 * 3600e3 && (sh.started || Object.keys(sh.roster || {}).length);
  mount(h('div', { class: 'center' }, h('div', { class: 'hero' },
    h('h1', { class: 'logo' }, 'FIREWALL', h('br'), h('span', null, 'RUN')),
    h('p', { class: 'tag' }, 'ภารกิจทบทวน C++ ทั้งห้อง ตอบถูกรวมกันให้ถึง 75% เพื่อเจาะไฟร์วอลล์ทั้ง 4 ด่าน ถ้าพลาดมีรอบแก้ตัว'),
    h('div', { class: 'stack' },
      h('button', { class: 'btn pri big', onclick: () => stuJoinView() }, 'เข้าร่วมห้อง (นักเรียน)'),
      h('button', { class: 'btn cy', onclick: () => { ROLE = 'host'; hostOpen(null); } }, 'เปิดห้องใหม่ (ครู)'),
      canResume ? h('button', { class: 'btn', onclick: () => { ROLE = 'host'; hostOpen(sh); } }, 'ต่อห้องเดิม ' + sh.code + (sh.started ? ' (เล่นอยู่)' : '')) : null),
    h('p', { class: 'mini' }, '40 ข้อ · 4 ด่าน · ตอบพร้อมกันทั้งห้องจากมือถือหรือคอมของตัวเอง'))));
}

function snapshotState() {
  return { role: ROLE, G: ROLE === 'host' ? G : null, stu: ROLE === 'stu' ? { pid: St.pid, name: St.name, code: St.code, ans: St.ans } : null };
}
function start(d) {
  d = d || {};
  const sv = stuInit();
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(snapshotState); } catch (e) { /* optional */ }
  if (d.role === 'host' && d.G) { ROLE = 'host'; hostOpen(d.G); return; }
  if (d.role === 'stu' && d.stu && d.stu.code) { St.pid = d.stu.pid; St.name = d.stu.name; St.ans = d.stu.ans; stuJoin(d.stu.code, d.stu.name); return; }
  if (sv && sv.code && sv.name && Date.now() - (sv.at || 0) < 3 * 3600e3) { stuJoin(sv.code, sv.name); return; }
  renderLanding();
}
(function boot() {
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.ready === 'function') hot.ready(start); else start(hot && hot.data ? hot.data : {});
})();
