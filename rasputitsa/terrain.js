// Рельеф, дороги, реки и поверхности. Чистый JS без графики: им пользуются и физика, и рендер.
export const N = 1025, CELL = 0.6, SIZE = (N - 1) * CELL, HALF = SIZE / 2;
export const DN = 4096, DC = SIZE / DN;            // карта колеи: 15 см на ячейку
export const DMAX = 0.62, DZERO = 0.12;            // глубина = v/255*DMAX - DZERO
export const WATER = 0;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, o = 4) { let a = .5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; }
// Трассы. Первая - лесное кольцо, вторая проходит через деревню
export const MAPS = [
  { id: 'forest', n: 'Лесное кольцо', o: [0, 0], rx: z => 38 * Math.sin(z * .012) + 9 * Math.sin(z * .033 + 1), camp: { x: -136, z: 28, a: -1.0 }, start: 4,
    kinds: t => t < .05 ? 0 : t < .12 ? 1 : t < .17 ? 0 : t < .36 ? 2 : t < .43 ? 0 : t < .485 ? 1 : t < .54 ? 0 : t < .575 ? 4 : t < .63 ? 1 : t < .70 ? 3 : t < .80 ? 2 : t < .85 ? 0 : t < .92 ? 1 : 0,
    kindsT: t => t < .14 ? 0 : t < .4 ? 1 : t < .52 ? 0 : t < .68 ? 3 : t < .9 ? 1 : 0,
    pts: [['Чёрная топь', .1], ['Деревянный мост', 'bridge'], ['Сосновый поворот', .36], ['Моховое болото', .46], ['Бревенчатая гать', .557], ['Каменный взлёт', .665], ['Брод', 'ford'], ['Кислая низина', .885], ['Сторожка', 0]] },
  { id: 'village', n: 'Через деревню', o: [310, 170], rx: z => 40 + 20 * Math.sin(z * .013 + .6) + 7 * Math.sin(z * .031), camp: { x: 172, z: 34, a: 1.2 }, start: 4,
    village: { n: 'Большие Лужи', x: -130, z: -2, hx: 50, hz: 100, y: 5 },
    kinds: t => t < .03 ? 2 : t < .055 ? 0 : t < .078 ? 1 : t < .115 ? 2 : t < .165 ? 0 : t < .235 ? 1 : t < .30 ? 0 : t < .40 ? 2 : t < .455 ? 3 : t < .49 ? 0 : t < .55 ? 1 : t < .585 ? 4 : t < .625 ? 1 : t < .69 ? 0 : t < .79 ? 2 : t < .87 ? 1 : t < .93 ? 0 : 2,
    kindsT: t => t < .2 ? 0 : t < .45 ? 1 : t < .6 ? 0 : t < .78 ? 3 : 1,
    pts: [['Деревенская лужа', .067], ['Околица', .15], ['Тракторная колея', .205], ['Брод', 'ford'], ['Каменный склон', .44], ['Гнилое болото', .52], ['Гать', .568], ['Мост через реку', 'bridge'], ['Глиняный спуск', .83], ['Большие Лужи', 0]] }
];
export let MAP = MAPS[0], camp = MAP.camp;
export function setMap(i) { MAP = MAPS[i] || MAPS[0]; camp = MAP.camp; }
export const riverX = z => MAP.rx(z);
export const riverW = z => 10.5 + 2.5 * Math.sin(z * .021 + 2);
// 1 внутри деревни, плавно до 0 за околицей
export const openAt = (x, z, w = 14) => { const v = MAP.village; return v ? smooth(w, 0, Math.max(Math.abs(x - v.x) - v.hx, Math.abs(z - v.z) - v.hz)) : 0; };

// Участки: s0..s1 - доля кольца, вид покрытия
MAPS[0].loop = [[-150, 40], [-176, -10], [-192, -66], [-146, -122], [-78, -142], [-20, -136], [30, -134], [92, -142], [160, -172], [212, -112], [186, -30], [212, 56], [172, 136], [104, 168], [48, 160], [-4, 158], [-62, 150], [-122, 192], [-198, 172], [-216, 100]];
MAPS[0].trail = [[-184, -40], [-128, -36], [-100, 10], [-112, 62], [-84, 112], [-62, 150]];
MAPS[1].loop = [[-130, -92], [-131, -40], [-127, 20], [-130, 88], [-158, 140], [-122, 196], [-60, 206], [-10, 168], [44, 158], [96, 176], [158, 206], [214, 168], [206, 108], [160, 78], [132, 26], [178, -14], [224, -58], [204, -124], [150, -150], [96, -126], [40, -118], [-16, -120], [-52, -160], [-92, -206], [-150, -202], [-168, -152]];
MAPS[1].trail = [[-128, 8], [-166, 6], [-204, 28], [-230, 74], [-222, 124], [-192, 150], [-157, 142]];
function spline(p, closed) {
  const out = [], n = p.length, seg = closed ? n : n - 1, g = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < seg; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  if (!closed) out.push(p[n - 1].slice());
  const r = [out[0]]; let acc = 0; const src = closed ? [...out, out[0]] : out;                  // шаг 0.5 м
  for (let i = 1; i < src.length; i++) { let [ax, az] = src[i - 1]; const [bx, bz] = src[i]; let L = Math.hypot(bx - ax, bz - az);
    while (acc + L >= .5) { const k = (.5 - acc) / L; ax += (bx - ax) * k; az += (bz - az) * k; r.push([ax, az]); L = Math.hypot(bx - ax, bz - az); acc = 0; } acc += L; }
  return r;
}
export const BRIDGE = { z: 0, x0: 0, x1: 0, y: 2.3, w: 2.5 };
export const FORD = { x: 0, z: 0 };

export function buildTerrain() {
  const H = new Float32Array(N * N), W = new Uint8Array(N * N * 4), M = new Uint8Array(N * N * 4), RD = new Float32Array(N * N).fill(99);
  const roads = [{ p: spline(MAP.loop, true), closed: true }, { p: spline(MAP.trail, false), closed: false }], [ox, oz] = MAP.o;
  const base = (x, z) => {
    const dr = Math.abs(x - riverX(z)) - riverW(z);
    let h = 1.5 + smooth(2, 75, dr) * (fbm(x * .0085 + 5 + ox, z * .0085 + 3 + oz, 4) * 25 - 6) + (fbm(x * .05, z * .05, 3) - .5) * 1.7 * smooth(0, 20, dr);
    h += (fbm(x * .22 + 50, z * .22, 2) - .5) * .42 * smooth(1, 8, dr);
    const e = Math.max(Math.abs(x), Math.abs(z)); h += smooth(HALF - 62, HALF - 8, e) * 30 * (1 - .85 * smooth(26, 8, Math.abs(dr)) * (Math.abs(z) > Math.abs(x) ? 1 : 0));
    h = Math.max(h, 1.1); const v = MAP.village; if (v) h = lerp(h, v.y + (z - v.z) * .008 + (fbm(x * .03, z * .03, 2) - .5) * 1.3, openAt(x, z, 60));
    return h;
  };
  // --- профиль дорог
  const L = roads[0].p, nL = L.length;
  let bi = 0, bd = 1e9, fi = 0, fd = 1e9;
  L.forEach(([x, z], i) => { const d = Math.abs(x - riverX(z)); if (z < 0 && d < bd) { bd = d; bi = i; } if (z > 0 && d < fd) { fd = d; fi = i; } });
  FORD.x = L[fi][0]; FORD.z = L[fi][1];
  // мост прямой: выравниваем z рядом с ним
  const bz = L[bi][1], bx = L[bi][0]; BRIDGE.z = bz; BRIDGE.x0 = bx - 17; BRIDGE.x1 = bx + 17;
  L.forEach(p => { if (p[1] < 0) { const k = smooth(48, 20, Math.abs(p[0] - bx)); p[1] = lerp(p[1], bz, k); } });
  // виды покрытия по длине кольца: 0 грунт,1 грязь,2 гравий,3 камень,4 гать
  const kinds = (i, r) => {
    return r === 1 ? MAP.kindsT(i / roads[1].p.length) : MAP.kinds(i / nL);
  };
  for (let r = 0; r < 2; r++) {
    const R = roads[r], n = R.p.length; let y = R.p.map(p => base(p[0], p[1]));
    if (r === 1) { const near = p => { let b = 0, d = 1e9; L.forEach((q, i) => { const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (e < d) { d = e; b = i; } }); return roads[0].y[b]; };
      const a = near(R.p[0]), b = near(R.p[n - 1]); y = y.map((v, i) => lerp(b, lerp(a, v, smooth(0, 60, i)), smooth(n - 1, n - 61, i))); }
    for (let pass = 0; pass < 4; pass++) { const w = 18, o = new Array(n); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { const j = R.closed ? (i + k + n) % n : clamp(i + k, 0, n - 1); s += y[j]; c++; } o[i] = s / c; } y = o; }
    if (r === 0) for (let i = 0; i < n; i++) {
      const d = Math.abs(R.p[i][0] - bx); if (R.p[i][1] < 0) y[i] = lerp(y[i], BRIDGE.y, smooth(44, 17, d));
      if (R.p[i][1] > 0) { const df = Math.hypot(R.p[i][0] - FORD.x, R.p[i][1] - FORD.z); y[i] = lerp(y[i], -.55, smooth(27, 8, df)); }
    }
    R.y = y; R.k = R.p.map((_, i) => kinds(i, r));
  }
  // --- растеризация дорог
  const RI = new Int32Array(N * N).fill(-1);
  for (let r = 0; r < 2; r++) { const R = roads[r]; R.p.forEach(([x, z], i) => {
    const cx = Math.round((x + HALF) / CELL), cz = Math.round((z + HALF) / CELL), q = 22;
    for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const k = Z * N + X, d = Math.hypot(X * CELL - HALF - x, Z * CELL - HALF - z); if (d < RD[k]) { RD[k] = d; RI[k] = r * 100000 + i; } }
  }); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF; let h = base(x, z);
    const n1 = fbm(x * .11 + 9, z * .11, 3), n2 = noise(x * .6, z * .6);
    let dirt = 0, mud = 0, grav = 0, rock = 0;
    const dr = Math.abs(x - riverX(z)) - riverW(z);
    mud = smooth(.66, .74, fbm(x * .03 + 40, z * .03 + 7, 3)) * .85 * (1 - smooth(6, 12, h));
    rock = smooth(.7, .78, fbm(x * .04 + 80, z * .04, 3));
    const e = Math.max(Math.abs(x), Math.abs(z)); rock = Math.max(rock, smooth(HALF - 42, HALF - 22, e) * .8);
    if (dr < 7) { grav = Math.max(grav, smooth(6, 1.5, dr + n1 * 4)); }
    const op = MAP.village ? openAt(x, z) : 0; if (op) { mud *= 1 - op; rock *= 1 - op; dirt = Math.max(dirt, op * smooth(.5, .62, n1 + .16 * smooth(15, 5, RD[k])) * .85); }
    if (RD[k] < 13) {
      const R = roads[RI[k] / 100000 | 0], ix = RI[k] % 100000, d = RD[k], t = smooth(12.5, 3.1, d), kd = R.k[ix];
      let ry = R.y[ix];
      if (kd === 3) ry += (noise(x * .75, z * .75) - .4) * .75 * smooth(4.5, 1.5, d) + (noise(x * .33 + 7, z * .33) - .5) * .7;   // каменистый участок
      if (kd === 1) ry += (noise(x * .28, z * .28) - .6) * .42;
      else if (kd !== 4) ry += (noise(x * .5, z * .5) - .5) * .13;
      h = lerp(h, ry, t);
      const m = smooth(3.7 + n1 * 1.4, 2.2 + n1 * .6, d); mud *= 1 - m; rock *= 1 - m; grav *= 1 - m;
      if (kd === 0) dirt = Math.max(dirt, m); else if (kd === 1) { mud = Math.max(mud, m); dirt = Math.max(dirt, smooth(6, 3, d) * .6 * (1 - m)); } else if (kd === 2) { grav = Math.max(grav, m * .85); dirt = Math.max(dirt, m * .3); } else if (kd === 3) { rock = Math.max(rock, m * (.55 + .45 * n2)); dirt = Math.max(dirt, m * .45); } else { mud = Math.max(mud, smooth(6.5, 3, d)); }
    }
    if (dr < 1.5) { // русло
      const fordK = smooth(7, 4, Math.abs(z - FORD.z - (x - FORD.x) * 0)) * (z > 0 ? 1 : 0), depth = lerp(-2.0, -.55 + (n2 - .5) * .16, fordK);
      const bed = lerp(h, depth, smooth(1.5, -5.5, dr)); h = Math.min(h, bed); grav = Math.max(grav, smooth(1.5, -1, dr)); mud *= 1 - grav; dirt *= 1 - grav; rock *= 1 - grav;
    }
    H[k] = h; const s = Math.max(1, dirt + mud + grav + rock);
    W[k * 4] = dirt / s * 255; W[k * 4 + 1] = mud / s * 255; W[k * 4 + 2] = grav / s * 255; W[k * 4 + 3] = rock / s * 255;
  }
  const nx = new Float32Array(1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, a = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], b = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], l = 1 / Math.hypot(a, b, 2 * CELL);
    M[k * 4] = -a * l * 127 + 128; M[k * 4 + 1] = -b * l * 127 + 128; M[k * 4 + 2] = 0; M[k * 4 + 3] = clamp(RD[k] / 13, 0, 1) * 255;
  }
  // --- начальная колея (старые следы)
  const D = new Uint8Array(DN * DN * 2); const z0 = Math.round(DZERO / DMAX * 255); for (let i = 0; i < DN * DN; i++) D[i * 2] = z0;
  const T = { H, W, M, RD, RI, D, roads, bridgeIdx: bi, fordIdx: fi, z0 };
  const dep = [.05, .2, .025, 0, .1];
  roads.forEach((R, r) => { for (let off of [-.82, .82]) for (let i = 0; i < R.p.length; i++) {
    const n = R.p.length, a = R.p[R.closed ? (i + n - 2) % n : Math.max(0, i - 2)], b = R.p[R.closed ? (i + 2) % n : Math.min(n - 1, i + 2)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, w = off + (noise(i * .03 + r * 50, off) - .5) * .7;
    const x = R.p[i][0] - tz / l * w, z = R.p[i][1] + tx / l * w; if (Math.abs(x - bx) < 17 && z < 0) continue;
    stamp(T, x, z, dep[R.k[i]] * (.55 + .9 * noise(i * .05, off * 9 + r)), .19, .9, .5);
  } });
  return T;
}
// Высота коренного грунта: та же триангуляция, что и у сетки
export function groundH(T, x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = T.H, k = j * N + i;
  return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b);
}
export function deformAt(T, x, z) {
  const u = clamp((x + HALF) / DC - .5, 0, DN - 1.01), v = clamp((z + HALF) / DC - .5, 0, DN - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, D = T.D, k = (j * DN + i) * 2, q = DN * 2;
  return ((D[k] * (1 - a) + D[k + 2] * a) * (1 - b) + (D[k + q] * (1 - a) + D[k + q + 2] * a) * b) / 255 * DMAX - DZERO;
}
export const onBridge = (x, z) => x > BRIDGE.x0 && x < BRIDGE.x1 && Math.abs(z - BRIDGE.z) < BRIDGE.w;
export function heightAt(T, x, z, yHint = 1e9) {
  if (onBridge(x, z) && yHint > BRIDGE.y - .7) return BRIDGE.y + .035 * Math.abs(Math.sin((x - BRIDGE.x0) * Math.PI / .32));
  return groundH(T, x, z) - deformAt(T, x, z);
}
// Вдавить грунт: глубина d (м), радиус r, след tr
export function stamp(T, x, z, d, r, tr, bank = .35) {
  const D = T.D, cu = (x + HALF) / DC - .5, cv = (z + HALF) / DC - .5, R = r / DC, q = Math.ceil(R * 2.1);
  const i0 = Math.max(0, Math.floor(cu - q)), i1 = Math.min(DN - 1, Math.ceil(cu + q)), j0 = Math.max(0, Math.floor(cv - q)), j1 = Math.min(DN - 1, Math.ceil(cv + q));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const e = Math.hypot(i - cu, j - cv) / R, k = (j * DN + i) * 2;
    if (e < 1.25) { const w = 1 - smooth(.55, 1.25, e), v = (d * w + DZERO) / DMAX * 255; if (v > D[k] && d > 0) D[k] = v; D[k + 1] = Math.max(D[k + 1], tr * w * 255); }
    else if (e < 2.1) { const w = Math.sin((e - 1.25) / .85 * Math.PI) * bank * d, v = (DZERO - w) / DMAX * 255; if (D[k] <= T.z0 && v < D[k]) D[k] = Math.max(0, v); }
  }
  return [i0, j0, i1, j1];
}
// Свойства покрытий. mu - сцепление, roll - сопротивление качению, sink - глубина мягкого слоя, soft - как быстро роет
export const SURF = {
  forest: { n: 'Лесная подстилка', mu: .58, roll: .045, sink: .05, soft: .35, slipK: 7 },
  dirt: { n: 'Мокрый грунт', mu: .64, roll: .026, sink: .05, soft: .3, slipK: 9 },
  mud: { n: 'Глубокая грязь', mu: .46, roll: .075, sink: .34, soft: 1, slipK: 3.5 },
  gravel: { n: 'Гравий', mu: .74, roll: .018, sink: .02, soft: .1, slipK: 10 },
  rock: { n: 'Камни', mu: .92, roll: .012, sink: 0, soft: 0, slipK: 16 },
  wood: { n: 'Мокрые брёвна', mu: .47, roll: .014, sink: 0, soft: 0, slipK: 14 },
  river: { n: 'Речное дно', mu: .55, roll: .05, sink: .03, soft: .1, slipK: 7 }
};
const KEYS = ['forest', 'dirt', 'mud', 'gravel', 'rock'];
export function surfaceAt(T, x, z, y, out) {
  let s = out || {};
  if ((onBridge(x, z) && y > BRIDGE.y - .7) || corduroy(T, x, z)) { const w = SURF.wood; s.mu = w.mu; s.roll = w.roll; s.sink = 0; s.soft = 0; s.slipK = w.slipK; s.key = 'wood'; return s; }
  const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1), k = (j * N + i) * 4, W = T.W;
  const w = [0, W[k] / 255, W[k + 1] / 255, W[k + 2] / 255, W[k + 3] / 255]; w[0] = Math.max(0, 1 - w[1] - w[2] - w[3] - w[4]);
  s.mu = s.roll = s.sink = s.soft = s.slipK = 0; let b = -1;
  for (let q = 0; q < 5; q++) { const f = SURF[KEYS[q]]; s.mu += f.mu * w[q]; s.roll += f.roll * w[q]; s.sink += f.sink * w[q]; s.soft += f.soft * w[q]; s.slipK += f.slipK * w[q]; if (w[q] > b) { b = w[q]; s.key = KEYS[q]; } }
  if (y < WATER - .05 && Math.abs(x - riverX(z)) < 16) { const f = SURF.river; s.mu = Math.min(s.mu, f.mu); s.roll = f.roll; s.key = 'river'; }
  return s;
}
// Гать: брёвна поперёк дороги
export function corduroy(T, x, z) {
  const i = clamp(Math.round((x + HALF) / CELL), 0, N - 1), j = clamp(Math.round((z + HALF) / CELL), 0, N - 1), k = j * N + i; if (T.RD[k] > 1.9) return false;
  const q = T.RI[k]; return q >= 0 && q < 100000 && T.roads[0].k[q] === 4;
}
