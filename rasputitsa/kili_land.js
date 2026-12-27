// Рельеф «Килиманджаро»: длинный подъём по серпантину. Сначала считается профиль дороги, потом склон натягивается на неё.
import { N, CELL, HALF, SIZE, DN, DC, DW, DMAX, DZERO, FORD, BRIDGE, MAP, noise, fbm, smooth, stamp, spline } from './terrain.js?v=10';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const CLOUD = 176;                                   // высота моря облаков
// границы поясов по высоте: саванна | дождевой лес | вереск | каменная пустыня | снег
export const ZH = [26, 104, 190, 346], ZW = [7, 9, 12, 12];
export function zoneAt(x, z, h) { const q = (fbm(x * .018 + 11, z * .018 + 5, 2) - .5) * 22; let s = 0; for (let i = 0; i < 4; i++) s += smooth(ZH[i] - ZW[i], ZH[i] + ZW[i], h + q * (i ? 1 : .35)); return s; }
// уклон дороги по доле пути
const GR = [[0, .004], [.2, .006], [.27, .02], [.3, .068], [.43, .07], [.45, .078], [.58, .076], [.6, .07], [.78, .072], [.8, .082], [.94, .08], [.975, .05], [1, 0]];
const kindOf = t => t < .035 ? 0 : t < .06 ? 2 : t < .128 ? 0 : t < .146 ? 1 : t < .2 ? 0 : t < .225 ? 3 : t < .285 ? 0 : t < .3 ? 2 : t < .345 ? 0 : t < .36 ? 1 : t < .4 ? 0 : t < .418 ? 1 : t < .47 ? 0 : t < .5 ? 3 : t < .545 ? 0 : t < .557 ? 1 : t < .6 ? 2 : t < .645 ? 3 : t < .69 ? 2 : t < .73 ? 3 : t < .76 ? 2 : t < .795 ? 3 : 6;
export function buildKili() {
  const NN = N * N, H = new Float32Array(NN), W = new Uint8Array(NN * 4), M = new Uint8Array(NN * 4), RD = new Float32Array(NN).fill(99), RI = new Int32Array(NN).fill(-1);
  const L = spline(MAP.loop, false), n = L.length, k = L.map((_, i) => kindOf(i / n));
  // --- профиль дороги
  let y = new Array(n), h = 3.4, gi = 0; for (let i = 0; i < n; i++) { const t = i / n; while (GR[gi + 1][0] < t) gi++; const a = GR[gi], b = GR[gi + 1], g = lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); y[i] = h; h += g * .5 * (.55 + .9 * noise(i * .006, 3)); }
  const top = y[n - 1], und = i => (noise(i * .011 + 7, 1) - .5) * 1.5 + (noise(i * .035, 5) - .5) * .5; for (let i = 0; i < n; i++) y[i] += und(i) * smooth(0, 80, i) * smooth(n - 1, n - 90, i);
  const fi = Math.round(n * .137); FORD.x = L[fi][0]; FORD.z = L[fi][1]; BRIDGE.x0 = BRIDGE.x1 = -9999; BRIDGE.z = 9999;
  for (let i = 0; i < n; i++) y[i] = lerp(y[i], -.5, smooth(270, 26, Math.abs(i - fi)));
  for (let q = 0; q < 2; q++) { const o = y.slice(); for (let i = 0; i < n; i++) { let s = 0; for (let a = -8; a <= 8; a++) s += y[clamp(i + a, 0, n - 1)]; o[i] = s / 17; } y = o; }
  // --- склон: решаем задачу о натянутой плёнке, дорога и края закреплены
  let A = null, g0 = 0; const edge = (x, z) => { const low = z < -430 ? 5 + 10 * smooth(-700, -430, z) : lerp(15, 112, smooth(-430, 60, z)); return z > 900 ? 100 : low; };
  for (let G = 17; G <= 257; G = G * 2 - 1) { const st = SIZE / (G - 1), B = new Float32Array(G * G), F = new Uint8Array(G * G), S = new Float32Array(G * G), C = new Uint16Array(G * G);
    for (let i = 0; i < n; i += 4) { const c = Math.round((L[i][1] + HALF) / st) * G + Math.round((L[i][0] + HALF) / st); S[c] += y[i]; C[c]++; }
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const c = j * G + i, x = i * st - HALF, z = j * st - HALF; let v = A ? (A[(j >> 1) * g0 + (i >> 1)] + A[Math.min(g0 - 1, (j + 1) >> 1) * g0 + Math.min(g0 - 1, (i + 1) >> 1)]) / 2 : 100;
      if (C[c]) { v = S[c] / C[c]; F[c] = 1; } else if (!i || !j || i === G - 1 || j === G - 1) { v = edge(x, z); F[c] = 1; } else if (Math.hypot(x - 20, (z - 782) * 1.5) < 62) { v = top - 34; F[c] = 1; } B[c] = v; }
    for (let q = 0; q < (G < 100 ? 160 : 110); q++) for (let p = 0; p < 2; p++) for (let j = 1; j < G - 1; j++) for (let i = 1 + (j + p) % 2; i < G - 1; i += 2) { const c = j * G + i; if (!F[c]) B[c] += ((B[c - 1] + B[c + 1] + B[c - G] + B[c + G]) / 4 - B[c]) * 1.6; }
    A = B; g0 = G; }
  const G = g0, st = SIZE / (G - 1), far = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = i * st - HALF, z = j * st - HALF; let d = 1e9; for (let q = 0; q < n; q += 16) { const e = (L[q][0] - x) ** 2 + (L[q][1] - z) ** 2; if (e < d) d = e; } far[j * G + i] = Math.sqrt(d); }
  // --- дорога на мелкой сетке
  const q = Math.ceil(13 / CELL); L.forEach(([x, z], i) => { const cx = Math.round((x + HALF) / CELL), cz = Math.round((z + HALF) / CELL); for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const c = Z * N + X, dx = X * CELL - HALF - x, dz = Z * CELL - HALF - z, d = dx * dx + dz * dz; if (d < 169 && d < RD[c] * RD[c]) { RD[c] = Math.sqrt(d); RI[c] = i; } } });
  const wt = f => { const a = 1 - f; return [a * a * a / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, f * f * f / 6]; }, R = (N - 1) / (G - 1), WT = Array.from({ length: R }, (_, i) => wt(i / R));
  const row = new Float32Array(G), rf = new Float32Array(G); for (let j = 0; j < N; j++) {
    const J = Math.min(G - 2, j / R | 0), wj = J * R === j || j < N - 1 ? WT[j - J * R] : [0, 0, 1, 0], fj = (j - J * R) / R; for (let i = 0; i < G; i++) { let s = 0; for (let a = 0; a < 4; a++) s += A[clamp(J + a - 1, 0, G - 1) * G + i] * wj[a]; row[i] = s; rf[i] = lerp(far[J * G + i], far[(J + 1) * G + i], fj); }
    for (let i = 0; i < N; i++) { const c = j * N + i, I = Math.min(G - 2, i / R | 0), wi = i < N - 1 ? WT[i - I * R] : [0, 0, 1, 0], x = i * CELL - HALF, z = j * CELL - HALF; let h = row[Math.max(0, I - 1)] * wi[0] + row[I] * wi[1] + row[I + 1] * wi[2] + row[Math.min(G - 1, I + 2)] * wi[3]; const dF = lerp(rf[I], rf[I + 1], (i - I * R) / R), rd = RD[c];
      const up = smooth(24, 70, h), ds = smooth(150, 230, h), big = fbm(x * .0105 + 5, z * .0105 + 3, 4) - .5, rid = 1 - Math.abs(fbm(x * .017 + 31, z * .017 + 8, 3) - .5) * 4, m = smooth(9, 70, dF);
      h += (big * (3 + 24 * up) + (rid - .55) * (6 * up + 9 * ds)) * m;
      if (rd > 3) h += (fbm(x * .06, z * .06, 2) - .5) * (1 + 2.2 * up + 1.6 * ds) * smooth(4, 26, dF) + (noise(x * .23 + 50, z * .23) - .5) * (.25 + .3 * up) * smooth(3, 8, rd);
      // водопой
      const lx = x - FORD.x, lz = z - FORD.z, ld = Math.hypot(lx * .8 + lz * .25, lz) / 34 + (noise(x * .05, z * .05) - .5) * .5; if (ld < 1.7) h = Math.min(h, lerp(-1.5, h, smooth(.45, 1.55, ld))); if (h < 1 && ld > 1.4) h = 1;
      let dirt = 0, mud = 0, grav = 0, rock = 0; const n1 = fbm(x * .11 + 9, z * .11, 2), n2 = noise(x * .6, z * .6), zn = zoneAt(x, z, h), Zn = q => Math.max(0, 1 - Math.abs(zn - q));
      dirt = Zn(0) * smooth(.68, .84, n1) * .6 + Zn(1) * .25 * n1 + Zn(2) * smooth(.68, .85, n1) * .45; mud = Zn(1) * smooth(.62, .7, fbm(x * .03 + 40, z * .03 + 7, 2)) * .8; grav = Zn(3) * smooth(.55, .7, n1) * .4;
      if (ld < 1.25) { const u = smooth(1.25, .95, ld); mud = Math.max(mud, u * .75); dirt = Math.max(dirt, u * .25); }
      { const sx = x - L[n - 1][0] - (L[n - 1][0] - L[n - 9][0]) * 1.2, sz = z - L[n - 1][1] - (L[n - 1][1] - L[n - 9][1]) * 1.2, sd = Math.hypot(sx, sz); if (sd < 74) h = lerp(h, y[n - 1] + (noise(x * .2, z * .2) - .5) * .25 - .0006 * sd * sd, smooth(72, 24, sd + (noise(x * .06, z * .06) - .5) * 16)); }
      if (rd < 13) { const ix = RI[c], kd = k[ix], t = smooth(12.5, 3.2, rd); let ry = y[ix];
        if (kd === 3) ry += (noise(x * .75, z * .75) - .4) * .42 * smooth(4.5, 1.5, rd) + (noise(x * .33 + 7, z * .33) - .5) * .42; else if (kd === 1) ry += (noise(x * .28, z * .28) - .6) * .4; else if (kd === 6) ry += (noise(x * .3, z * .3) - .5) * .22; else ry += (noise(x * .5, z * .5) - .5) * .12;
        h = lerp(h, ry, t); const mm = smooth(3.7 + n1 * 1.4, 2.2 + n1 * .6, rd); dirt *= 1 - mm; mud *= 1 - mm; grav *= 1 - mm;
        if (kd === 0) dirt = Math.max(dirt, mm); else if (kd === 1) { mud = Math.max(mud, mm); dirt = Math.max(dirt, smooth(6, 3, rd) * .6 * (1 - mm)); } else if (kd === 2) { grav = Math.max(grav, mm * .85); dirt = Math.max(dirt, mm * .3); } else if (kd === 3) { rock = mm * (.5 + .45 * n2); dirt = Math.max(dirt, mm * .4); } else grav = mm * .3 * smooth(.45, .7, n2) * (1 - smooth(.8, .84, ix / n)); }
      H[c] = h; const s = Math.max(1, dirt + mud + grav + rock); W[c * 4] = dirt / s * 255; W[c * 4 + 1] = mud / s * 255; W[c * 4 + 2] = grav / s * 255; W[c * 4 + 3] = rock / s * 255; } }
  // крутые места: голая скала
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, a = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], b = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i], l = 1 / Math.hypot(a, b, 2 * CELL), ny = 2 * CELL * l; M[c * 4] = -a * l * 127 + 128; M[c * 4 + 1] = -b * l * 127 + 128; M[c * 4 + 3] = clamp(RD[c] / 13, 0, 1) * 255; const r = smooth(.84, .7, ny) * smooth(3, 6, RD[c]) * smooth(60, 120, H[c]); if (r > 0) { const o = 1 - r; W[c * 4] *= o; W[c * 4 + 1] *= o; W[c * 4 + 2] *= o; W[c * 4 + 3] = Math.max(W[c * 4 + 3], r * 255); } }
  const z0 = Math.round(DZERO / DMAX * 255), D = new Uint8Array(DN * DN * 2); for (let i = 0; i < DN * DN; i++) D[i * 2] = z0;
  const T = { H, W, M, RD, RI, D, roads: [{ p: L, y, k, closed: false }], bridgeIdx: 0, fordIdx: fi, z0 };
  // --- карта колеи движется вместе с машиной плитками по 64 ячейки; старые следы ложатся при появлении плитки
  const TS = 64, tn = DN / TS, own = new Int32Array(tn * tn).fill(-1), byTile = new Map(), dep = [.05, .2, .03, 0, .1, 0, .1], ts = TS * DC; for (const off of [-.82, .82]) for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 2)], b = L[Math.min(n - 1, i + 2)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, w = off + (noise(i * .03, off) - .5) * .7, x = L[i][0] - tz / l * w, z = L[i][1] + tx / l * w, s = [x, z, dep[k[i]] * (.55 + .9 * noise(i * .05, off * 9))], ix = Math.floor((x + HALF) / ts), iz = Math.floor((z + HALF) / ts);
    for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const X = (ix + a2) * ts - HALF, Z = (iz + b2) * ts - HALF; if (x < X - .5 || x > X + ts + .5 || z < Z - .5 || z > Z + ts + .5) continue; const key = (iz + b2) * 4096 + ix + a2; if (!byTile.has(key)) byTile.set(key, []); byTile.get(key).push(s); } }
  let lx = 1e9, lz = 1e9; T.slide = (x, z, out) => { const ci = Math.round((x + HALF) / ts), cj = Math.round((z + HALF) / ts); if (ci === lx && cj === lz) return; lx = ci; lz = cj; const h2 = tn / 2, mx = Math.ceil(SIZE / ts);
    for (let j = cj - h2; j < cj + h2; j++) for (let i = ci - h2; i < ci + h2; i++) { if (i < 0 || j < 0 || i >= mx || j >= mx) continue; const o = (j & (tn - 1)) * tn + (i & (tn - 1)), key = j * 4096 + i; if (own[o] === key) continue; own[o] = key; const a = i * TS, b = j * TS, A0 = a & (DN - 1), B0 = b & (DN - 1); for (let v = 0; v < TS; v++) for (let u = 0, c = ((B0 + v) * DN + A0) * 2; u < TS; u++) { D[c++] = z0; D[c++] = 0; } const R0 = [a, b, a + TS - 1, b + TS - 1]; for (const s of byTile.get(key) || []) stamp(T, s[0], s[1], s[2], .19, .9, .5, R0); out.push(R0); } };
  T.slide(L[MAP.start][0], L[MAP.start][1], []);
  // высота над уровнем моря по отметкам
  const P = MAP.pts.filter(p => p[2]).map(p => [y[Math.min(n - 1, Math.round((p[1] === 'ford' ? .137 : p[1]) * n))], p[2]]); T.alt = v => { let i = 0; while (i < P.length - 2 && v > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]]; return Math.min(5895, b[1] + (a[1] - b[1]) * (b[0] - v) / (b[0] - a[0])); };
  return T;
}
