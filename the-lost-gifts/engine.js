/* The Lost Gifts — правила и физика. Без DOM: этот же файл запускают игра и тесты. */
(function (root) {
'use strict';
const T = 32;                 // размер клетки
const GRAV = 0.5, VMAX = 10;  // гравитация и предельная скорость падения, px/кадр (60 кадров/с)
const SPRING_V = 14;          // толчок пружины: около 6 клеток
const STEAM = 4.4;            // снос паром сильнее шага любого героя
const STAR_RANGE = 9 * T, STUN = 360;
const DASH_V = 5.2, DASH_T = 22;
const HEROES = {
  E: { w: 22, h: 44, speed: 2.6, jump: 8.6, jumps: 1 },   // Инженер: ~2 клетки
  A: { w: 22, h: 44, speed: 2.7, jump: 8.6, jumps: 2 },   // Астромантка: ~4 клетки двойным
  K: { w: 22, h: 44, speed: 2.3, jump: 6.6, jumps: 1 },   // Хранитель: ~1 клетка
  C: { w: 20, h: 20, speed: 3.0, jump: 8.6, jumps: 1 }    // котёнок
};
const NONE = Object.freeze({});

function makeHero(k, tx, ty) {
  const d = HEROES[k];
  const x = tx * T + (T - d.w) / 2, y = (ty + 1) * T - d.h;
  return { k, x, y, w: d.w, h: d.h, vx: 0, vy: 0, face: 1, ground: false, coyote: 0, buf: 0, jumps: 0, cut: false,
    cloak: false, shadow: 0, dashed: false, cd: 0, inv: 0, act: 0, safe: { x, y }, bounced: 0 };
}
function create(level) {
  const S = { level, W: level.W, H: level.H, grid: level.grid.slice(), heroes: {}, order: ['E', 'A', 'K'], cat: null,
    active: level.start || 'E', latched: {}, held: {}, spring: null, stars: [], ev: [], t: 0, falls: 0, gifts: 0, won: false };
  for (const k of S.order) S.heroes[k] = makeHero(k, level.spawn[k][0], level.spawn[k][1]);
  S.objs = level.objs.map(o => Object.assign({}, o));
  S.at = new Map();
  for (const o of S.objs) if (o.t === 'door' || o.t === 'grate' || o.t === 'bridge') { o.open = false; S.at.set(o.y * S.W + o.x, o); }
  S.beetles = S.objs.filter(o => o.t === 'beetle').map(o => ({ x: o.x1 * T, y: (o.y + 1) * T - 22, w: 28, h: 22, x1: o.x1 * T, x2: (o.x2 + 1) * T - 28, dir: 1, stun: 0 }));
  S.steam = S.objs.filter(o => o.t === 'steam');
  updateSteam(S);
  return S;
}
const isOn = (S, id) => !!(id && (S.latched[id] || S.held[id]));
const all = S => S.cat ? [S.heroes.E, S.heroes.A, S.heroes.K, S.cat] : [S.heroes.E, S.heroes.A, S.heroes.K];
const hit = (a, x, y, w, h) => a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y;
const ctrl = S => S.active === 'C' ? S.cat : S.heroes[S.active];

function tileAt(S, tx, ty) {
  if (tx < 0 || tx >= S.W || ty < 0) return '#';
  if (ty >= S.H) return ' ';
  return S.grid[ty * S.W + tx];
}
/* mode: 'hero' — обычный герой, 'shadow' — Хранитель в тени, 'star'/'steam' — решётка прозрачна */
function solid(S, tx, ty, mode) {
  const c = tileAt(S, tx, ty);
  if (c === '#' || c === 'B') return true;
  const o = S.at.get(ty * S.W + tx);
  if (!o) return false;
  if (o.t === 'bridge') return isOn(S, o.id);
  if (o.open) return false;
  return o.t === 'door' ? true : mode === 'hero';
}
function boxSolid(S, x, y, w, h, mode) {
  for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 0.01) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 0.01) / T); tx++)
      if (solid(S, tx, ty, mode)) return true;
  return false;
}
function moveX(S, h, dx, mode) {
  if (!dx) return;
  const nx = h.x + dx;
  if (!boxSolid(S, nx, h.y, h.w, h.h, mode)) { h.x = nx; return; }
  if (boxSolid(S, h.x, h.y, h.w, h.h, mode)) return;
  h.x = dx > 0 ? Math.floor((nx + h.w) / T) * T - h.w : Math.ceil(nx / T) * T;
  if (boxSolid(S, h.x, h.y, h.w, h.h, mode)) h.x = nx - dx;
}
function moveY(S, h, dy) {
  const old = h.y, ny = h.y + dy;
  h.ground = false;
  if (dy >= 0) {
    const row = Math.floor((ny + h.h) / T), prev = Math.floor((old + h.h - 0.01) / T);
    for (let ty = prev + 1; ty <= row; ty++)
      for (let tx = Math.floor(h.x / T); tx <= Math.floor((h.x + h.w - 0.01) / T); tx++)
        if (solid(S, tx, ty, 'hero') || tileAt(S, tx, ty) === '=') { h.y = ty * T - h.h; h.vy = 0; h.ground = true; return; }
    h.y = ny;
  } else if (boxSolid(S, h.x, ny, h.w, h.h, 'hero')) { h.y = Math.ceil(ny / T) * T; if (h.y > old) h.y = old; h.vy = 0; }
  else h.y = ny;
}
function steamDir(S, h) {
  if (h.k === 'K' && (h.cloak || h.shadow)) return 0;
  for (const s of S.steam) if (s.len > 0 && hit(h, s.px, s.y * T + 4, s.len, T - 8)) return s.dir;
  return 0;
}
/* Струя тянется до стены, предела или раскрытого плаща Хранителя. */
function updateSteam(S) {
  const K = S.heroes.K;
  for (const s of S.steam) {
    if (isOn(S, s.id)) { s.len = 0; continue; }
    let n = 0;
    while (n < s.max && !solid(S, s.x + s.dir * n, s.y, 'steam')) n++;
    let a = s.dir < 0 ? (s.x - n + 1) * T : s.x * T, b = s.dir < 0 ? (s.x + 1) * T : (s.x + n) * T;
    if (K && K.cloak && K.y < s.y * T + T && K.y + K.h > s.y * T && K.x + K.w > a && K.x < b) { if (s.dir < 0) a = K.x + K.w; else b = K.x; }
    s.px = a; s.len = Math.max(0, b - a);
  }
}
/* Один кадр движения героя. Отдельная функция: её же перебирает решатель в тестах. */
function moveHero(S, h, inp) {
  const d = HEROES[h.k];
  if (h.shadow > 0) {
    h.vx = h.face * DASH_V; h.vy = 0;
    moveX(S, h, h.vx, 'shadow');
    if (--h.shadow === 0) { if (boxSolid(S, h.x, h.y, h.w, h.h, 'hero') && !boxSolid(S, h.x + h.face * DASH_V, h.y, h.w, h.h, 'shadow')) h.face = -h.face; if (boxSolid(S, h.x, h.y, h.w, h.h, 'hero')) h.shadow = 1; }
    return;
  }
  const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  h.vx = dir * (h.cloak ? 1.7 : d.speed);
  if (dir) h.face = dir;
  if (inp.jp) h.buf = 6; else if (h.buf > 0) h.buf--;
  if (h.ground) { h.coyote = 6; h.jumps = 0; h.dashed = false; } else if (h.coyote > 0) h.coyote--;
  if (h.buf > 0 && !h.cloak) {
    if (h.coyote > 0) { h.vy = -d.jump; h.coyote = 0; h.buf = 0; h.jumps = 1; h.cut = true; S.ev.push(['jump', h]); }
    else if (h.jumps < d.jumps && d.jumps > 1) { h.vy = -d.jump; h.buf = 0; h.jumps = 2; h.cut = true; S.ev.push(['jump2', h]); }
  }
  if (h.cut && !inp.j && h.vy < -4) h.vy = -4;
  if (h.vy >= 0) h.cut = false;
  h.vy = Math.min(VMAX, h.vy + GRAV);
  moveX(S, h, h.vx, 'hero');
  const push = steamDir(S, h);
  if (push) moveX(S, h, push * STEAM, 'hero');
  const sp = S.spring;
  if (sp && !h.cloak && h.vy > 0 && h.x < sp.x + sp.w && h.x + h.w > sp.x && h.y + h.h <= sp.y + 8 && h.y + h.h + h.vy >= sp.y) {
    h.y = sp.y - h.h;
    h.vy = -SPRING_V; h.cut = false; h.jumps = 1; h.coyote = 0; h.ground = false; sp.hit = 10; S.ev.push(['spring', h]);
    return;
  }
  moveY(S, h, h.vy);
}
function harm(S, h) {
  if (h.inv > 0) return;
  S.ev.push(['hurt', h]);
  if (h.k === 'C') { recallCat(S); return; }
  S.falls++; h.x = h.safe.x; h.y = h.safe.y; h.vx = h.vy = 0; h.inv = 60; h.shadow = 0; h.cloak = false;
}
function recallCat(S) { if (S.cat) { S.ev.push(['poof', S.cat]); S.cat = null; if (S.active === 'C') S.active = 'A'; } }

function torch(S, h) {
  h.act = 18; S.ev.push(['torch', h]);
  const x = h.face > 0 ? h.x + h.w - 4 : h.x - 36, w = 40;
  for (const o of S.objs) if (o.t === 'machine' && !S.latched[o.id] && hit({ x, y: h.y, w, h: h.h }, o.x * T, o.y * T - T, T, 2 * T)) { S.latched[o.id] = true; S.ev.push(['fix', o]); return; }
  for (let ty = Math.floor(h.y / T); ty <= Math.floor((h.y + h.h - 1) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + w) / T); tx++) if (tileAt(S, tx, ty) === 'B') {
      const q = [[tx, ty]];
      while (q.length) { const [a, b] = q.pop(); if (tileAt(S, a, b) !== 'B') continue; S.grid[b * S.W + a] = ' '; S.ev.push(['burn', { x: a * T, y: b * T, w: T, h: T }]); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
      return;
    }
}
function putSpring(S, h) {
  if (S.spring) { S.ev.push(['poof', S.spring]); S.spring = null; return; }
  const w = 28, hh = 14, y = h.y + h.h - hh;
  let x = h.face > 0 ? h.x + h.w + 4 : h.x - w - 4;
  if (!h.ground || boxSolid(S, x, y, w, hh, 'hero')) { S.ev.push(['no', h]); return; }
  S.spring = { x, y, w, h: hh, vy: 0, hit: 0 }; S.ev.push(['place', S.spring]);
}
function action(S, n) {
  const h = ctrl(S);
  if (h.shadow > 0) return;
  if (h.k === 'E') { if (n === 1) { if (!h.act) torch(S, h); } else putSpring(S, h); }
  else if (h.k === 'A') {
    if (n === 1) { if (h.act) return; h.act = 18; S.stars.push({ x: h.x + h.w / 2, y: h.y + h.h / 2 - 2, dir: h.face, d: 0 }); S.ev.push(['star', h]); }
    else if (S.cat) recallCat(S);
    else if (h.ground) { const c = makeHero('C', 0, 0); c.x = h.x + 1; c.y = h.y + h.h - c.h; c.face = h.face; c.ground = true; S.cat = c; S.active = 'C'; S.ev.push(['cat', c]); }
  } else if (h.k === 'K') {
    if (n === 1) { h.cloak = !h.cloak; S.ev.push([h.cloak ? 'cloak' : 'uncloak', h]); }
    else if (!h.dashed && !h.cd) { h.cloak = false; h.shadow = DASH_T; h.dashed = true; h.cd = 40; S.ev.push(['dash', h]); }
  } else if (n === 2) recallCat(S); else S.ev.push(['meow', h]);
}
function select(S, k) {
  if (k === 'C' && !S.cat) return;
  if (S.active !== k) { S.active = k; S.ev.push(['sel', ctrl(S)]); }
}
function step(S, inp) {
  S.ev.length = 0;
  if (S.won) return S;
  S.t++;
  if (inp.a1p) action(S, 1);
  if (inp.a2p) action(S, 2);
  updateSteam(S);
  const act = ctrl(S);
  for (const h of all(S)) {
    moveHero(S, h, h === act ? inp : NONE);
    if (h.act) h.act--; if (h.inv) h.inv--; if (h.cd) h.cd--;
  }
  const sp = S.spring;
  if (sp) {
    if (sp.hit) sp.hit--;
    sp.vy = Math.min(VMAX, sp.vy + GRAV); moveY(S, sp, sp.vy);
    if (sp.y > S.H * T || onSpikes(S, sp)) { S.ev.push(['poof', sp]); S.spring = null; }
  }
  for (const s of S.stars) {
    s.x += s.dir * 7; s.d += 7;
    if (s.d > STAR_RANGE || solid(S, Math.floor(s.x / T), Math.floor(s.y / T), 'star')) { s.dead = true; S.ev.push(['fizz', { x: s.x - 4, y: s.y - 4, w: 8, h: 8 }]); continue; }
    const b = { x: s.x - 7, y: s.y - 7, w: 14, h: 14 };
    for (const o of S.objs) if (o.t === 'crystal' && !S.latched[o.id] && hit(b, o.x * T, o.y * T, T, T)) { S.latched[o.id] = true; s.dead = true; S.ev.push(['crystal', o]); }
    for (const e of S.beetles) if (hit(b, e.x, e.y - 8, e.w, e.h + 8)) { e.stun = STUN; s.dead = true; S.ev.push(['stun', e]); }
  }
  S.stars = S.stars.filter(s => !s.dead);
  for (const e of S.beetles) {
    if (e.stun) { e.stun--; continue; }
    e.x += e.dir * 1.2; if (e.x >= e.x2) e.dir = -1; if (e.x <= e.x1) e.dir = 1;
  }
  S.held = {};
  for (const h of all(S)) {
    for (const o of S.objs) {
      if (o.t === 'button' && !S.latched[o.id] && hit(h, o.x * T + 4, o.y * T + 18, T - 8, 14)) { S.latched[o.id] = true; S.ev.push(['button', o]); }
      if (o.t === 'plate' && h.ground && hit(h, o.x * T + 2, o.y * T + 20, T - 4, 13)) S.held[o.id] = true;
      if (o.t === 'gift' && !o.got && hit(h, o.x * T + 4, o.y * T + 4, T - 8, T - 8)) { o.got = true; S.gifts++; S.ev.push(['gift', o]); }
    }
    if (onSpikes(S, h) || h.y > S.H * T) { harm(S, h); continue; }
    if (!h.shadow && !h.cloak) for (const e of S.beetles) if (!e.stun && hit(h, e.x + 3, e.y + 3, e.w - 6, e.h - 3)) { harm(S, h); break; }
    if (h.ground && h.k !== 'C') {
      const ty = Math.round((h.y + h.h) / T), a = Math.floor(h.x / T), b = Math.floor((h.x + h.w - 0.01) / T);
      if (tileAt(S, a, ty) === '#' && tileAt(S, b, ty) === '#' && !S.beetles.some(e => h.x + h.w > e.x1 - 12 && h.x < e.x2 + e.w + 12 && Math.abs(h.y + h.h - e.y - e.h) < 8)) { h.safe.x = h.x; h.safe.y = h.y; }
    }
  }
  for (const o of S.objs) if (o.t === 'door' || o.t === 'grate') {
    const on = isOn(S, o.id);
    if (on && !o.open) { o.open = true; if (o.main) S.ev.push(['open', o]); }
    else if (!on && o.open && !all(S).some(h => hit(h, o.x * T, o.y * T, T, T))) o.open = false;
  }
  const X = S.level.exit;
  S.atExit = S.order.filter(k => hit(S.heroes[k], X.x * T, X.y * T, X.w * T, X.h * T));
  if (S.atExit.length === 3) { S.won = true; S.ev.push(['win', null]); }
  updateSteam(S);
  return S;
}
function onSpikes(S, h) {
  const ty = Math.floor((h.y + h.h - 2) / T);
  if ((h.y + h.h) - ty * T < 10) return false;
  return tileAt(S, Math.floor((h.x + 4) / T), ty) === '^' || tileAt(S, Math.floor((h.x + h.w - 4) / T), ty) === '^';
}
const api = { T, HEROES, create, step, select, moveHero, updateSteam, solid, tileAt, isOn, hit, all, ctrl, makeHero, STAR_RANGE };
root.LostGifts = Object.assign(root.LostGifts || {}, api);
if (typeof module !== 'undefined') module.exports = root.LostGifts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
