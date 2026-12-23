/* The Lost Gifts — уровни. Координаты в клетках: x слева направо, y сверху вниз.
   Клетки: '#' камень, 'B' ящик (сжигает Инженер), '=' помост, '^' шипы, ' ' пусто.
   Объекты с одинаковым id связаны: button/crystal/machine включают навсегда, plate — пока на ней стоят. */
(function (root) {
'use strict';
function build(W, H, floor, f) {
  const L = { W, H, grid: new Array(W * H).fill(' '), objs: [], spawn: {}, signs: [] };
  const rect = (x1, y1, x2, y2, c) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) L.grid[y * W + x] = c; };
  const add = (t, x, y, o) => L.objs.push(Object.assign({ t, x, y }, o));
  const gate = (t, id, x, y1, y2) => { for (let y = y1; y <= y2; y++) add(t, x, y, { id, main: y === y1 }); };
  rect(0, 0, W - 1, 0, '#'); rect(0, 0, 0, H - 1, '#'); rect(W - 1, 0, W - 1, H - 1, '#'); rect(0, floor, W - 1, H - 1, '#');
  f({ L, rect, add, gate, sign: (x, y, ru, en) => L.signs.push({ x, y, ru, en }), exit: (x, y, w, h) => { L.exit = { x, y, w, h }; } });
  return L;
}
const LEVELS = [
 Object.assign(build(62, 14, 11, ({ L, rect, add, gate, sign, exit }) => {
  L.spawn = { E: [4, 10], A: [3, 10], K: [2, 10] };
  sign(5, 10, 'Подарки украдены! Приведите к дирижаблю всех троих. Переключайте героев портретами.', 'The gifts are stolen! Bring all three heroes to the airship. Tap portraits to switch.');
  rect(4, 6, 6, 6, '='); add('gift', 5, 5);
  rect(10, 1, 11, 8, '#'); rect(10, 9, 11, 10, 'B');
  sign(8, 10, 'Инженер: факел сжигает ящики.', 'Engineer: the torch burns crates.');
  sign(15, 10, 'Астромантка: двойной прыжок и звезда. Попади в кристалл в воздухе.', 'Astromancer: double jump, then throw a star at the crystal in mid-air.');
  add('crystal', 19, 6, { id: 'd1' }); rect(20, 1, 21, 8, '#'); gate('door', 'd1', 20, 9, 10);
  add('gift', 25, 8);
  sign(27, 10, 'Хранитель: рывок в тень проходит сквозь решётку. За ней кнопка для остальных.', 'Keeper: the shadow dash slips through the grate. The button behind it lets the others in.');
  rect(30, 1, 31, 8, '#'); gate('grate', 'g1', 30, 9, 10); gate('grate', 'g1', 31, 9, 10); add('button', 35, 10, { id: 'g1' });
  sign(39, 10, 'Инженер ставит пружину: на ней высоко прыгнет любой. Повторное нажатие её убирает.', 'Engineer places a spring anyone can bounce on. Press again to take it back.');
  rect(42, 6, 50, 10, '#'); add('gift', 46, 2);
  exit(56, 9, 3, 2);
 }), { id: 'forge', bg: 'forge', ru: 'Кузня', en: 'The Forge' }),

 Object.assign(build(76, 16, 13, ({ L, rect, add, gate, sign, exit }) => {
  L.spawn = { E: [4, 12], A: [3, 12], K: [2, 12] }; L.start = 'A';
  sign(5, 12, 'Астромантка может выпустить котёнка: он пролезет в узкий лаз и нажмёт кнопку.', 'The Astromancer can send her kitten through the narrow duct to press the button.');
  rect(7, 12, 7, 12, '#'); rect(8, 11, 8, 12, '#'); rect(9, 10, 11, 10, '=');
  rect(12, 1, 16, 11, '#'); rect(12, 8, 16, 9, ' '); gate('door', 'd1', 14, 8, 9);
  add('gift', 14, 12); add('button', 19, 12, { id: 'd1' });
  sign(22, 12, 'Пар сдувает всех, кроме Хранителя в плаще. Идите за его спиной: Инженер починит вентиль.', 'Steam blows everyone back except the cloaked Keeper. Follow behind him so the Engineer can fix the valve.');
  rect(24, 1, 36, 10, '#'); add('steam', 36, 11, { id: 'v1', dir: -1, max: 14 }); add('steam', 36, 12, { id: 'v1', dir: -1, max: 14 });
  add('machine', 31, 12, { id: 'v1' });
  sign(39, 12, 'Мост держится, пока кто-то стоит на плите. С другой стороны есть вторая.', 'The bridge holds while someone stands on a plate. There is another one across.');
  add('plate', 40, 12, { id: 'b1' }); add('plate', 51, 12, { id: 'b1' });
  rect(42, 13, 48, 15, ' '); rect(42, 15, 48, 15, '^'); for (let x = 42; x <= 48; x++) add('bridge', x, 13, { id: 'b1' });
  sign(52, 12, 'Звезда оглушает заводного жука.', 'A star stuns the clockwork beetle.');
  rect(55, 1, 60, 10, '#'); add('beetle', 54, 12, { x1: 54, x2: 60 }); add('gift', 58, 12);
  rect(64, 8, 74, 12, '#'); add('gift', 67, 3);
  exit(70, 6, 3, 2);
 }), { id: 'observatory', bg: 'observatory', ru: 'Обсерватория', en: 'The Observatory' }),

 Object.assign(build(80, 18, 15, ({ L, rect, add, gate, sign, exit }) => {
  L.spawn = { E: [6, 14], A: [4, 6], K: [33, 14] }; L.start = 'A';
  rect(1, 7, 58, 8, '#'); rect(29, 1, 58, 6, '#');
  // верхний ярус: Астромантка
  sign(5, 6, 'Вас разделили. Каждый может открыть путь другому.', 'You were split up. Each of you can open the way for another.');
  add('beetle', 9, 6, { x1: 9, x2: 16 });
  rect(20, 1, 20, 4, '#'); gate('grate', 'g1', 20, 5, 6); add('crystal', 27, 6, { id: 'd1' });
  sign(18, 6, 'Звезда пролетает сквозь решётку.', 'A star flies through the grate.');
  rect(24, 7, 26, 8, ' '); rect(29, 6, 31, 6, ' '); add('gift', 31, 6);
  // нижний ярус: Инженер
  rect(3, 9, 3, 12, '#'); rect(3, 13, 3, 14, 'B'); add('gift', 1, 14);
  rect(14, 9, 14, 12, '#'); gate('door', 'd1', 14, 13, 14);
  rect(21, 9, 21, 12, '#'); gate('door', 'd2', 21, 13, 14); add('machine', 23, 14, { id: 'g1' });
  add('button', 27, 14, { id: 'd2' });
  // камера Хранителя
  rect(29, 9, 29, 12, '#'); gate('grate', 'd2', 29, 13, 14);
  rect(37, 9, 40, 14, '#'); rect(37, 14, 40, 14, ' '); rect(37, 10, 40, 11, ' '); gate('door', 'd3', 39, 10, 11);
  add('button', 43, 14, { id: 'd3' });
  sign(45, 14, 'Кристалл в конце трубы. Астромантке нужно подойти под защитой плаща.', 'The crystal is at the far end. The Astromancer needs the cloak to get in range.');
  rect(47, 9, 58, 12, '#'); add('steam', 58, 13, { id: 's1', dir: -1, max: 13 }); add('steam', 58, 14, { id: 's1', dir: -1, max: 13 });
  add('crystal', 56, 14, { id: 's1' });
  add('plate', 60, 14, { id: 'b1' }); add('plate', 69, 14, { id: 'b1' });
  rect(61, 15, 67, 17, ' '); rect(61, 17, 67, 17, '^'); for (let x = 61; x <= 67; x++) add('bridge', x, 15, { id: 'b1' });
  rect(73, 10, 78, 14, '#'); rect(63, 6, 75, 6, '='); rect(59, 6, 62, 7, '#'); add('gift', 77, 5);
  sign(71, 14, 'Последний подъём: дирижабль ждёт наверху слева.', 'The last climb: the airship waits up on the left.');
  exit(59, 4, 3, 2);
 }), { id: 'treasury', bg: 'treasury', ru: 'Сокровищница', en: 'The Treasury' })
];
root.LostGifts = Object.assign(root.LostGifts || {}, { LEVELS });
if (typeof module !== 'undefined') module.exports = root.LostGifts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
