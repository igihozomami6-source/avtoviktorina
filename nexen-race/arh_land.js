// «Архангельск»: рельеф городского круга. Соломбала, мост через Кузнечиху, набережная, пляж, железнодорожный мост, поля левого берега и обратно через ремонт дороги, Мхи и карьер.
// План взят со спутникового снимка: очертания берегов и порядок мест настоящие, расстояния сжаты примерно вшестеро.
import { N, CELL, HALF, SIZE, DN, DC, DMAX, DZERO, FORD, BRIDGE, MAP, noise, fbm, smooth, stamp, spline } from './terrain.js?v=66';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
// точка: x, z, высота, покрытие до следующей точки, пояс (0 песок, 1 луг, 2 лес)
// покрытие: 0 грунт, 1 грязь, 3 камни, 7 разбитый асфальт на ремонте, 9 асфальт, 10 песок
export const ROUTE = [
  [-60, -822, 4.6, 9, 1], [-170, -824, 4.6, 9, 1], [-275, -806, 5, 9, 1], [-335, -755, 6, 9, 1], [-350, -690, 7.6, 9, 1], [-350, -640, 8.4, 9, 1], [-350, -585, 8.8, 9, 1], [-350, -530, 8.4, 9, 1], [-354, -482, 7.2, 9, 1],
  [-392, -430, 5.6, 9, 1], [-466, -398, 5.2, 9, 1], [-526, -352, 5.2, 9, 1], [-550, -285, 5.2, 9, 1], [-560, -222, 4.4, 9, .8], [-592, -164, 2, 10, .1], [-624, -100, 1.3, 10, 0], [-634, -20, 1.2, 10, 0], [-614, 56, 1.4, 10, 0],
  [-560, 104, 3.4, 9, .7], [-490, 138, 5.1, 9, 1], [-396, 158, 5.2, 9, 1], [-290, 172, 5.2, 9, 1], [-180, 180, 5.4, 9, 1], [-90, 176, 6, 9, 1], [-20, 158, 7.2, 9, 1], [32, 160, 8.5, 9, 1], [60, 200, 9.7, 9, 1],
  [60, 262, 10.4, 9, 1], [60, 325, 10.6, 9, 1], [60, 390, 10.4, 9, 1], [60, 448, 9.6, 9, 1], [48, 502, 8, 9, 1], [2, 540, 6, 9, 1], [-70, 546, 4.4, 0, 1], [-160, 528, 3.4, 0, 1], [-262, 508, 3.2, 0, 1], [-370, 516, 3.1, 0, 1], [-476, 560, 3, 1, 1.1], [-560, 634, 3.2, 0, 1],
  [-600, 726, 3.6, 0, 1.1], [-540, 806, 3.6, 0, 1.1], [-430, 812, 3.4, 0, 1], [-330, 752, 3.4, 0, 1], [-232, 692, 3.6, 0, 1], [-130, 700, 3.6, 0, 1], [-40, 760, 3.6, 0, 1], [50, 794, 3.9, 0, 1], [150, 794, 3.8, 0, 1], [252, 752, 3.6, 1, 1.1], [306, 670, 3.6, 0, 1], [276, 588, 4.2, 9, 1],
  [190, 548, 5.8, 9, 1], [112, 510, 8.2, 9, 1], [86, 450, 9.6, 9, 1], [86, 390, 10.4, 9, 1], [86, 325, 10.6, 9, 1], [86, 262, 10.4, 9, 1], [86, 200, 9.7, 9, 1], [100, 132, 7.8, 9, 1], [158, 74, 6, 9, 1], [244, 42, 5.2, 9, 1],
  [330, 26, 5, 7, 1], [412, 40, 4.9, 7, 1], [492, 62, 4.8, 7, 1], [572, 60, 4.6, 7, 1.1], [650, 20, 4.2, 0, 1.4], [724, -40, 3.6, 1, 1.7], [776, -122, 3.4, 1, 1.8], [768, -208, 3.8, 0, 1.5], [704, -262, 7.4, 3, .5], [622, -292, 12, 3, .3], [540, -318, 13.6, 0, .3],
  [468, -362, 9.6, 3, .4], [420, -428, 4.6, 1, 1.4], [376, -492, 4, 0, 1.3], [346, -556, 5.8, 9, 1], [340, -612, 7.4, 9, 1], [340, -660, 8, 9, 1], [340, -710, 8, 9, 1], [338, -764, 7, 9, 1], [306, -812, 5.8, 9, 1], [222, -832, 4.8, 9, 1], [120, -824, 4.6, 9, 1], [30, -821, 4.6, 9, 1]];
export const arhLoop = ROUTE.map(p => [p[0], p[1]]);
// пролёты: ось x, начало и конец по z, высота настила берётся из дороги
export const SPANS = [{ id: 'sol', x: -350, z0: -655, z1: -517 }, { id: 'railW', x: 60, z0: 203, z1: 450 }, { id: 'railE', x: 86, z0: 203, z1: 450 }, { id: 'kuz', x: 340, z0: -757, z1: -618 }];
export const RAILX = 73, railY = z => z < 203 ? lerp(5.3, 10.6, smooth(-60, 203, z)) : z < 450 ? 10.6 : lerp(3.75, 10.6, smooth(760, 450, z));
export const CROSS = [73, 797];
const PIT = [612, -205, 70];
// вода: берег города, левый берег, остров Соломбала
const SH = [[1300, -850], [950, -775], [600, -695], [340, -640], [0, -598], [-350, -540], [-500, -492], [-588, -420], [-596, -330], [-604, -240], [-644, -160], [-668, -60], [-662, 40], [-618, 118], [-520, 172], [-396, 192], [-290, 204], [-180, 212], [0, 226], [500, 238], [1300, 320],
  [1300, 610], [950, 550], [500, 452], [100, 430], [-200, 414], [-450, 392], [-700, 372], [-1300, 330], [-2400, 330], [-2400, -1300], [-760, -1300], [-668, -900], [-622, -720], [-540, -625], [-350, -632], [0, -692], [340, -735], [600, -792], [950, -868], [1300, -940]];
let SD = null; const SG = 513;
function shoreGrid() { if (SD) return; const P = []; const m = SH.length; for (let i = 0; i < m; i++) { const g = k => SH[(k + m) % m], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let k = 0; k < 5; k++) { const t = k / 5, t2 = t * t, t3 = t2 * t; P.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t * .8 + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 * .8 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3 * .8 + (t2 * 3 - t3 * 2) * .4 * (c[j] - b[j])))); } }
  SD = new Float32Array(SG * SG); const st = SIZE / (SG - 1), n = P.length; for (let j = 0; j < SG; j++) for (let i = 0; i < SG; i++) { const x = i * st - HALF, z = j * st - HALF; let d = 1e12, ins = false; for (let k = 0, q = n - 1; k < n; q = k++) { const ax = P[q][0], az = P[q][1], bx = P[k][0], bz = P[k][1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-9), 0, 1), u = x - ax - ex * t, v = z - az - ez * t, e = u * u + v * v; if (e < d) d = e; if ((az > z) !== (bz > z) && x < ex * (z - az) / ez + ax) ins = !ins; } SD[j * SG + i] = Math.sqrt(d) * (ins ? -1 : 1); } }
// расстояние до берега: плюс на суше, минус на воде
export function shore(x, z) { shoreGrid(); const u = clamp((x + HALF) / SIZE * (SG - 1), 0, SG - 1.001), v = clamp((z + HALF) / SIZE * (SG - 1), 0, SG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * SG + i; return (SD[k] * (1 - a) + SD[k + 1] * a) * (1 - b) + (SD[k + SG] * (1 - a) + SD[k + SG + 1] * a) * b; }
export const arhWet = (x, z) => shore(x, z) < 6;
export const leftBank = z => z > 325;
const beachK = (x, z) => smooth(-520, -556, x) * smooth(-275, -195, z) * smooth(124, 66, z);
// город: 1 внутри застройки
export const arhTown = (x, z) => leftBank(z) ? 0 : z < -560 + (x + 350) * -.17 ? smooth(420, 360, x) : smooth(600, 540, x - z * .1) * smooth(6, 14, shore(x, z)) * (1 - smooth(300, 390, x) * smooth(-290, -340, z)) * (1 - beachK(x, z));
// улицы между домами: сетка под углом к северу; у знаменитых зданий прерывается
export const GA = .16, GR = [128, 108, 2, 60], gridAB = (x, z) => [x * Math.cos(GA) - z * Math.sin(GA), x * Math.sin(GA) + z * Math.cos(GA)], gridXZ = (a, b) => [a * Math.cos(GA) + b * Math.sin(GA), -a * Math.sin(GA) + b * Math.cos(GA)];
const KO = [[-270, 136, 34], [-528, -260, 23], [-502, -341, 38], [-345, -95, 40], [400, 18, 18], [260, -330, 18]];
export function arhStreet(x, z) { if (leftBank(z) || shore(x, z) < 24 || Math.abs(x - 73) < 17 && z > -225) return 99; for (const k of KO) if (Math.hypot(x - k[0], z - k[1]) < k[2]) return 99; const [a, b] = gridAB(x, z), m = (v, p, o) => { const e = ((v - o) % p + p) % p; return Math.min(e, p - e); }; return arhTown(x, z) < .5 ? 99 : Math.min(a < 330 ? m(a, GR[0], GR[2]) : 99, m(b, GR[1], GR[3])); }
// вторая дорога от развилки: просёлок к переезду, закрыт барьером
const BRN = [[16, 531], [30, 580], [24, 640], [2, 700], [-26, 757]];
export function arhBranch(x, z) { let m = 1e9; for (let i = 0; i < BRN.length - 1; i++) { const [ax, az] = BRN[i], ex = BRN[i + 1][0] - ax, ez = BRN[i + 1][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1); m = Math.min(m, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return m; }
// поля: колосья в прямоугольниках, дальше луг
export const FIELDS = [[-560, 545, -110, 690, .0], [-330, 770, 20, 880, 1.0], [-850, 420, -640, 860, .0], [360, 500, 820, 860, .0]];
export const hay = (x, z) => FIELDS.some(f => x > f[0] && x < f[2] && z > f[1] && z < f[3] && !(f[4] && z < 772));
export const arhWheat = (x, z) => FIELDS.slice(0, 3).some(f => x > f[0] && x < f[2] && z > f[1] && z < f[3]);
let ZM = null; const ZG = 257;
export function arhZone(x, z) { if (!ZM) return 1; const u = clamp((x + HALF) / SIZE * (ZG - 1), 0, ZG - 1.001), v = clamp((z + HALF) / SIZE * (ZG - 1), 0, ZG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * ZG + i; return clamp((ZM[k] * (1 - a) + ZM[k + 1] * a) * (1 - b) + (ZM[k + ZG] * (1 - a) + ZM[k + ZG + 1] * a) * b + (noise(x * .06, z * .06) - .5) * .3 * smooth(.3, .9, ZM[k]), 0, 2.4); }
const WX = [ // номер точки, дымка, цвет дымки, верх и низ неба, солнце, рассеянный свет, дождь, снег
  [0, .0005, '#a4c8e6', '#1d5cb4', '#80b6e6', 1.06, 1, 0, 0], [14, .0004, '#a8cbe6', '#1a56ae', '#7cb4e8', 1.12, 1, 0, 0], [26, .0005, '#a6c6e0', '#2160b0', '#86b6e0', 1.04, 1, 0, 0], [36, .0007, '#b4c6d4', '#4a7cb4', '#9dbcd6', .92, 1.04, 0, 0],
  [47, .001, '#b4c2cc', '#6088ae', '#a6bacb', .76, 1.08, 0, 0], [57, .0013, '#a6b2bb', '#6c8296', '#9fb0bc', .55, 1.12, .15, 0], [65, .0024, '#97a4ab', '#6a7b87', '#96a5ad', .36, 1.14, .75, 0], [71, .002, '#9daab1', '#74868f', '#9caab2', .42, 1.12, .55, 0], [76, .0011, '#b0c0cc', '#5f88b0', '#a4bacb', .78, 1.06, 0, 0], [80, .0006, '#a6c6e2', '#2c66b4', '#88b8e4', 1, 1, 0, 0]];
const MARKS = [[.5, 'Старт'], [4.6, 'Соломбальский мост'], [11.5, 'Набережная'], [15.4, 'Городской пляж'], [20.4, 'Речной вокзал'], [27.2, 'Железнодорожный мост'], [32.5, 'Развилка'], [39, 'Заливные луга'], [46.8, 'Железнодорожный переезд'], [54, 'Обратно через Двину'], [60.6, 'Ремонт дороги'], [66.6, 'Мхи'], [70.4, 'Песчаный карьер'], [76, 'Мост через Кузнечиху']];
export const DROP = 71.5; // уступ в карьере
export function buildArhLand() {
  ZM = null; SD = null; shoreGrid(); const NN = N * N, H = new Float32Array(NN), HV = new Float32Array(NN), W = new Uint8Array(NN * 4), M = new Uint8Array(NN * 4), RD = new Float32Array(NN).fill(99), RI = new Int32Array(NN).fill(-1), L = spline(MAP.loop, true); if (Math.hypot(L[0][0] - L.at(-1)[0], L[0][1] - L.at(-1)[1]) < .3) L.pop();
  // мосты прямые
  for (const s of SPANS) for (const p of L) if (Math.abs(p[0] - s.x) < 9 && p[1] > s.z0 - 40 && p[1] < s.z1 + 40) p[0] = lerp(p[0], s.x, smooth(s.z0 - 40, s.z0 - 8, p[1]) * smooth(s.z1 + 40, s.z1 + 8, p[1]));
  const n = L.length, m = ROUTE.length, at = []; { let i0 = 0; for (let q = 0; q < m; q++) { let b = 1e9, bi = 0; for (let i = i0; i < Math.min(n, i0 + 900); i++) { const d = (L[i][0] - ROUTE[q][0]) ** 2 + (L[i][1] - ROUTE[q][1]) ** 2; if (d < b) { b = d; bi = i; } } at.push(bi); i0 = bi; } at.push(n); }
  const pos = q => { const a = Math.floor(q); return Math.round(lerp(at[a], at[a + 1], q - a)) % n; }, stp = Math.hypot(L[9][0] - L[8][0], L[9][1] - L[8][1]);
  let y = new Array(n), zr = new Array(n); const k = new Array(n), sp = new Int8Array(n).fill(-1);
  for (let q = 0; q < m; q++) for (let i = at[q]; i < at[q + 1]; i++) { const t = (i - at[q]) / (at[q + 1] - at[q]), b = ROUTE[(q + 1) % m], a = ROUTE[q]; y[i] = lerp(a[2], b[2], t); zr[i] = lerp(a[4], b[4], t); k[i] = a[3]; }
  L.forEach((p, i) => SPANS.forEach((s, q) => { if (Math.abs(p[0] - s.x) < 1 && p[1] > s.z0 && p[1] < s.z1) sp[i] = q; }));
  y = y.map((v, i) => v + (k[i] === 9 ? 0 : k[i] === 7 ? (noise(i * .05, 3) - .5) * .3 : ((noise(i * .014 + 7, 1) - .5) * 1.1 + (noise(i * .045, 5) - .5) * .5) * (zr[i] < .5 ? .3 : 1)));
  const blur = (a, w) => { const o = new Array(n); let s = 0; for (let i = -w; i <= w; i++) s += a[(i + n) % n]; for (let i = 0; i < n; i++) { o[i] = s / (2 * w + 1); s += a[(i + w + 1) % n] - a[(i - w + n) % n]; } return o; }; for (let q = 0; q < 3; q++) y = blur(y, 24);
  FORD.x = FORD.z = -9000; BRIDGE.x0 = BRIDGE.x1 = -9999; BRIDGE.z = 9999;
  const jumps = [pos(41.5)], hop = s => s < -11 || s > 3 ? 0 : s < 0 ? .72 * ((s + 11) / 11) ** 1.6 : .72 * smooth(3, 0, s), dropI = pos(DROP);
  for (let i = -90; i < 110; i++) y[(dropI + i + n) % n] += i < 0 ? 1.05 * smooth(-90, -6, i) : -1.05 * smooth(110, 24, i); // уступ: два метра вниз
  // ---- дорога на мелкой сетке
  const q0 = Math.ceil(14.4 / CELL); L.forEach(([x, z], i) => { const cx = Math.round((x + HALF) / CELL), cz = Math.round((z + HALF) / CELL); for (let b = -q0; b <= q0; b++) for (let a = -q0; a <= q0; a++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const c = Z * N + X, dx = X * CELL - HALF - x, dz = Z * CELL - HALF - z, d = dx * dx + dz * dz; if (d < 207 && d < RD[c] * RD[c]) { RD[c] = Math.sqrt(d); RI[c] = i; } } });
  // ---- тротуары (SG) и набережная (EMB): под плиткой твёрдая полка на её высоте
  const sEnd = q => [sp.indexOf(q), sp.lastIndexOf(q)], [so, rw, re, kz] = [0, 1, 2, 3].map(sEnd), SG = [[kz[1] + 2, so[0] - 2 + n], [so[1] + 2, pos(13.05)], [pos(18.75), rw[0] - 2], [re[1] + 2, pos(60.85)]], EMB = [[so[1] + 40, pos(13.05)], [pos(18.95), pos(23.9)]], shelf = new Uint8Array(n); for (const [a, e] of SG) for (let i = a; i <= e; i++) shelf[i % n] = 1; for (const [a, e] of [SG[0], [SG[0][1], SG[0][1]], SG[1], [SG[2][1], SG[2][1]], SG[3]]) for (let i = -6; i < 7; i++) shelf[(a + i + n) % n] = 1; for (const [a, e] of EMB) for (let i = a - 4; i <= e; i++) shelf[i % n] = 2;
  // ---- пояса и дальность до дороги на грубой сетке
  const zst = SIZE / (ZG - 1), far = new Float32Array(ZG * ZG), Z0 = new Float32Array(ZG * ZG);
  for (let j = 0; j < ZG; j++) for (let i = 0; i < ZG; i++) { const x = i * zst - HALF, z = j * zst - HALF; let d = 1e9; for (let q = 0; q < n; q += 24) { const e = (L[q][0] - x) ** 2 + (L[q][1] - z) ** 2; if (e < d) d = e; } far[j * ZG + i] = Math.sqrt(d);
    const u = shore(x, z), e = HALF - Math.max(Math.abs(x), Math.abs(z)); let zn = leftBank(z) ? 1 + .9 * smooth(.585, .67, fbm(x * .006 + 3, z * .006 + 8, 2)) * (arhWheat(x, z) ? 0 : 1) : 1; if (x > 560 && z < 230 && z > -700) zn = lerp(zn, 1.7, smooth(560, 660, x)); zn = lerp(zn, 2.1, smooth(74, 50, e));
    const s = smooth(150, 105, Math.hypot(x - PIT[0], (z - PIT[1] + 40) * 1.05)); zn = lerp(zn, .12, s); zn = lerp(zn, 0, Math.max(beachK(x, z), smooth(9, 3, u))); Z0[j * ZG + i] = zn; } ZM = Z0;
  const farAt = (x, z) => { const u = clamp((x + HALF) / zst, 0, ZG - 1.001), v = clamp((z + HALF) / zst, 0, ZG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, c = j * ZG + i; return lerp(lerp(far[c], far[c + 1], a), lerp(far[c + ZG], far[c + ZG + 1], a), b); };
  const base = (x, z, dF) => { const u = shore(x, z), lb = leftBank(z), bk = beachK(x, z), big = fbm(x * .0105 + 5, z * .0105 + 3, 3) - .5; if (u < 0) return Math.max(-7, u * lerp(.2, .07, bk) - .12) + (noise(x * .07, z * .07) - .5) * .5 * smooth(0, -9, u);
    const bog = smooth(560, 680, x) * (lb ? 0 : 1), top = lb ? 3.1 : z < -560 + (x + 350) * -.17 ? 4.5 : lerp(5.1, 3.4, bog); let h = lb ? top * smooth(0, 26, u) : top * smooth(0, 9.5, u); // городской берег: крутой травяной откос
    h += big * (lb ? 2.6 : 1.4 + bog * 1.4) * smooth(20, 70, u) * smooth(6, 50, dF) + (noise(x * .11, z * .11) - .5) * .3 * smooth(8, 30, u);
    if (bk > 0) { const s = u < 34 ? u * .042 : 1.43 + (u - 34) * .012, w = smooth(-566, -559, x + 10 * smooth(-140, -230, z) + 34 * smooth(20, 100, z)); h = lerp(h, s + (noise(x * .09, z * .06) - .5) * .28 * smooth(2, 14, u), bk * (1 - w)); }
    // песчаные отвалы карьера и котлован
    const dp = Math.hypot(x - PIT[0], z - PIT[1]) + (noise(x * .05, z * .05) - .5) * 14; h += 9.5 * smooth(150, 92, Math.hypot(x - 612, z + 268) * (1 + .3 * (noise(x * .02, z * .02 + 4) - .5))) ; if (dp < PIT[2] + 12) h = lerp(h, 2.1 + (noise(x * .1, z * .1) - .5) * 1.1 - 4 * smooth(24, 8, Math.hypot(x - 634, z + 188)), smooth(PIT[2] + 7, PIT[2] - 5, dp));
    // насыпь железной дороги
    if (z > -190 && z < 203 || z > 450) { const r = Math.abs(x - RAILX), ry = railY(z) - .28; if (r < 24) h = Math.max(h, ry - Math.max(0, r - 3.4) * .62); if (r < 3.4) h = ry; }
    // край карты: лесной вал, дальше не проехать
    const e = HALF - Math.max(Math.abs(x), Math.abs(z)) + (fbm(x * .021 + 3, z * .021 + 9, 3) - .5) * 26; if (e < 60) h += smooth(8, 20, u) * smooth(12, 24, dF) * (.75 * smooth(50, 41, e) + .25 * smooth(41, 18, e)) * (13 + 6 * noise(x * .013 + 5, z * .013 + 2)); return h; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, rd = RD[c], dF = rd < 13 ? rd : farAt(x, z), zn = arhZone(x, z), tw = arhTown(x, z), u = shore(x, z); let h = base(x, z, dF);
    let dirt = 0, mud = 0, grav = 0, rock = 0, deck = 0, hd = 0; const n1 = fbm(x * .11 + 9, z * .11, 2), n2 = noise(x * .6, z * .6); const lb = leftBank(z);
    if (zn > .6) { dirt = tw * smooth(.52, .72, n1) * .5 + (1 - tw) * smooth(.68, .84, n1) * .45; if (!lb && x > 540) mud = smooth(560, 700, x + (n1 - .5) * 90) * smooth(.5, .62, fbm(x * .03 + 40, z * .03 + 7, 2)) * .8; if (arhWheat(x, z) && rd > 9.4) dirt = .8; } if (Math.abs(x - RAILX) < 3.6 && (z > -190 && z < 203 || z > 450)) { rock = .75; dirt = .25; mud = grav = 0; }
    if (rd < 14.4) { const ix = RI[c], kd = k[ix], as = kd === 9, s = sp[ix], sh = shelf[ix], sd = sh === 2 && (x - L[ix][0]) * (L[(ix + 4) % n][1] - L[(ix + n - 4) % n][1]) - (z - L[ix][1]) * (L[(ix + 4) % n][0] - L[(ix + n - 4) % n][0]) < 0, hw = sh ? 9.7 : as ? 4.9 : kd === 7 ? 5 : 4.1, t = sd ? 1 : smooth(sh ? 13 : 12.5, hw, rd); let ry = y[ix];
      if (kd === 3) ry += (noise(x * .75, z * .75) - .4) * .3 * smooth(5, 1.5, rd) + (noise(x * .33 + 7, z * .33) - .5) * .3; else if (kd === 1) ry += (noise(x * .28, z * .28) - .6) * .3; else if (kd === 10) ry += (noise(x * .13, z * .1) - .5) * .3 + (noise(x * .5, z * .5) - .5) * .1; else if (kd === 0) ry += (noise(x * .5, z * .5) - .5) * .11 + (noise(x * .16, z * .16) - .5) * .16;
      const brk = kd === 7 ? smooth(.44, .5, noise(ix * .034 + 2, Math.floor(rd / 9) + ((L[(ix + 4) % n][0] - L[ix][0]) * (z - L[ix][1]) - (L[(ix + 4) % n][1] - L[ix][1]) * (x - L[ix][0]) > 0 ? 7 : 3)) * .62 + noise(x * .4, z * .4) * .38) : 0; if (kd === 7) ry -= brk * (.16 + .12 * noise(x * .7, z * .7));
      for (const q of jumps) if (Math.abs(ix - q) < 60) ry += hop((ix - q) * stp) * smooth(6, 4, rd); if (sh) ry += .13 * smooth(5.1, 5.8, rd); else if (tw > .5 && as && s < 0) ry += .13 * smooth(5.1, 5.9, rd);
      if (s >= 0) { if (rd < 6.3) { deck = 1; hd = y[ix] + .16 * smooth(4.95, 5.05, rd); } else if (sh) h = lerp(h, ry, t); } else { const ks = Math.abs(ix - dropI) < 60 ? smooth(12.5, 9, rd) : t; h = lerp(h, ry, ks); }
      const mm = s >= 0 && !sh ? 0 : as && sh ? smooth(5.9, 5.3, rd) : as || kd === 7 ? smooth(5.35, 4.75, rd) : smooth(4.5 + n1 * 1.4, 2.8 + n1 * .6, rd), o = 1 - mm; dirt *= o; mud *= o; rock *= o;
      if (as) { grav = mm; dirt = Math.max(dirt, smooth(6.6, 5.4, rd) * (1 - tw) * o * .8); } else if (kd === 7) { grav = mm * (1 - brk); dirt = Math.max(dirt, mm * brk * .62); rock = mm * brk * .38; } else if (kd === 0) dirt = Math.max(dirt, mm); else if (kd === 1) { mud = Math.max(mud, mm * .85); dirt = Math.max(dirt, smooth(6, 3, rd) * .6 * o + mm * .15); } else if (kd === 3) { rock = Math.max(rock, mm * (.4 + .4 * n2)); dirt = Math.max(dirt, mm * .5); } }
    if (tw > .5 && rd > 5.2) { const st = smooth(3.7, 3.2, arhStreet(x, z) + (n1 - .5) * .3) * smooth(9, 13, u + (n1 - .5) * 4) * (rd < 14.4 && sp[RI[c]] >= 0 ? 0 : 1); if (st > 0) { grav = Math.max(grav, st); dirt *= 1 - st; } }
    if (lb && rd > 4.6 && x > -40 && x < 50) { const st = smooth(3.4, 2.2, arhBranch(x, z) + (n1 - .5) * 1.6); dirt = Math.max(dirt, st * .95 * (1 - grav)); }
    if (zn < .5 && rd > 5) { dirt = mud = 0; rock *= .2; }
    HV[c] = h; H[c] = deck ? hd : h; const s = Math.max(1, dirt + mud + grav + rock); W[c * 4] = dirt / s * 255; W[c * 4 + 1] = mud / s * 255; W[c * 4 + 2] = grav / s * 255; W[c * 4 + 3] = rock / s * 255; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, a = HV[j * N + Math.min(N - 1, i + 1)] - HV[j * N + Math.max(0, i - 1)], b = HV[Math.min(N - 1, j + 1) * N + i] - HV[Math.max(0, j - 1) * N + i], l = 1 / Math.hypot(a, b, 2 * CELL); M[c * 4] = -a * l * 127 + 128; M[c * 4 + 1] = -b * l * 127 + 128; M[c * 4 + 3] = clamp(RD[c] / 13, 0, 1) * 255; }
  const z0 = Math.round(DZERO / DMAX * 255), D = new Uint8Array(DN * DN * 2); for (let i = 0; i < DN * DN; i++) D[i * 2] = z0;
  const zt = new Uint8Array(1024 * 1024); for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) zt[j * 1024 + i] = arhZone((i + .5) / 1024 * SIZE - HALF, (j + .5) / 1024 * SIZE - HALF) / 4 * 255;
  const T = { H, HV, W, M, RD, RI, D, roads: [{ p: L, y, k, closed: true }], bridgeIdx: 0, fordIdx: 0, z0, zt, zs: 1024, jumps, keep: [...jumps, dropI], at, pos, zr, sp, dropI };
  T.marks = MARKS.map(([q, name]) => ({ i: pos(q), name })); T.wx = WX.map(w => [pos(w[0]), ...w.slice(1)]); T.SG = SG; T.EMB = EMB; T.snow = [1e9, -1e9]; T.len = n * stp; T.spans = SPANS.map((s, q) => ({ ...s, i0: sp.indexOf(q), i1: sp.lastIndexOf(q) }));
  // ---- колея следует за машиной плитками
  const TS = 64, tn = DN / TS, own = new Int32Array(tn * tn).fill(-1), byTile = new Map(), dep = [.045, .17, 0, .03, 0, 0, 0, .02, 0, 0, .07], ts = TS * DC; for (const off of [-.82, .82]) for (let i = 0; i < n; i++) { if (!dep[k[i]]) continue; const a = L[(i + n - 2) % n], b = L[(i + 2) % n], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, w = off + (noise(i * .03, off) - .5) * .7, x = L[i][0] - tz / l * w, z = L[i][1] + tx / l * w, s = [x, z, dep[k[i]] * (.55 + .9 * noise(i * .05, off * 9))], ix = Math.floor((x + HALF) / ts), iz = Math.floor((z + HALF) / ts);
    for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const X = (ix + a2) * ts - HALF, Z = (iz + b2) * ts - HALF; if (x < X - .5 || x > X + ts + .5 || z < Z - .5 || z > Z + ts + .5) continue; const key = (iz + b2) * 4096 + ix + a2; if (!byTile.has(key)) byTile.set(key, []); byTile.get(key).push(s); } }
  let lx = 1e9, lz = 1e9; T.slide = (x, z, out) => { const ci = Math.round((x + HALF) / ts), cj = Math.round((z + HALF) / ts); if (ci === lx && cj === lz) return; lx = ci; lz = cj; const h2 = tn / 2, mx = Math.ceil(SIZE / ts);
    for (let j = cj - h2; j < cj + h2; j++) for (let i = ci - h2; i < ci + h2; i++) { if (i < 0 || j < 0 || i >= mx || j >= mx) continue; const o = (j & (tn - 1)) * tn + (i & (tn - 1)), key = j * 4096 + i; if (own[o] === key) continue; own[o] = key; const a = i * TS, b = j * TS, A0 = a & (DN - 1), B0 = b & (DN - 1); for (let v = 0; v < TS; v++) for (let u = 0, c = ((B0 + v) * DN + A0) * 2; u < TS; u++) { D[c++] = z0; D[c++] = 0; } const R0 = [a, b, a + TS - 1, b + TS - 1]; for (const s of byTile.get(key) || []) stamp(T, s[0], s[1], s[2], .19, .9, .5, R0); out.push(R0); } };
  T.slide(L[MAP.start][0], L[MAP.start][1], []); return T;
}
