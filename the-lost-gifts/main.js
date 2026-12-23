/* The Lost Gifts — экран, звук и управление. Правила живут в engine.js, уровни в levels.js. */
{
const G = window.LostGifts, T = G.T, $ = i => document.getElementById(i);
const cv = $('cv'), g = cv.getContext('2d');
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lost-gifts:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lost-gifts:' + k, JSON.stringify(v)); } catch {} } };

/* ---------- Тексты ---------- */
const TX = {
 ru: { lead: 'Подарки похищены. Объедините умения трёх героев и доведите всех до дирижабля.', E: 'Инженер', A: 'Астромантка', K: 'Хранитель', C: 'Котёнок',
  dE: 'Факел сжигает ящики и чинит вентили. Пружина подбросит любого.', dA: 'Двойной прыжок. Звезда бьёт издалека. Котёнок пролезет в узкий лаз.', dK: 'Плащ держит струю пара. Рывок в тень проходит сквозь решётки.',
  E1: 'Факел', E2: 'Пружина', A1: 'Звезда', A2: 'Котёнок', K1: 'Плащ', K2: 'Тень', C1: 'Мяу', C2: 'Домой', J: 'Прыжок', L: 'Влево', R: 'Вправо',
  keys: 'Клавиатура: стрелки или A/D, прыжок — пробел, умения — Z и X, герои — 1, 2, 3 или Tab.', win: 'Все на борту!', stats: (a, b, t, f) => `Подарки: ${a} из ${b}. Время: ${t}. Падений: ${f}.`,
  next: 'Следующий уровень', again: 'Сыграть ещё раз', menu: 'В меню', restart: 'Начать уровень заново', sound: 'Звук', lang: 'English', best: (a, b, t) => `${a}/${b}, ${t}`, fresh: 'не пройден', wait: 'Ждём остальных: ' },
 en: { lead: 'The gifts are stolen. Combine three heroes’ skills and get everyone to the airship.', E: 'Engineer', A: 'Astromancer', K: 'Keeper', C: 'Kitten',
  dE: 'The torch burns crates and fixes valves. The spring launches anyone.', dA: 'Double jump. The star hits from afar. The kitten fits through narrow ducts.', dK: 'The cloak holds back steam. The shadow dash slips through grates.',
  E1: 'Torch', E2: 'Spring', A1: 'Star', A2: 'Kitten', K1: 'Cloak', K2: 'Shadow', C1: 'Meow', C2: 'Home', J: 'Jump', L: 'Left', R: 'Right',
  keys: 'Keyboard: arrows or A/D, jump with Space, skills on Z and X, heroes on 1, 2, 3 or Tab.', win: 'All aboard!', stats: (a, b, t, f) => `Gifts: ${a} of ${b}. Time: ${t}. Falls: ${f}.`,
  next: 'Next level', again: 'Play again', menu: 'Menu', restart: 'Restart level', sound: 'Sound', lang: 'Русский', best: (a, b, t) => `${a}/${b}, ${t}`, fresh: 'not cleared', wait: 'Waiting for: ' }
};
let lang = store.get('lang', /^(ru|uk|be|kk)/.test(navigator.language || '') ? 'ru' : 'en'); if (!TX[lang]) lang = 'ru';
const t = k => TX[lang][k];
const COL = { E: '#f08a24', A: '#a678ff', K: '#20b98a', C: '#c9a070' };
const ic = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = { L: ic('<path d="M15 5l-7 7 7 7"/>'), R: ic('<path d="M9 5l7 7-7 7"/>'), J: ic('<path d="M12 20V5M5 12l7-7 7 7"/>'),
 E1: ic('<path d="M12 3c4 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 2 1.500 2 2 2 1-2 1-4 1-7z"/><path d="M12 17v4"/>'), E2: ic('<path d="M5 20h14M6 4h12M7 16l10-3M7 12l10-3M7 8l10-3M7 20l10-3"/>'),
 A1: ic('<path d="M12 3l2.600 5.800 6.400.700-4.800 4.200 1.400 6.300L12 16.800 6.400 20l1.400-6.300L3 9.500l6.400-.700z"/>'), A2: ic('<path d="M5 10V4l4 3h6l4-3v6c1 6-2 10-7 10S4 16 5 10z"/><path d="M9 12v.5M15 12v.5M11 16h2"/>'),
 K1: ic('<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>'), K2: ic('<path d="M3 8h9M3 12h6M3 16h9M14 5l7 7-7 7"/>'), C1: ic('<path d="M4 5h16v11h-9l-4 4v-4H4z"/>'), C2: ic('<path d="M4 11l8-7 8 7M6 10v10h12V10"/>'),
 menu: ic('<path d="M4 6h16M4 12h16M4 18h16"/>'), again: ic('<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5"/>'), snd: ic('<path d="M4 9v6h4l5 4V5L8 9zM17 9c1.500 2 1.500 4 0 6"/>'), mute: ic('<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>'),
 gift: ic('<path d="M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C8 9 7 4 9.500 4S12 9 12 9s0-5 2.500-5S16 9 12 9"/>') };
const time = f => { const s = Math.floor(f / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- Картинки ---------- */
const img = {}; const load = (k, s) => { const i = new Image(); i.src = s; img[k] = i; };
for (const k of 'eak') load(k.toUpperCase(), `assets/head-${k}.webp?v=1`);
for (const b of ['forge', 'observatory', 'treasury']) load(b, `assets/bg-${b}.webp?v=1`);
const ok = i => i && i.complete && i.naturalWidth;

/* ---------- Звук ---------- */
let ac = null, muted = store.get('mute', false);
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} };
function tone(f, f2, d, type = 'triangle', v = .12, at = 0) { if (!ac || muted) return; const s = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f2, s + d); a.gain.setValueAtTime(v, s); a.gain.exponentialRampToValueAtTime(.001, s + d); o.connect(a).connect(ac.destination); o.start(s); o.stop(s + d); }
const SND = { jump: () => tone(260, 430, .12), jump2: () => tone(420, 700, .14), spring: () => tone(160, 760, .28, 'square', .06), torch: () => tone(150, 60, .25, 'sawtooth', .07), burn: () => tone(110, 50, .3, 'sawtooth', .05), star: () => tone(900, 1500, .16, 'sine'), crystal: () => [0, .08, .16].forEach((d, i) => tone(700 * 1.25 ** i, 710 * 1.25 ** i, .3, 'sine', .1, d)), stun: () => tone(500, 90, .3, 'square', .05), fix: () => [0, .1].forEach(d => tone(300, 500, .1, 'square', .05, d)), button: () => tone(300, 620, .16, 'square', .05), open: () => tone(90, 140, .35, 'sawtooth', .06), gift: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, 'triangle', .1, i * .07)), hurt: () => tone(320, 70, .35, 'sawtooth', .09), cloak: () => tone(200, 130, .2), uncloak: () => tone(130, 200, .2), dash: () => tone(600, 120, .3, 'sine'), cat: () => tone(700, 950, .16), meow: () => { tone(620, 940, .14); tone(940, 520, .24, 'triangle', .1, .13); }, poof: () => tone(500, 250, .12), place: () => tone(220, 180, .1), no: () => tone(140, 110, .12, 'square', .05), win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .5, 'triangle', .1, i * .12)) };

/* ---------- Состояние ---------- */
let S = null, idx = 0, cam = { x: 0, y: 0 }, parts = [], clock = 0, anim = {}, vw = 0, vh = 0, sc = 1, dpr = 1, doneAt = 0, near = '';
const inp = { l: 0, r: 0, j: 0, jp: 0, a1p: 0, a2p: 0 };
function start(i) {
  idx = i; S = G.create(G.LEVELS[i]); parts = []; anim = {}; doneAt = 0; near = '';
  $('menu').hidden = true; $('done').hidden = true; $('hud').hidden = false; $('pad').hidden = false;
  resize(); const h = G.ctrl(S); cam.x = h.x; cam.y = h.y; aim(1); hud();
}
function toMenu() { S = null; $('hud').hidden = $('pad').hidden = $('hint').hidden = $('done').hidden = true; $('menu').hidden = false; menu(); }
function menu() {
  document.documentElement.lang = lang; $('lead').textContent = t('lead'); $('keys').textContent = t('keys'); $('lang').textContent = t('lang');
  $('levels').innerHTML = G.LEVELS.map((L, i) => { const b = store.get('best-' + L.id, null), n = L.objs.filter(o => o.t === 'gift').length; return `<button data-i="${i}" style="background-image:url(assets/bg-${L.bg}.webp?v=1)"><span>${L[lang]}</span><small>${b ? t('best')(+b.g || 0, n, time(+b.t || 0)) : t('fresh')}</small></button>`; }).join('');
  $('who').innerHTML = ['E', 'A', 'K'].map(k => `<div style="--c:${COL[k]}"><img src="assets/head-${k.toLowerCase()}.webp?v=1" alt=""><p><b>${t(k)}</b><br>${t('d' + k)}</p></div>`).join('');
}
let hudKey = '';
function hud() {
  if (!S) return;
  const key = [S.active, !!S.cat, S.gifts, lang, muted, idx, (S.atExit || []).join('')].join(); if (key === hudKey && $('party').children.length) return; hudKey = key;
  const ks = ['E', 'A', 'K'].concat(S.cat ? ['C'] : []);
  if ($('party').children.length !== ks.length) $('party').innerHTML = ks.map(k => `<button data-k="${k}">${k === 'C' ? IC.A2 : `<img src="assets/head-${k.toLowerCase()}.webp?v=1" alt="">`}</button>`).join('');
  [...$('party').children].forEach(b => { const k = b.dataset.k; b.style.setProperty('--c', COL[k]); b.classList.toggle('on', k === S.active); b.classList.toggle('out', (S.atExit || []).includes(k)); b.setAttribute('aria-label', t(k)); b.setAttribute('aria-pressed', k === S.active); });
  $('count').innerHTML = IC.gift + S.gifts + '/' + S.objs.filter(o => o.t === 'gift').length;
  $('bMenu').innerHTML = IC.menu; $('bAgain').innerHTML = IC.again; $('bSnd').innerHTML = muted ? IC.mute : IC.snd;
  $('bMenu').ariaLabel = t('menu'); $('bAgain').ariaLabel = t('restart'); $('bSnd').ariaLabel = t('sound');
  const a = S.active;
  for (const [id, k] of [['pL', 'L'], ['pR', 'R']]) { $(id).innerHTML = IC[k]; $(id).ariaLabel = t(k); }
  $('pJ').innerHTML = IC.J + t('J');
  for (const n of [1, 2]) { const b = $('p' + n); b.innerHTML = IC[a + n] + t(a + n); b.style.setProperty('--c', { E: '#b4540f', A: '#6b3fc4', K: '#0d7a58', C: '#80582f' }[a]); }
}
function hint() {
  const h = G.ctrl(S), s = S.level.signs.find(s => Math.abs(h.x + h.w / 2 - (s.x + .5) * T) < 62 && Math.abs(h.y + h.h - (s.y + 1) * T) < 90);
  let m = s ? s[lang] : '';
  if (!m && S.atExit && S.atExit.length && S.atExit.length < 3 && S.atExit.includes(S.active)) m = t('wait') + S.order.filter(k => !S.atExit.includes(k)).map(t).join(', ');
  if (m !== near) { near = m; $('hint').textContent = m; $('hint').hidden = !m; }
}

/* ---------- Камера ---------- */
function resize() {
  dpr = Math.min(3, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  sc = Math.max(r.width / (24 * T), r.height / (15 * T), Math.min(1.05, r.height / (9.5 * T))); vw = r.width / sc; vh = r.height / sc;
}
function aim(k) {
  const h = G.ctrl(S), x = h.x + h.w / 2 + (h.face || 1) * 26 - vw / 2, y = h.y + h.h / 2 - vh * .56;
  const mx = S.W * T - vw, my = S.H * T - vh;
  const cx = mx < 0 ? mx / 2 : Math.max(0, Math.min(mx, x)), cy = my < 0 ? my : Math.max(-60, Math.min(my, y));
  cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k;
}

/* ---------- Частицы ---------- */
function burst(o, n, cols, sp = 2.4, gr = .06, r = 3) { const x = o.x + (o.w || T) / 2, y = o.y + (o.h || T) / 2; if (CALM) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = Math.random() * sp; parts.push({ x: x + (Math.random() - .5) * (o.w || T) * .6, y: y + (Math.random() - .5) * (o.h || T) * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .5, gr, l: 1, d: .02 + Math.random() * .03, r: 1 + Math.random() * r, c: cols[i % cols.length] }); } }
const FIRE = ['#ffdf7a', '#ff9a2b', '#e5481d'], STARC = ['#fff3b8', '#c79bff', '#7f5cff'], GRN = ['#b6ffe0', '#2fd48a', '#0d7a58'], DUST = ['#d9c3a0', '#a98c68'];
function onEvent([n, o]) {
  if (SND[n]) SND[n]();
  const px = o && o.t ? { x: o.x * T, y: o.y * T, w: T, h: T } : o;
  if (n === 'jump' || n === 'spring') burst({ x: o.x, y: o.y + o.h - 6, w: o.w, h: 6 }, 6, DUST, 1.2);
  if (n === 'jump2' || n === 'star') burst(px, 10, STARC, 2);
  if (n === 'torch') burst({ x: o.x + o.face * 26, y: o.y + 10, w: 20, h: 20 }, 14, FIRE, 2.2, -.04);
  if (n === 'burn') burst(px, 22, FIRE, 3, -.03, 4);
  if (n === 'crystal' || n === 'fizz' || n === 'stun') burst(px, n === 'crystal' ? 26 : 9, STARC, 3);
  if (n === 'fix' || n === 'button' || n === 'open' || n === 'dash' || n === 'cloak') burst(px, 14, GRN, 2.2);
  if (n === 'gift') burst(px, 30, ['#ffe48a', '#ff6b8b', '#8ad8ff'], 3.6);
  if (n === 'hurt') burst(px, 20, ['#fff', '#ff6b6b'], 3);
  if (n === 'poof' || n === 'cat') burst(px, 10, ['#fff', '#ffe2a6'], 1.8, 0);
  if (n === 'win') { doneAt = 80; for (const k of S.order) burst(S.heroes[k], 24, ['#ffe48a', '#ff6b8b', '#8ad8ff', '#2fd48a'], 5); }
}

/* ---------- Рисование ---------- */
const R = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const glow = (x, y, r, c, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
function gear(x, y, r, n, a, c, c2) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; for (let i = 0; i < n; i++) { g.rotate(6.2832 / n); g.fillRect(-r * .18, -r * 1.22, r * .36, r * .5); } C(0, 0, r, c); C(0, 0, r * .62, c2); C(0, 0, r * .25, c); g.restore(); }
const PAL = { forge: ['#5a3a30', '#432a26', '#2c1b1c', '#ff9b3d'], observatory: ['#454a78', '#333760', '#222544', '#9db4ff'], treasury: ['#2f5a52', '#234640', '#172f2d', '#48e0a4'] };
let atlas = {};
function tiles(bg) {   // плитки рисуются один раз и потом только копируются
  if (atlas[bg]) return atlas[bg];
  const p = PAL[bg], Z = 3, out = [];
  for (let v = 0; v < 4; v++) for (const top of [0, 1]) {
    const c = document.createElement('canvas'); c.width = c.height = T * Z; const q = c.getContext('2d'); q.scale(Z, Z);
    q.fillStyle = p[2]; q.fillRect(0, 0, T, T);
    const br = (x, y, w, h, s) => { q.fillStyle = s; q.beginPath(); q.roundRect(x + .8, y + .8, w - 1.6, h - 1.6, 3); q.fill(); q.fillStyle = '#ffffff12'; q.fillRect(x + 3, y + 1.6, w - 6, 1.4); };
    if (v === 3) { br(0, 0, 32, 32, p[1]); q.strokeStyle = '#b57a2c88'; q.lineWidth = 2; q.strokeRect(5, 5, 22, 22); for (const [x, y] of [[5, 5], [27, 5], [5, 27], [27, 27]]) { q.fillStyle = '#e0a546'; q.beginPath(); q.arc(x, y, 2, 0, 7); q.fill(); } }
    else { const s = [10, 16, 22][v]; br(0, 0, s, 16, p[0]); br(s, 0, 32 - s, 16, p[1]); br(0, 16, 32 - s, 16, p[1]); br(32 - s, 16, s, 16, p[0]); }
    if (top) { const a = q.createLinearGradient(0, 0, 0, 8); a.addColorStop(0, '#ffe0a0'); a.addColorStop(.35, '#d3963a'); a.addColorStop(1, '#7a4a1a'); q.fillStyle = a; q.fillRect(0, 0, T, 7); q.fillStyle = '#5b3410'; for (const x of [6, 16, 26]) { q.beginPath(); q.arc(x, 4, 1.3, 0, 7); q.fill(); } q.fillStyle = '#0004'; q.fillRect(0, 7, T, 3); }
    out.push(c);
  }
  return atlas[bg] = out;
}
const h2 = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
function crate(x, y) { R(x + 1, y + 1, 30, 30, 3, '#6b3d1b'); R(x + 4, y + 4, 24, 24, 2, '#a86a31'); line('#6b3d1b', 4, x + 6, y + 6, x + 26, y + 26); line('#6b3d1b', 4, x + 26, y + 6, x + 6, y + 26); for (const a of [4, 28]) for (const b of [4, 28]) C(x + a, y + b, 2, '#e0a546'); }
function giftBox(x, y, s, c1 = '#d8334f', c2 = '#ffd36b') { g.save(); g.translate(x, y); g.scale(s, s); R(-10, -6, 20, 15, 2, c1); R(-12, -10, 24, 6, 2, c1); g.fillStyle = '#ffffff30'; g.fillRect(-10, -4, 4, 13); g.fillStyle = c2; g.fillRect(-2.5, -10, 5, 19); g.strokeStyle = c2; g.lineWidth = 2.6; g.beginPath(); g.ellipse(-5, -13, 4.5, 3, .5, 0, 7); g.stroke(); g.beginPath(); g.ellipse(5, -13, 4.5, 3, -.5, 0, 7); g.stroke(); g.restore(); }
function drawObj(o) {
  const x = o.x * T, y = o.y * T, on = G.isOn(S, o.id);
  if (x > cam.x + vw + 80 || x < cam.x - 80) return;
  if (o.t === 'door' || o.t === 'grate') {
    const k = anim[o.x + ',' + o.y] = (anim[o.x + ',' + o.y] ?? 0) + ((o.open ? 1 : 0) - (anim[o.x + ',' + o.y] ?? 0)) * .14; if (k > .97) return;
    g.save(); g.beginPath(); g.rect(x, y, T, T); g.clip(); g.translate(0, -k * T);
    if (o.t === 'door') { R(x + 4, y, 24, T, 0, '#7b4b1f'); g.fillStyle = '#c98c35'; g.fillRect(x + 4, y, 4, T); g.fillRect(x + 24, y, 4, T); g.fillRect(x + 4, y + 13, 24, 5); gear(x + 16, y + 16, 7, 8, 0, '#e8b455', '#7b4b1f'); }
    else { for (let i = 0; i < 4; i++) { R(x + 2 + i * 8, y, 4, T, 0, '#123a33'); g.fillStyle = '#49e0a8'; g.fillRect(x + 3 + i * 8, y, 1.3, T); } g.fillStyle = '#1d5a4c'; g.fillRect(x, y + 13, T, 5); }
    g.restore();
  } else if (o.t === 'bridge') { if (on) { R(x, y, T, 9, 0, '#c98c35'); g.fillStyle = '#ffe0a0'; g.fillRect(x, y, T, 2); line('#7b4b1f', 2, x, y + 9, x + 16, y + 20, x + 32, y + 9); } else { g.save(); g.globalAlpha = .45; g.setLineDash([5, 6]); line('#ffe0a0', 2, x, y + 4, x + T, y + 4); g.restore(); } }
  else if (o.t === 'button') { R(x + 3, y + 26, 26, 6, 2, '#5b3410'); R(x + 7, y + (on ? 24 : 18), 18, 9, 4, on ? '#2fd48a' : '#e5484d'); if (on) glow(x + 16, y + 24, 26, '#2fd48a55'); }
  else if (o.t === 'plate') { R(x - 2, y + 27, 36, 5, 2, '#5b3410'); R(x + 1, y + (on ? 25 : 21), 30, 6, 2, on ? '#2fd48a' : '#7fb4ff'); if (on) glow(x + 16, y + 24, 30, '#2fd48a55'); }
  else if (o.t === 'crystal') { const b = CALM ? 0 : Math.sin(clock * .05) * 2; glow(x + 16, y + 16 + b, 40, on ? '#ffd36b88' : '#8f5cffaa'); g.fillStyle = on ? '#ffd36b' : '#a678ff'; g.beginPath(); g.moveTo(x + 16, y + 1 + b); g.lineTo(x + 26, y + 13 + b); g.lineTo(x + 16, y + 31 + b); g.lineTo(x + 6, y + 13 + b); g.fill(); g.fillStyle = '#ffffff77'; g.beginPath(); g.moveTo(x + 16, y + 1 + b); g.lineTo(x + 16, y + 31 + b); g.lineTo(x + 6, y + 13 + b); g.fill(); }
  else if (o.t === 'machine') { R(x + 2, y + 14, 28, 18, 3, '#5b3410'); R(x + 11, y - 12, 10, 28, 2, '#a86a31'); gear(x + 16, y - 8, 12, 8, on ? clock * .06 : .3, on ? '#ffd36b' : '#9b7a55', '#5b3410'); C(x + 16, y + 23, 5, on ? '#2fd48a' : '#e5484d'); if (!on && !CALM && clock % 26 < 13) glow(x + 16, y + 23, 18, '#ff5a5a88'); }
  else if (o.t === 'gift' && !o.got) { const b = CALM ? 0 : Math.sin(clock * .06 + x) * 3; glow(x + 16, y + 16, 34, '#ffd36b77'); giftBox(x + 16, y + 20 + b, 1); }
  else if (o.t === 'steam') { R(x + 18, y + 2, 14, 28, 3, '#8a5a26'); R(x + 14, y + 6, 8, 20, 3, '#e0a546'); }
}
function steamFx() {
  for (const s of S.steam) if (s.len > 0) {
    g.save(); g.beginPath(); g.rect(s.px, s.y * T, s.len, T); g.clip(); g.fillStyle = '#ffffff22'; g.fillRect(s.px, s.y * T + 3, s.len, T - 6);
    for (let i = 0; i < s.len / 15; i++) { const u = ((i * 15 + (CALM ? 0 : clock * 6)) % (s.len + 40)), x = s.dir < 0 ? s.px + s.len - u + 12 : s.px + u - 12; g.globalAlpha = .3; C(x, s.y * T + 16 + Math.sin(i * 2.3 + clock * .1) * 8, 9 + (i % 3) * 3, '#eef6ff'); }
    g.restore();
  }
}
function sign(s) { const x = s.x * T, y = s.y * T; R(x + 14, y + 12, 4, 20, 0, '#5b3410'); R(x + 3, y + 1, 26, 17, 3, '#c98c35'); R(x + 6, y + 4, 20, 11, 2, '#fbe9c6'); line('#7b4b1f', 1.6, x + 9, y + 8, x + 23, y + 8); line('#7b4b1f', 1.6, x + 9, y + 11.500, x + 19, y + 11.500); }
function airship(X) {
  const x = (X.x + X.w / 2) * T, y = (X.y + X.h) * T, b = CALM ? 0 : Math.sin(clock * .03) * 3;
  glow(x, y - 40, 120, '#ffc35a55'); g.save(); g.translate(x, y - 4 + b * .3);
  g.save(); g.translate(0, b); g.fillStyle = '#c4452f'; g.beginPath(); g.ellipse(0, -88, 66, 27, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#f3c56a'; for (const i of [-44, 0, 44]) g.fillRect(i - 9, -120, 18, 64); g.fillStyle = '#ffffff33'; g.fillRect(-70, -112, 140, 14); g.fillStyle = '#0003'; g.fillRect(-70, -76, 140, 20); g.restore(); C(0, -88, 9, '#7b4b1f'); C(0, -88, 6, '#2fd48a');
  line('#7b4b1f', 2, -40, -66, -34, -18); line('#7b4b1f', 2, 40, -66, 34, -18); g.restore();
  R(-46, -14, 92, 18, 7, '#7b4b1f'); g.fillStyle = '#e0a546'; g.fillRect(-46, -15, 92, 4); for (const i of [-28, -10, 10, 28]) C(i, -4, 3.4, '#ffe9a8');
  g.restore();
}
const run = {};
function hero(h) {
  const k = h.k, cx = h.x + h.w / 2, by = h.y + h.h, act = S.active === k, mv = Math.abs(h.vx) > .1 && h.ground;
  const r = run[k] = (run[k] || 0) + (mv ? .3 : 0), sw = mv ? Math.sin(r) : 0, bob = mv ? Math.abs(Math.cos(r)) * 2 : (CALM ? 0 : Math.sin(clock * .05 + cx) * .7);
  g.save(); if (h.inv && h.inv % 8 < 4) g.globalAlpha = .4;
  if (!h.shadow) { g.fillStyle = '#0005'; if (h.ground) { g.beginPath(); g.ellipse(cx, by, 14, 3, 0, 0, 7); g.fill(); } }
  if (act && !S.won) { const a = CALM ? 0 : Math.sin(clock * .1) * 2.500; g.fillStyle = COL[k]; g.beginPath(); g.moveTo(cx - 6, by - 68 + a); g.lineTo(cx + 6, by - 68 + a); g.lineTo(cx, by - 60 + a); g.fill(); }
  g.translate(cx, by); g.scale(h.face, 1);
  if (h.shadow) { g.globalAlpha = .75; glow(0, -22, 46, '#20b98a99'); g.fillStyle = '#0c1f1c'; g.beginPath(); g.ellipse(0, -20, 24, 15, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-16, -32); g.lineTo(-46, -20); g.lineTo(-16, -8); g.fill(); C(8, -23, 3, '#49e0a8'); C(16, -23, 3, '#49e0a8'); g.restore(); return; }
  const boot = k === 'K' ? '#241a18' : '#6b3d1b', pant = { E: '#5f7a34', A: '#2c2430', K: '#1f1c24' }[k], shirt = k === 'K' ? '#29252f' : '#f6ecdc', air = !h.ground;
  if (k === 'K') { g.fillStyle = '#17181c'; g.beginPath(); g.moveTo(-6, -24); g.quadraticCurveTo(-18 - Math.abs(h.vx) * 3, -12, -16 - Math.abs(h.vx) * 4, -3 + sw * 2); g.lineTo(6, -5); g.lineTo(6, -22); g.fill(); g.strokeStyle = '#20b98a'; g.lineWidth = 1.5; g.stroke(); }
  if (k === 'A') { g.fillStyle = '#2b1a18'; g.beginPath(); g.moveTo(-3, -34); g.quadraticCurveTo(-20 - Math.abs(h.vx) * 2, -20, -13 - Math.abs(h.vx) * 3, -9); g.lineTo(4, -20); g.fill(); }
  for (const s of [-1, 1]) { const o = air ? s * 3 : sw * 5 * s; line(k === 'A' ? '#f0b98f' : pant, 6, s * 3.500, -12, s * 4 + o, -5); R(s * 4 + o - 4, -6 - (mv && s * Math.cos(r) > 0 ? 2.500 : 0), 10, 6, 2.500, boot); }
  R(-8, -16 - bob * .3, 16, 8, 3, pant); R(-8, -25 - bob * .5, 16, 12, 4, shirt); g.fillStyle = '#7b4b1f'; g.fillRect(-8, -15.500, 16, 3); C(1, -14, 2, '#ffd36b'); line('#7b4b1f', 2.500, -6, -24, 6, -15);
  const up = h.act ? -1.1 : air ? -.6 : sw * .5, hx = 9 + Math.cos(up) * 8, hy = -20 + Math.sin(up) * 8 + (h.act ? 0 : 4);
  line(k === 'K' ? '#29252f' : '#f6ecdc', 5, 6, -21, hx, hy); C(hx, hy, 3.200, k === 'K' ? '#3a2c26' : '#7b4b1f');
  if (k === 'E') { line('#c98c35', 4, hx, hy + 2, hx + 3, hy - 8); const f = h.act ? 11 : 5; glow(hx + 4, hy - 12, h.act ? 60 : 26, '#ff9a2b99'); g.fillStyle = '#ff9a2b'; g.beginPath(); g.ellipse(hx + 4, hy - 9 - f * .8, f * .6, f, .1, 0, 7); g.fill(); g.fillStyle = '#ffe48a'; g.beginPath(); g.ellipse(hx + 4, hy - 9 - f * .5, f * .3, f * .55, .1, 0, 7); g.fill(); }
  if (k === 'A') { glow(hx + 2, hy - 7, h.act ? 34 : 16, '#a678ffcc'); star5(hx + 2, hy - 7, h.act ? 7 : 4, clock * .04, '#fff3b8'); if (!S.cat) kitty(-13, -16, .55, 0); }
  const im = img[k]; if (ok(im)) { const w = { E: 42, A: 41, K: 40 }[k], hh = w * im.naturalHeight / im.naturalWidth; g.save(); g.translate(0, -23 - bob); g.rotate((mv ? sw * .035 : 0) + (air ? -.05 : 0)); g.drawImage(im, -w / 2, -hh + 4, w, hh); g.restore(); }
  if (k === 'K' && h.cloak) { glow(8, -22, 50, '#20b98a55'); g.fillStyle = '#17181c'; g.beginPath(); g.moveTo(4, -48); g.quadraticCurveTo(24, -30, 19, 0); g.lineTo(-4, 0); g.quadraticCurveTo(6, -24, 4, -48); g.fill(); g.strokeStyle = '#49e0a8'; g.lineWidth = 2.500; g.beginPath(); g.moveTo(4, -48); g.quadraticCurveTo(24, -30, 19, 0); g.stroke(); gear(13, -20, 4, 8, clock * .03, '#e0a546', '#17181c'); }
  g.restore();
}
function star5(x, y, r, a, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * .62832, s = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(q) * s, y + Math.sin(q) * s); } g.fill(); }
function kitty(x, y, s, w) { g.save(); g.translate(x, y); g.scale(s, s); const c = '#b98d5e', d = '#6f4d2e';
  line(c, 4, -9, -8, -15, -14, -14, -21); for (const i of [-6, -2, 4, 8]) line(d, 3.500, i, -5, i + Math.sin(w + i) * 3, 0);
  R(-10, -13, 20, 10, 5, c); for (const i of [-6, -1, 4]) line(d, 2, i, -13, i + 1, -8); g.fillStyle = c; g.beginPath(); g.moveTo(3, -18); g.lineTo(4, -26); g.lineTo(9, -21); g.lineTo(14, -26); g.lineTo(16, -17); g.fill(); C(10, -15, 7.500, c); C(8, -16, 2.300, '#eafff0'); C(13.500, -16, 2.300, '#eafff0'); C(8.500, -16, 1.300, '#0d5a35'); C(14, -16, 1.300, '#0d5a35'); C(11, -12.500, 1.200, '#e58a8a'); g.restore(); }
function beetle(e) { const x = e.x + e.w / 2, y = e.y + e.h; g.save(); g.translate(x, y); g.scale(e.dir, 1); const w = e.stun ? 0 : clock * .3; for (const i of [-8, 0, 8]) line('#c98c35', 2.500, i, -6, i + Math.sin(w + i) * 3 + 2, 0); g.fillStyle = e.stun ? '#7c6a78' : '#d2342f'; g.beginPath(); g.ellipse(-1, -7, 14, 14, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fff5'; g.beginPath(); g.ellipse(-5, -14, 4, 2, -.5, 0, 7); g.fill(); line('#5b1512', 1.500, -1, -21, -1, -7); C(13, -8, 5, '#5b3410'); C(15, -9, 2, e.stun ? '#555' : '#ffe48a'); line('#e0a546', 2.500, -6, -20, -6, -27); g.save(); g.translate(-6, -27); g.scale(Math.cos(w * .5) || .1, 1); line('#e0a546', 3, -5, 0, 5, 0); g.restore(); g.restore(); if (e.stun) for (let i = 0; i < 3; i++) star5(x + Math.cos(clock * .08 + i * 2.1) * 14, y - 32 + Math.sin(clock * .08 + i * 2.1) * 4, 4, clock * .05, '#ffe48a'); }
function draw() {
  const L = S.level, bg = img[L.bg]; g.setTransform(dpr, 0, 0, dpr, 0, 0); const cw = cv.width / dpr, ch = cv.height / dpr;
  g.fillStyle = PAL[L.bg][2]; g.fillRect(0, 0, cw, ch);
  if (ok(bg)) { const s = Math.max(cw * 1.25, ch * 1.12), px = cam.x / Math.max(1, S.W * T - vw), py = cam.y / Math.max(1, S.H * T - vh); g.drawImage(bg, -(s - cw) * Math.max(0, Math.min(1, px)), -(s - ch) * Math.max(0, Math.min(1, py)), s, s); g.fillStyle = '#120a1c8c'; g.fillRect(0, 0, cw, ch); }
  g.setTransform(dpr * sc, 0, 0, dpr * sc, Math.round(-cam.x * dpr * sc), Math.round(-cam.y * dpr * sc)); g.lineCap = 'round';
  const A = tiles(L.bg), x0 = Math.floor(cam.x / T), x1 = Math.ceil((cam.x + vw) / T), y0 = Math.floor(cam.y / T), y1 = Math.ceil((cam.y + vh) / T);
  airship(L.exit); for (const s of L.signs) sign(s);
  for (const o of S.objs) drawObj(o);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const out = x < 0 || x >= S.W || y < 0 || y >= S.H, c = out ? '#' : S.grid[y * S.W + x], px = x * T, py = y * T;
    if (c === '#') { const top = !out && y > 0 && S.grid[(y - 1) * S.W + x] !== '#'; g.drawImage(A[(h2(x, y) % 9 === 0 ? 3 : h2(x, y) % 3) * 2 + (top ? 1 : 0)], px, py, T + .4, T + .4); }
    else if (c === 'B') crate(px, py);
    else if (c === '=') { R(px, py, T, 9, 2, '#a86a31'); g.fillStyle = '#e0a546'; g.fillRect(px, py, T, 3); C(px + 6, py + 5, 1.500, '#5b3410'); C(px + 26, py + 5, 1.500, '#5b3410'); }
    else if (c === '^') { g.fillStyle = '#cfd6e6'; for (const i of [0, 11, 21]) { g.beginPath(); g.moveTo(px + i, py + T); g.lineTo(px + i + 5.500, py + 9); g.lineTo(px + i + 11, py + T); g.fill(); } glow(px + 16, py + 30, 26, '#ff4a3a55'); }
  }
  const sp = S.spring; if (sp) { const q = sp.hit ? 9 : 0; R(sp.x, sp.y + 10, sp.w, 4, 1, '#5b3410'); for (let i = 0; i < 3; i++) line('#cfd6e6', 2, sp.x + 5, sp.y + 10 - i * (3 + q * .3), sp.x + 23, sp.y + 8 - i * (3 + q * .3)); R(sp.x - 1, sp.y - 1 - q, sp.w + 2, 5, 2, '#d8334f'); g.fillStyle = '#ffd36b'; g.fillRect(sp.x + 11, sp.y - 1 - q, 6, 5); }
  S.beetles.forEach(beetle);
  for (const k of S.order) if (k !== S.active) hero(S.heroes[k]);
  if (S.cat) { const c = S.cat; g.save(); g.translate(c.x + c.w / 2, c.y + c.h); g.scale(c.face, 1); kitty(0, 0, 1, Math.abs(c.vx) > .1 ? clock * .4 : 0); g.restore(); if (S.active === 'C') { g.fillStyle = COL.C; g.beginPath(); g.moveTo(c.x + 4, c.y - 16); g.lineTo(c.x + 16, c.y - 16); g.lineTo(c.x + 10, c.y - 9); g.fill(); } }
  if (S.active !== 'C') hero(S.heroes[S.active]);
  steamFx();
  for (const s of S.stars) { glow(s.x, s.y, 30, '#c79bffcc'); star5(s.x, s.y, 9, clock * .3, '#fff3b8'); if (!CALM) parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, gr: 0, l: .8, d: .06, r: 2.500, c: '#c79bff' }); }
  for (const p of parts) { g.globalAlpha = Math.max(0, p.l); C(p.x, p.y, p.r, p.c); } g.globalAlpha = 1;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); const v = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * .45, cw / 2, ch / 2, Math.max(cw, ch) * .75); v.addColorStop(0, '#0000'); v.addColorStop(1, '#0a0412aa'); g.fillStyle = v; g.fillRect(0, 0, cw, ch);
}

/* ---------- Цикл: логика 60 раз в секунду, экран с любой частотой ---------- */
function tick() {
  clock++;
  if (!S.won) { G.step(S, inp); S.ev.forEach(onEvent); }
  inp.jp = inp.a1p = inp.a2p = 0;
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += p.gr; p.l -= p.d; } if (parts.length) parts = parts.filter(p => p.l > 0);
  aim(CALM ? 1 : .12);
  if (doneAt && --doneAt === 0) finish();
}
function finish() {
  const L = S.level, n = S.objs.filter(o => o.t === 'gift').length, b = store.get('best-' + L.id, null);
  if (!b || S.gifts > b.g || (S.gifts === b.g && S.t < b.t)) store.set('best-' + L.id, { g: S.gifts, t: S.t });
  $('dT').textContent = t('win'); $('dS').textContent = t('stats')(S.gifts, n, time(S.t), S.falls); $('dN').textContent = t('next'); $('dN').hidden = idx + 1 >= G.LEVELS.length; $('dR').textContent = t('again'); $('dM').textContent = t('menu'); $('done').hidden = false;
}
let last = 0, acc = 0;
function frame(n) { requestAnimationFrame(frame); const d = Math.min(100, n - last); last = n; if (!S) return; acc += d; while (acc >= 1000 / 60) { acc -= 1000 / 60; tick(); } hud(); hint(); draw(); }

/* ---------- Управление ---------- */
const press = (k, on) => { if (on) wake(); if (k === 'j') { if (on && !inp.j) inp.jp = 1; inp.j = on; } else if (k === 'l' || k === 'r') inp[k] = on; else if (on) inp[k] = 1; };
const PAD = { pL: 'l', pR: 'r', pJ: 'j', p1: 'a1p', p2: 'a2p' }, ptr = new Map();
const under = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.id in PAD ? el.id : null; };
function setPtr(id, el) { const was = ptr.get(id); if (was === el) return; el ? ptr.set(id, el) : ptr.delete(id); for (const q of [was, el]) if (q) { const on = [...ptr.values()].includes(q) ? 1 : 0; $(q).classList.toggle('dn', !!on); press(PAD[q], on); } }
$('pad').addEventListener('pointerdown', e => { const b = under(e); if (!b) return; e.preventDefault(); try { e.target.releasePointerCapture(e.pointerId); } catch {} setPtr(e.pointerId, b); });
addEventListener('pointermove', e => { const was = ptr.get(e.pointerId); if (!was || !/p[LR]/.test(was)) return; const b = under(e); if (b === 'pL' || b === 'pR') setPtr(e.pointerId, b); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => setPtr(e.pointerId, null));
const release = () => { for (const id of [...ptr.keys()]) setPtr(id, null); inp.l = inp.r = inp.j = 0; };
addEventListener('blur', release); document.addEventListener('visibilitychange', () => { release(); acc = 0; });
for (const n of ['contextmenu', 'gesturestart']) $('game').addEventListener(n, e => e.preventDefault());
$('pad').addEventListener('touchstart', e => e.preventDefault(), { passive: false });
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j', KeyZ: 'a1p', KeyJ: 'a1p', KeyX: 'a2p', KeyK: 'a2p' };
const pick = k => { if (S && !S.won) { G.select(S, k); inp.jp = 0; } };
addEventListener('keydown', e => { if (!S || S.won || e.ctrlKey || e.metaKey) return; const k = KEY[e.code]; if (k) { e.preventDefault(); if (!e.repeat) press(k, 1); }
  if (/^Digit[1-4]$/.test(e.code)) pick('EAKC'[e.code[5] - 1]); if (e.code === 'Tab') { e.preventDefault(); const o = ['E', 'A', 'K'].concat(S.cat ? ['C'] : []); pick(o[(o.indexOf(S.active) + 1) % o.length]); } if (e.code === 'KeyR') start(idx); if (e.code === 'Escape') toMenu(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k && 'lrj'.includes(k)) press(k, 0); });
$('party').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { wake(); pick(b.dataset.k); } });
$('party').addEventListener('click', e => { const b = e.target.closest('button'); if (b && S.active !== b.dataset.k) pick(b.dataset.k); if (b) b.blur(); });
const click = (id, f) => $(id).addEventListener('click', () => { wake(); $(id).blur(); f(); });
click('bMenu', toMenu); click('bAgain', () => start(idx)); click('bSnd', () => { muted = !muted; store.set('mute', muted); });
click('dN', () => start(idx + 1)); click('dR', () => start(idx)); click('dM', toMenu); click('lang', () => { lang = lang === 'ru' ? 'en' : 'ru'; store.set('lang', lang); menu(); });
$('levels').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { wake(); start(+b.dataset.i); } });
new ResizeObserver(() => { if (S) { resize(); aim(1); } }).observe(cv);
window.__lostGifts = { get S() { return S; }, start, cam };
menu(); requestAnimationFrame(frame);
}
