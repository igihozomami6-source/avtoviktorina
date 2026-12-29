// ЖК «Река» справа от Соломбальского моста: белые корпуса с тёмными вставками у окон, тёмный первый этаж, стопки остеклённых лоджий, коричневые полосы у лестниц, детский сад во дворе, ночью световые контуры. По фото человека.
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/addons/utils/BufferGeometryUtils.js';
const M4 = THREE.Matrix4, PI = Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), tr = (x, y, z, ry = 0) => new M4().makeRotationY(ry).setPosition(x, y, z);
// корпуса: центр, длина, глубина, этажи, поворот; лицо (+z) к дороге; led: световые контуры
export const REKA = [
  { x: -319.5, z: -677, w: 46, d: 14.4, fl: 8, yaw: -PI / 2, led: 1 }, { x: -301, z: -727, w: 46, d: 14.4, fl: 8, yaw: -PI / 2 - .2, led: 1 },
  { x: -273, z: -665, w: 27, d: 14.4, fl: 9, yaw: 0, s: -1 }, { x: -220, z: -666, w: 27, d: 14.4, fl: 9, yaw: 0 }, { x: -268, z: -751, w: 24, d: 14.4, fl: 9, yaw: PI }, { x: -207, z: -707, w: 46, d: 14.4, fl: 8, yaw: -PI / 2 }];
export const REKA_SAD = { x: -272, z: -706 };
export const REKA_RES = [...REKA.flatMap(h => [-.36, 0, .36].map(k => [h.x + h.w * k * Math.cos(h.yaw), h.z - h.w * k * Math.sin(h.yaw), 13])), [REKA_SAD.x, REKA_SAD.z, 20]];
// фасадные плиты: картинка 4.8 на 4.8 метра
const panels = () => { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const v = 238 + rnd() * 10 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 128, j * 64, 128, 64); } g.fillStyle = '#c3c6c8'; for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 2, S); for (let j = 0; j < 8; j++) g.fillRect(0, j * 64, S, 2); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export function reka(T, X, b, addS, mats, G, lit, tick) {
  const { kit, B, hit } = b, WH = '#f1f1ef', DG = '#4b4c50', AC = '#54555a', BR = '#8f6440', DK = '#26292c', FR = '#33373a'; let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, F3 = 3, Y0 = 3.5, C = new THREE.Color();
  const pm = new THREE.MeshStandardMaterial({ map: panels(), vertexColors: true, roughness: .62 }), gm = new THREE.MeshStandardMaterial({ color: '#66747d', roughness: .1, metalness: .5 }), wm = gm.clone(), lm = new THREE.MeshStandardMaterial({ color: '#cfd4d8', roughness: .4, emissive: '#f4f8ff', emissiveIntensity: 0 }); wm.emissive = new THREE.Color('#ffc27a'); wm.emissiveIntensity = 0; tick.push(() => { const v = clamp((.8 - lit()) / .6, 0, 1); wm.emissiveIntensity = v * .75; lm.emissiveIntensity = v * 2.4; });
  const wp = (h, u, v) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw); return [h.x + u * c + v * s, h.z - u * s + v * c]; };
  for (const h of REKA) {
    let y = 99; for (const u of [-h.w / 2, 0, h.w / 2]) for (const v of [-h.d / 2, h.d / 2]) y = Math.min(y, G(...wp(h, u, v)));
    const K = () => kit(h.x, y, h.z, h.yaw), k = K(), dk = K(), gl = K(), gw = K(), ld = K(), W0 = tr(h.x, y, h.z, h.yaw), pn = [], HH = Y0 + (h.fl - 1) * F3 + .9;
    // F: грань, x вправо, y вверх, z наружу
    const face = (F, w, dark) => {
      const put = (q, g, c, x, yy, z) => q.add(g.applyMatrix4(tr(x, yy, z)).applyMatrix4(F), c), gls = (x, yy, W, H, z, p = .3) => put(rnd() < p ? gw : gl, new THREE.PlaneGeometry(W, H), '#ffffff', x, yy, z);
      const pan = (a, c, y0, y1, col, z = 0) => { const g = new THREE.PlaneGeometry(c - a, y1 - y0).toNonIndexed(), q = g.attributes.position, u = g.attributes.uv, cc = new Float32Array(q.count * 3); C.set(col); for (let i = 0; i < q.count; i++) { const X1 = q.getX(i) + (a + c) / 2, Y1 = q.getY(i) + (y0 + y1) / 2; u.setXY(i, X1 / 4.8, Y1 / 4.8); cc.set([C.r, C.g, C.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); pn.push(g.applyMatrix4(tr((a + c) / 2, (y0 + y1) / 2, z)).applyMatrix4(F).applyMatrix4(W0)); };
      pan(-w / 2, w / 2, -.8, Y0 - .1, DG); pan(-w / 2, w / 2, Y0 - .1, HH, dark ? '#6b6c70' : WH);
      const yf = f => f ? Y0 + (f - 1) * F3 : .3;
      // окно с тёмной вставкой: этажи парами, верхнее сдвинуто вправо, нижнее влево
      const win = (x, m = 1) => { for (let f = 0; f < h.fl; f++) { const p = (f - 1) % 2, s = f ? (p ? .34 : -.34) * m : 0, u = x + s, b0 = yf(f) + .75; if (f && !dark) put(k, B(1.72, p ? 2.5 : 2.95, .08), AC, u + (p ? .1 : -.1) * m, b0 + (p ? .9 : 1.32), .03); gls(u, b0 + .82, 1.2, 1.64, .1); for (const e of [-.6, .6]) put(dk, B(.07, 1.7, .08), FR, u + e, b0 + .82, .1); for (const e of [0, 1.64]) put(dk, B(1.27, .07, .08), FR, u, b0 + e, .1); put(dk, B(.05, 1.6, .06), FR, u + .18 * m, b0 + .82, .1); put(k, B(1.3, .05, .16), '#d5d7d8', u, b0 - .06, .1); } };
      // лоджия: стеклянная стопка, тёмный низ, белый пояс между этажами
      const log = (x, W, col) => { for (let f = 0; f < h.fl; f++) { const b0 = yf(f) + .14; put(k, B(W, 2.5, .1), DK, x, b0 + 1.25, .03); put(k, B(W, .86, .1), col || '#3c4144', x, b0 + .45, .08); gls(x, b0 + 1.72, W - .1, 1.5, .1, .22); const n = Math.max(2, Math.round(W / .72)); for (let i = 0; i <= n; i++) put(dk, B(.06, 2.5, .08), FR, x - W / 2 + W * i / n, b0 + 1.25, .13); for (const e of [.02, .92, 2.48]) put(dk, B(W + .06, .07, .1), FR, x, b0 + e, .13); } };
      // лестница: узкое стекло на всю высоту и коричневая полоса рядом, внизу подъезд с козырьком
      const stair = (x, s = 1) => { const t = HH - .5; put(k, B(1.15, t - 2.9, .1), DK, x, (t + 2.9) / 2, .03); for (let f = 0; f < h.fl * 2 - 2; f++) { gls(x, 3.7 + f * F3 / 2, 1, 1.4, .1, .75); put(dk, B(1.15, .06, .08), FR, x, 2.96 + f * F3 / 2, .12); } for (const e of [-.57, 0, .57]) put(dk, B(.06, t - 2.9, .08), FR, x + e, (t + 2.9) / 2, .12); pan(x + s * 1.05 - .42, x + s * 1.05 + .42, .1, HH, BR, .06);
        put(k, B(2.9, .2, 1.7), '#3a3d40', x, 2.8, .85); gls(x, 1.5, 1.7, 2.3, .1, 1); for (const e of [-.85, 0, .85]) put(dk, B(.08, 2.4, .1), DK, x + e, 1.5, .12); put(k, B(2.9, .2, 1.8), '#a9a8a4', x, .1, .9); };
      // световой контур: ломаная из полос
      const led = pts => { for (let i = 1; i < pts.length; i++) { const [a, c] = [pts[i - 1], pts[i]], dx = Math.abs(a[0] - c[0]), dy = Math.abs(a[1] - c[1]); put(ld, B(dx + .16, dy + .16, .12), '#ffffff', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, .26); } };
      return { put, pan, win, log, stair, led, yf };
    };
    const a = h.w / 2, d = h.d / 2, n = Math.round(h.w / 23), S = h.w / n;
    for (const [F, back] of [[tr(0, 0, d), 0], [tr(0, 0, -d, PI), 1]]) { const f = face(F, h.w, back);
      for (let i = 0; i < n; i++) { const m = i % 2 ? -1 : 1, c = -a + S * (i + .5), U = u => c + m * (u - S / 2);
        if (!back) { f.log(U(1.75), 2.9); f.win(U(4.9), m); f.win(U(7.2), m); f.log(U(10), 2.9); f.win(U(12.8), m); f.stair(U(14.6), m); f.log(U(17.1), 1.5); f.win(U(19), m); f.win(U(21.3), m); }
        else { f.pan(...[U(6), U(11.9)].sort((p, q) => p - q), Y0 - .1, HH, BR, .02); f.win(U(1.5)); f.win(U(4)); f.log(U(7.5), 2.6, '#7b5534'); f.log(U(10.4), 2.6, '#7b5534'); f.win(U(13.2)); f.log(U(16), 2.9); f.win(U(19)); f.win(U(21.3)); }
        if (h.led && !back) { const L = (u, W, j0, j1) => [U(u) - W / 2 - .1, U(u) + W / 2 + .1, f.yf(j0) + .05, f.yf(j1) - .2]; { const [l, r, lo, hi] = L(1.75, 2.9, 5, 8); f.led([[l, hi], [r, hi], [r, lo], [l, lo]]); } { const [l, r, lo, hi] = L(10, 2.9, 3, 6); f.led(i % 2 ? [[r, hi], [r, lo], [l, lo]] : [[l, hi], [l, lo], [r, lo]]); } { const [l, , lo, hi] = L(17.1, 1.5, 1, 7); f.led([[l, hi], [l, lo]]); } } } }
    for (const [F, s] of [[tr(a, 0, 0, PI / 2), 1], [tr(-a, 0, 0, -PI / 2), -1]]) { const f = face(F, h.d); f.log(-s * 5.6, 2.9); f.win(-s * 1.9, s); f.win(s * 1.2, s); f.win(s * 4.6, s); if (h.led) { const x = -s * 5.6; f.led([[x - 1.55, f.yf(8) - .2], [x + 1.55, f.yf(8) - .2], [x + s * 1.55, f.yf(5) + .05], [x - s * 1.55, f.yf(5) + .05]].slice(s > 0 ? 0 : 1)); f.led([[s * 6.6, f.yf(7)], [s * 6.6, f.yf(2)]]); } }
    // крыша: серо-коричневая, парапет, надстройки лестниц, белые короба вентиляции
    k.add(B(h.w - .1, .3, h.d - .1), '#7d7570', 0, HH - .6, 0); for (const s of [-1, 1]) { k.add(B(h.w + .1, .9, .3), WH, 0, HH - .42, s * (d - .13)).add(B(.3, .9, h.d + .1), WH, s * (a - .13), HH - .42, 0).add(B(h.w + .24, .07, .42), DG, 0, HH + .05, s * (d - .13)).add(B(.42, .07, h.d + .24), DG, s * (a - .13), HH + .05, 0); }
    for (let i = 0; i < n; i++) { const c = -a + S * (i + .5), m = i % 2 ? -1 : 1; k.add(B(5.4, 2.6, 4.2), DG, c + m * 3, HH + .7, 1.6).add(B(5.7, .14, 4.5), '#8b8886', c + m * 3, HH + 2.05, 1.6); for (const [u, v] of [[-8, -2], [-4.6, 2], [-1.6, -3], [6.5, -2.4], [9, 2]]) k.add(B(1.3, 1.2, .9), '#e6e7e7', c + m * u, HH + .1, v).add(B(1.5, .1, 1.1), '#c6c9cb', c + m * u, HH + .74, v); }
    k.add(B(h.w + 2.2, .5, h.d + 2.2), '#a5a39d', 0, -.18, 0);
    // дорожка вдоль дома, по рельефу
    if (h.led) for (let u = -a - 1; u < a + 1; u += 1) for (const v of [d + 1.9, d + 2.9]) k.add(B(.97, .3, .97), (u + v * 2 | 0) % 3 ? '#a9a8a4' : '#a09f9b', u + .5, G(...wp(h, u + .5, v)) - y - .08, v);
    addS(new THREE.Mesh(mergeGeometries(pn), pm), 1600); k.end(1600, mats.trim); dk.end(420, mats.trim); gl.end(1600, gm); gw.end(1600, wm); if (h.led) ld.end(1600, lm).castShadow = false;
    for (let u = -a + 1.8; u <= a - 1.7; u += 2.9) for (const v of [-d + 1.9, d - 1.9]) hit(...wp(h, u, v), 1.95, y, 20);
  }
  // детский сад во дворе: кремовый, два этажа, белая крыша
  { const { x, z } = REKA_SAD, y = G(x, z) - .1, k = kit(x, y, z, .12), gl = kit(x, y, z, .12), CR = '#e6cfa0'; for (const [u, v, w, d] of [[0, 0, 26, 9], [-9, 7.5, 8, 7], [9, 7.5, 8, 7]]) { k.add(B(w, 7, d), CR, u, 3.4, v).add(B(w + .3, .4, d + .3), '#efefec', u, 7, v).add(B(w + .1, .5, d + .1), '#b98d5a', u, .1, v); for (const s of [-1, 1]) for (let i = 0; i < Math.floor(w / 2.6); i++) for (const f of [1.9, 5.1]) { const q = u - w / 2 + (i + .5) * w / Math.floor(w / 2.6); gl.add(B(1.4, 1.6, .08), '#fff', q, f, v + s * (d / 2 + .02)); k.add(B(1.6, .1, .16), '#c98d4c', q, f - .88, v + s * (d / 2 + .04)); } } k.end(1200, mats.trim); gl.end(700, gm); for (const [u, v] of [[-10, 0], [-5, 0], [0, 0], [5, 0], [10, 0], [-9, 8], [9, 8]]) hit(x + u, z + v, 3.6, y, 7); }
}
