/* Проверка уровней The Lost Gifts: node the-lost-gifts/tests/check-lost-gifts.cjs
   1) ПРОХОЖДЕНИЕ: бот проходит каждый уровень на настоящем движке и собирает все подарки. Путь каждого героя
      ищется перебором ввода по той же функции движения, что и в игре.
   2) НУЖНЫ ВСЕ: перебор достижимых мест без одной способности с упрощениями в пользу игрока. Контроль: со всеми
      способностями тот же перебор обязан довести до выхода всех троих.
   Флаги: --walk только прохождение, --need только способности. */
const G = require('../engine.js'); require('../levels.js');
const { T } = G, F = 4;
const clone = h => Object.assign({}, h, { safe: { x: h.safe.x, y: h.safe.y } });
const key = h => [Math.round(h.x / 4), Math.round(h.y / 4), Math.round(h.vy), h.ground ? 1 : 0, h.jumps, h.coyote > 0 ? 1 : 0, h.cut ? 1 : 0, h.shadow, h.dashed ? 1 : 0, h.shadow ? h.face : 0].join();
const DEADLY = (S, h) => h.y > S.H * T || ['^'].includes(G.tileAt(S, Math.floor((h.x + 11) / T), Math.floor((h.y + h.h - 2) / T)));
/* BFS по вводу. goal(h) → true останавливает. */
function search(S, h0, goal, { dash = true, cap = 900000 } = {}) {
  const seen = new Set(), st = clone(h0), Q = [{ h: st, p: null, a: null }]; seen.add(key(st));
  const evs = S.ev; S.ev = [];
  const acts = [];
  for (const d of [{}, { r: 1 }, { l: 1 }]) { acts.push(d, Object.assign({ j: 1 }, d), Object.assign({ j: 1, jp: 1 }, d)); }
  if (h0.k === 'K' && dash) acts.push({ dash: 1, r: 1 }, { dash: 1, l: 1 });
  let res = null;
  for (let i = 0; i < Q.length && i < cap && !res; i++) {
    const n = Q[i];
    for (const a of acts) {
      if (a.dash && (n.h.dashed || n.h.shadow || n.h.cloak)) continue;
      if (n.h.shadow && a !== acts[0]) continue;
      const h = clone(n.h); let dead = false, g = false;
      if (a.dash) { h.face = a.r ? 1 : -1; h.shadow = 22; h.dashed = true; h.cd = 40; }
      for (let f = 0; f < F; f++) { G.moveHero(S, h, a.jp && f ? { l: a.l, r: a.r, j: 1 } : a); if (DEADLY(S, h)) { dead = true; break; } }
      S.ev.length = 0;
      if (dead) continue;
      const k = key(h); if (seen.has(k)) continue; seen.add(k);
      const m = { h, p: n, a }; Q.push(m);
      if (goal && goal(h)) { res = m; break; }
    }
  }
  S.ev = evs;
  if (!res) return null;
  const path = []; for (let n = res; n.p; n = n.p) path.unshift(n.a);
  return path;
}
/* ---------- 1. Прохождение ---------- */
class Bot {
  constructor(i) { this.S = G.create(G.LEVELS[i]); this.i = i; }
  tick(inp = {}) { G.step(this.S, inp); }
  wait(n = 20) { while (n--) this.tick(); return this; }
  sel(k) { G.select(this.S, k); if (this.S.active !== k) throw Error('нельзя выбрать ' + k); this.tick(); return this; }
  a1() { this.tick({ a1p: 1 }); return this.wait(20); }
  a2() { this.tick({ a2p: 1 }); return this.wait(20); }
  face(d) { this.tick(d > 0 ? { r: 1 } : { l: 1 }); return this; }
  goal(pred, name) {
    const S = this.S, h = G.ctrl(S);
    if (pred(h)) return this;
    const p = search(S, h, pred);
    if (!p) throw Error(`уровень ${this.i + 1}, кадр ${S.t}: ${S.active} не может: ${name} (сейчас x=${(h.x / T).toFixed(1)} y=${(h.y / T).toFixed(1)})`);
    for (const a of p) for (let f = 0; f < F; f++) {
      if (a.dash && !f) { G.ctrl(S).face = a.r ? 1 : -1; G.ctrl(S).cd = 0; this.tick({ a2p: 1 }); continue; }
      this.tick(a.jp && f ? { l: a.l, r: a.r, j: 1 } : a);
    }
    return this;
  }
  /* встать на пол: x клетки, y — ряд, где стоят ноги */
  to(x, row) { return this.goal(h => h.ground && !h.shadow && Math.abs(h.x + h.w / 2 - (x + .5) * T) < 8 && (row === undefined || Math.abs(h.y + h.h - (row + 1) * T) < 3), `дойти до (${x},${row})`).wait(4); }
  gift(n) { const g = this.S.objs.filter(o => o.t === 'gift')[n]; if (g.got) return this; this.goal(h => G.hit(h, g.x * T + 4, g.y * T + 4, T - 8, T - 8), 'подарок ' + n).wait(90); if (!g.got) throw Error('подарок не взят ' + n); return this; }
  on(id) { if (!G.isOn(this.S, id)) throw Error(`уровень ${this.i + 1}: ${id} не включено`); return this; }
  airStar(y) { // двойной прыжок и бросок звезды на нужной высоте
    const h = G.ctrl(this.S); let thrown = false;
    for (let f = 0; f < 70; f++) { const c = (h.y + h.h / 2) / T; const inp = { j: 1, jp: f === 0 || f === 17 }; if (!thrown && f > 17 && Math.abs(c - y - .5) < .45) { inp.a1p = 1; thrown = true; } this.tick(inp); }
    return this.wait(30);
  }
  walkCloaked(x) { const K = this.S.heroes.K; if (!K.cloak) this.a1(); let n = 0; while (Math.abs(K.x + K.w / 2 - (x + .5) * T) > 3) { this.tick(K.x + K.w / 2 < (x + .5) * T ? { r: 1 } : { l: 1 }); if (++n > 1500) throw Error('плащ не дошёл до ' + x); } return this; }
}
const WALK = [
  b => { // Кузня
    b.sel('E').to(7, 10).face(-1).a2().gift(0).a2().to(9, 10).face(1).a1();
    b.sel('A').to(16, 10).face(1).airStar(6).on('d1').gift(1);
    b.sel('K').to(28, 10).to(35, 10).on('g1');
    b.sel('E').to(39, 10).face(1).a2();
    b.sel('K').to(44, 5).to(57, 10);
    b.sel('A').to(45, 5).gift(2).to(56, 10);
    b.sel('E').to(44, 5).to(57, 10);
  },
  b => { // Обсерватория
    b.sel('A').to(5, 12).a2(); b.gift(0).to(19, 12).on('d1'); b.a2();
    for (const k of ['K', 'E', 'A']) b.sel(k).to(20, 12);
    b.sel('K').walkCloaked(33); b.sel('E').to(30, 12).face(1).a1().on('v1');
    b.sel('K').a1().to(40, 12).on('b1'); b.sel('E').to(51, 12); b.sel('K').to(50, 12); b.sel('A').to(52, 12);
    b.face(1); let n = 0; while (!b.S.beetles[0].stun) { b.a1(); if (++n > 40) throw Error('жук не оглушён'); }
    b.gift(1).to(62, 12); b.face(-1); b.S.beetles[0].stun = 0;
    for (const k of ['K', 'E']) { b.sel('A'); n = 0; while (b.S.beetles[0].stun < 200) { b.a1(); if (++n > 60) throw Error('жук'); } b.sel(k).to(62, 12); }
    b.sel('E').to(61, 12).face(1).a2(); b.sel('A').to(67, 7).gift(2).to(70, 7);
    b.sel('K').to(71, 7); b.sel('E').to(71, 7);
  },
  b => { // Сокровищница
    b.sel('E').to(4, 14).face(-1).a1().gift(1);
    b.sel('A').to(7, 6).face(1); let n = 0; while (!b.S.beetles[0].stun) { b.a1(); if (++n > 40) throw Error('жук не оглушён'); }
    b.to(19, 6).face(1).a1().wait(30).on('d1');
    b.sel('E').to(19, 14);
    b.sel('K').to(27, 14).on('d2');
    b.sel('E').to(22, 14).face(1).a1().on('g1');
    b.sel('A').to(22, 6).a2(); b.gift(0).a2(); b.to(25, 14);
    b.sel('A').to(34, 14).a2(); b.to(43, 14).on('d3').a2();
    b.sel('E').to(34, 14).face(1).a2(); b.sel('K').to(43, 14); b.sel('A').to(42, 14); b.sel('E').to(41, 14).a2();
    b.sel('K').walkCloaked(53); b.sel('A').to(49, 14).face(1).a1().wait(40).on('s1');
    b.sel('K').a1().to(60, 14).on('b1'); b.sel('E').to(69, 14); b.sel('A').to(70, 14); b.sel('K').to(70, 14);
    b.sel('E').to(71, 14).face(1); b.a2(); b.sel('K').to(75, 9); b.sel('A').to(76, 9); b.sel('E').to(74, 9).a2(); b.face(1).a2();
    b.sel('A').gift(2).to(70, 5).to(60, 5); b.sel('K').to(71, 5).to(60, 5); b.sel('E').to(71, 5).to(60, 5);
  }
];
/* ---------- 2. Завышенная оценка достижимости ----------
   Упрощения только в пользу игрока: плиты срабатывают навсегда, жуков нет, пар исчезает, как только до него
   дошёл Хранитель с плащом, пружина доступна каждому герою везде, где может стоять Инженер. */
function reachable(i, ban) {
  const S = G.create(G.LEVELS[i]), L = G.LEVELS[i], X = L.exit, has = k => !ban.includes(k);
  S.beetles = []; S.heroes.K.cloak = false;
  const jumps = G.HEROES.A.jumps; if (!has('double')) G.HEROES.A.jumps = 1;
  const cell = h => Math.round(h.x / 16) * 1000 + Math.round((h.y + h.h) / 8);
  const by = new Set(); let changed = true, eCells = new Set(), aCells = new Map();
  while (changed) {
    changed = false;
    for (const o of S.objs) if (o.t === 'door' || o.t === 'grate') o.open = !!S.latched[o.id];
    G.updateSteam(S);
    const mark = id => { if (!S.latched[id]) { S.latched[id] = true; changed = true; } };
    for (const k of ['E', 'A', 'K', 'C']) {
      if (k === 'C' && !has('cat')) continue;
      const Q = [], seen = new Set(), push = h => { const q = [Math.round(h.x / 6), Math.round(h.y / 6), Math.round(h.vy), h.ground ? 1 : 0, h.jumps, h.shadow, h.shadow ? h.face : 0, h.dashed ? 1 : 0].join(); if (!seen.has(q)) { seen.add(q); Q.push(h); } };
      if (k === 'C') for (const h of aCells.values()) { const c = G.makeHero('C', 0, 0); c.x = h.x + 1; c.y = h.y + h.h - c.h; c.ground = true; push(c); } else push(clone(S.heroes[k]));
      const acts = [{ j: 1 }, { j: 1, r: 1 }, { j: 1, l: 1 }, { j: 1, jp: 1 }, { j: 1, jp: 1, r: 1 }, { j: 1, jp: 1, l: 1 }];
      const cells = new Set();
      for (let n = 0; n < Q.length; n++) {
        const h0 = Q[n];
        if (h0.ground && !h0.shadow) {
          const c = cell(h0); if (!cells.has(c)) { cells.add(c); if (k === 'A') aCells.set(c, h0); if (k === 'E') eCells.add(c);
            if (has('spring') && k !== 'C' && (k === 'E' || eCells.has(c))) { const f = clone(h0); f.vy = -14; f.ground = false; f.coyote = 0; f.jumps = 1; f.cut = false; push(f); } }
          if (k === 'K' && has('dash')) for (const d of [1, -1]) { const f = clone(h0); f.face = d; f.shadow = 22; f.dashed = true; push(f); }
        } else if (k === 'K' && has('dash') && !h0.dashed && !h0.shadow) for (const d of [1, -1]) { const f = clone(h0); f.face = d; f.shadow = 22; f.dashed = true; push(f); }
        for (const a of h0.shadow ? [acts[0]] : acts) {
          const h = clone(h0); let dead = false;
          for (let f = 0; f < F && !dead; f++) {
            G.moveHero(S, h, a.jp && f ? { l: a.l, r: a.r, j: 1 } : a); if (DEADLY(S, h)) { dead = true; break; }
            if (k !== 'C' && G.hit(h, X.x * T, X.y * T, X.w * T, X.h * T)) by.add(k);
            for (const o of S.objs) {
              if (S.latched[o.id]) continue;
              if (o.t === 'button' || o.t === 'plate') { if (G.hit(h, o.x * T, o.y * T + 14, T, 19)) mark(o.id); }
              else if (o.t === 'machine') { if (k === 'E' && has('torch') && G.hit(h, o.x * T - 40, o.y * T - T, T + 80, 2 * T)) mark(o.id); }
              else if (o.t === 'crystal') { if (k === 'A' && has('star') && Math.abs(h.y + h.h / 2 - 2 - o.y * T - 16) < 23 && Math.abs(h.x - o.x * T) < G.STAR_RANGE + 24) { let ok = true; const from = Math.floor((h.x + 11) / T), s = Math.sign(o.x - from); for (let x = from; s && x !== o.x; x += s) if (G.solid(S, x, Math.floor((h.y + 20) / T), 'star')) ok = false; if (ok) mark(o.id); } }
              else if (o.t === 'steam' && k === 'K' && has('cloak') && o.len > 0 && G.hit(h, o.px, o.y * T, o.len, T) && !S.free) { S.free = true; S.steam.forEach(s => { s.max = 0; }); changed = true; }
            }
            if (k === 'E' && has('torch')) for (const d of [-1, 1]) { const tx = Math.floor((h.x + 11 + d * 40) / T); for (const dy of [4, 40]) { const ty = Math.floor((h.y + dy) / T); if (G.tileAt(S, tx, ty) === 'B') { S.grid[ty * S.W + tx] = ' '; changed = true; } } }
          }
          S.ev.length = 0; if (!dead) push(h);
        }
      }
    }
  }
  G.HEROES.A.jumps = jumps;
  return [...by].sort().join('');
}
let fail = 0; const say = (ok, m) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
if (!process.argv.includes('--need')) WALK.forEach((w, i) => {
  const n = G.LEVELS[i].id;
  try { const b = new Bot(i); w(b); b.wait(5); const tot = b.S.objs.filter(o => o.t === 'gift').length;
    if (!b.S.won) console.log(b.S.atExit, b.S.order.map(k => [k, b.S.heroes[k].x / T, b.S.heroes[k].y / T]));
    say(b.S.won, `${n}: бот дошёл до дирижабля втроём (${(b.S.t / 60).toFixed(0)} с)`); say(b.S.gifts === tot, `${n}: подарки ${b.S.gifts}/${tot}`); say(b.S.falls === 0, `${n}: падений ${b.S.falls}`);
  } catch (e) { say(false, n + ': ' + e.message); }
});
const NEED = [['torch', 'spring', 'star', 'dash'], ['cat', 'cloak', 'spring'], ['star', 'torch', 'dash', 'spring', 'cat', 'cloak']];
if (!process.argv.includes('--walk')) NEED.forEach((list, i) => {
  const n = G.LEVELS[i].id, full = reachable(i, []);
  say(full === 'AEK', `${n}: оценка со всеми способностями — выход достижим (${full})`);
  for (const a of list) { const r = reachable(i, [a]); say(r !== 'AEK', `${n}: без «${a}» уровень не пройти (дойдут: ${r || 'никто'})`); }
});
console.log(fail ? `\nОШИБОК: ${fail}` : '\nВСЕ ПРОВЕРКИ ПРОЙДЕНЫ'); process.exit(fail ? 1 : 0);
