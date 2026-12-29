// Груз в кузове бортовой ГАЗели: шесть колёс, два диска и новогодняя ёлка. Лежит без верёвок: гремит, скользит и на кочках по одному вылетает за борт.
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/addons/utils/BufferGeometryUtils.js';
import { shove, wheelExt } from './bump.js?v=82';
import { heightAt } from './terrain.js?v=82';
const V = THREE.Vector3, PI = Math.PI, TAU = PI * 2, rnd = Math.random, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Y = new V(0, 1, 0);
// кузов внутри: пол, верх бортов, полуширина, передний и задний борт (координаты машины)
const FL = .175, TOP = .57, HW = 1, ZF = -.1, ZB = -3.05;
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(s, s, s));
const tint = (g, col) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(col); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// ёлка лежит вдоль z, комлем к кабине (+z), макушкой назад; ветви снизу примяты
const LEN = 2.5;
function spruce() {
  const P = [], C = [], c = new THREE.Color(), tri = (a, b, d, col) => { P.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) C.push(col.r, col.g, col.b); };
  for (let r = 0; r < 15; r++) { const u = r / 14, z0 = LEN * (.36 - .8 * u), R = .56 * (1 - u) ** .85 + .07, n = 11 - (u * 5 | 0), of = rnd() * 6; for (let k = 0; k < n; k++) { const a = of + (k + rnd() * .5) / n * TAU, ca = Math.cos(a), sa = Math.sin(a), L = R * (.85 + rnd() * .3), sq = sa < 0 ? .62 : .9, at = t => [ca * L * t, sa * L * t * sq, z0 + L * t * (.1 - .5 * t)], m = 13;
    for (let i = 0; i < m; i++) { const t = (i + .4) / m, p = at(t), q = at(Math.min(1.08, t + .15)), w = .062 * (1.15 - t * .75); for (const s of [-1, 1]) for (const e of [0, 1]) { const tx = -sa * s * w * 1.25, ty = ca * s * w * 1.25, up = e ? .05 : -.018; c.setHSL(.335 + rnd() * .035, .46 + rnd() * .14, .03 + .05 * t + rnd() * .022); tri([p[0] - ca * .004, p[1], p[2]], [q[0], q[1], q[2]], [p[0] * .5 + q[0] * .5 + tx + ca * up, p[1] * .5 + q[1] * .5 + ty + sa * up, p[2] * .5 + q[2] * .5 - .02], c); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const tr = tint(new THREE.CylinderGeometry(.008, .045, LEN * .97, 9).rotateX(-PI / 2), '#5a3d28'), G = new THREE.Group(), O = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(o)); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  O(mergeGeometries([g, tr]), { vertexColors: true, roughness: .85, side: THREE.DoubleSide });
  const ball = [], lamp = [], BC = ['#c8201c', '#e0a41c', '#1f5fb0', '#c8201c', '#d9dde0'], LC = ['#ffb040', '#ff4a30', '#58c8ff', '#7dff70'];
  for (let i = 0; i < 16; i++) { const u = .04 + i / 17, z = LEN * (.36 - .8 * u) - .1, R = (.56 * (1 - u) ** .85 + .05) * .86, a = i * 2.4 + .6; ball.push(tint(new THREE.SphereGeometry(.036, 14, 10).applyMatrix4(mat4(Math.cos(a) * R, Math.sin(a) * R * (Math.sin(a) < 0 ? .6 : .9), z)), BC[i % 5])); }
  for (let i = 0; i < 46; i++) { const u = i / 46, z = LEN * (.34 - .78 * u) - .06, R = (.56 * (1 - u) ** .85 + .05) * .8, a = u * TAU * 6; lamp.push(tint(new THREE.SphereGeometry(.013, 6, 5).applyMatrix4(mat4(Math.cos(a) * R, Math.sin(a) * R * (Math.sin(a) < 0 ? .62 : .92), z)), LC[i % 4])); }
  O(mergeGeometries(ball), { vertexColors: true, roughness: .16, metalness: .55 }); const lm = new THREE.Mesh(mergeGeometries(lamp), new THREE.MeshBasicMaterial({ vertexColors: true })); G.add(lm);
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .045 : .11, a = i / 10 * TAU; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } s.closePath(); const st = O(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .012, bevelThickness: .016, bevelSegments: 1 }).rotateX(-PI / 2), { color: '#e01c16', roughness: .25, metalness: .3, emissive: '#7a0a06' }); st.position.set(0, 0, -LEN / 2 - .06);
  G.userData.lamps = lm.material; return G; }
// диск магазина: литой, пять двойных спиц
function rimG(R = .215, W = .1) { const l = [[R * .84, -W], [R, -W * .98], [R * .97, -W * .8], [R * .86, -W * .55], [R * .85, W * .5], [R * .97, W * .8], [R, W * .98], [R * .9, W]].map(v => new THREE.Vector2(...v)), p = [new THREE.LatheGeometry(l, 44), new THREE.CylinderGeometry(R * .2, R * .24, .035, 24).translate(0, W * .62, 0)]; for (let i = 0; i < 5; i++) for (const e of [-.13, .13]) p.push(new THREE.BoxGeometry(R * .12, .026, R * .74).translate(0, W * .6, R * .52).applyMatrix4(mat4(0, 0, 0, .06, i / 5 * TAU + e, 0))); return mergeGeometries(p.map(g => (g = g.index ? g.toNonIndexed() : g, g.deleteAttribute('uv'), g))); }

export function createCargo(T, scene, model, low) {
  const root = new THREE.Group(), items = [], fallen = [], ev = [], a0 = new V(); model.group.add(root);
  const rimM = [['#c9ced2', .22, .85], ['#24272a', .3, .6]].map(([color, roughness, metalness]) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide })), RG = rimG();
  const item = (k, g, R, W, x, z, lay) => { const o = { k, g, R, W, at: [x, z, lay], p: new V(), v: new V(), yaw: 0, w: 0, t: [0, 0], tv: [0, 0] }; root.add(g); items.push(o); return o; };
  // колёса лежат плашмя: ось колеса (x) смотрит вверх
  const flat = o => { const g = new THREE.Group(), i = new THREE.Group(); i.rotation.z = PI / 2; i.add(o); g.add(i); return g; };
  for (const [x, z, l] of [[-.6, -.5, 0], [.6, -.52, 0], [-.61, -1.28, 0], [.6, -1.3, 0], [-.58, -1.02, 1], [.6, -2.06, 0]]) item('tyre', flat(model.spare()), .36, .1, x, z, l);
  for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(RG, rimM[i]); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); item('rim', g, .215, .1, i ? .62 : -.62, i ? -2.72 : -2.1, 0); }
  const tree = item('tree', spruce(), .34, .3, 0, -1.75, 2); let cool = 0, t = 0, shake = 0; const seen = { tyre: -1, rim: -1, tree: -1 }, GAP = { tyre: .1, rim: .13, tree: .3 };
  const pose = o => { o.g.position.copy(o.p); if (o.k === 'tree') o.g.rotation.set(o.t[0], o.yaw, o.t[1]); else o.g.rotation.set(o.t[0], o.yaw, o.t[1]); };
  const reset = () => { for (const f of fallen) scene.remove(f.g); fallen.length = 0; cool = 9; for (const o of items) { o.gone = o.out = false; if (o.g.parent !== root) root.add(o.g); o.g.visible = true; o.p.set(o.at[0], FL + o.W + o.at[2] * (o.k === 'tree' ? .19 : .21), o.at[1]); o.v.set(0, 0, 0); o.yaw = o.k === 'tree' ? .03 : rnd() * 6; o.w = 0; o.t = [0, 0]; o.tv = [0, 0]; pose(o); } }; reset();
  // за бортом: колёса катятся по дороге вместе с оторванными, диск и ёлка падают сами
  function free(o, car, loose) { o.gone = true; root.remove(o.g); const r = car.toW([o.p.x, o.p.y, o.p.z]), P = new V(car.p[0] + r[0], car.p[1] + r[1], car.p[2] + r[2]), b = car.velAt(r), l = car.toW([o.v.x, o.v.y, o.v.z]), v = [b[0] + l[0], b[1] + l[1], b[2] + l[2]], yaw = Math.atan2(v[0], v[2]);
    if (o.k !== 'tree') { const w = o.g.children[0].clone(), g = new THREE.Group(); w.rotation.set(0, 0, o.k === 'rim' ? -PI / 2 : 0); if (o.k === 'tyre') { w.rotation.set(0, 0, 0); } g.add(w); loose.add({ g, R: o.R, W: o.W, p: P, yaw, v, spin: 0, lean: .55 + rnd() * .8, lt: 0, ls: o.p.x > 0 ? -1 : 1, t: 0, own: true }); return; }
    const g = o.g; scene.add(g); g.position.copy(P); model.group.getWorldQuaternion(g.quaternion); fallen.push({ g, p: P, v: new V(...v), q: g.quaternion, w: new V(b[2] * .05 + (rnd() - .5), (rnd() - .5) * 2.4, -b[0] * .05 + (rnd() - .5)), t: 0 }); }
  function tick(d, car, loose) { ev.length = 0; if (d <= 0) return; d = Math.min(d, .05); t += d; cool -= d;
    if (!low && tree.g.userData.lamps) tree.g.userData.lamps.color.setScalar(1.5 + .9 * Math.sin(t * 3.2));
    // ускорение кузова посередине платформы, в осях машины
    const c0 = car.toW([0, .2, -1.5]), v = car.velAt(c0), was = tick.v; tick.v = v; if (!was || Math.hypot(v[0] - was[0], v[1] - was[1], v[2] - was[2]) > 6) return;
    const A = car.toL([-(v[0] - was[0]) / d, -9.81 - (v[1] - was[1]) / d, -(v[2] - was[2]) / d]).map(x => clamp(x, -45, 45)), jolt = Math.abs(A[1] + 9.81) * d; tick.j = Math.max((tick.j || 0) * Math.exp(-4 * d), jolt); const L = items.filter(o => !o.gone);
    // мелкая тряска: груз подрагивает и постукивает, чем сильнее трясёт, тем чаще
    shake += (Math.abs(A[1] + 9.81) - shake) * Math.min(1, d * 5); if (L.length && rnd() < clamp((shake - .7) * 1.6, 0, 8) * d) ev.push({ t: 'bang', k: L[rnd() * L.length | 0].k, v: clamp(shake * .05, .03, .3) * (.5 + rnd()) }); tick.s = shake;
    // очередная кочка выбрасывает крайний предмет: не чаще раза в несколько секунд
    if (cool <= 0 && tick.j > .33 && L.length && Math.abs(car.speed) > 4) { const q = L.filter(o => !o.out && (o.k !== 'tree' || L.length < 6)), top = q.filter(o => o.k === 'tree' || !L.some(b => b !== o && b.k !== 'tree' && b.p.y > o.p.y + .1 && Math.hypot(b.p.x - o.p.x, b.p.z - o.p.z) < .5)), o = top[rnd() * top.length | 0]; if (o) { cool = 9 + rnd() * 9; o.out = true; o.v.y = 3.3 + rnd() * .5; if (o.k === 'tree') { o.v.z = -4.6; o.v.y = 2.9; o.tv[0] = -.6; } else { o.v.x = Math.sign(o.p.x) * (1.7 + rnd() * .5); o.v.z -= .4; o.tv[1] = -Math.sign(o.p.x) * 3; } ev.push({ t: 'out', k: o.k, v: 1 }); } }
    const hit1 = { tyre: 0, rim: 0, tree: 0 }, B = (o, x) => { if (x > hit1[o.k]) hit1[o.k] = x; }, h = d / 2; for (let n = 0; n < 2; n++) { for (const o of L) { if (o.gone) continue; const { p, v } = o; v.x += A[0] * h; v.y += A[1] * h; v.z += A[2] * h; let sup = FL + o.W, on = null;
        if (!o.out) { for (const b of L) { if (b === o || b.out || b.k === 'tree') continue; const q = Math.hypot(b.p.x - p.x, b.p.z - p.z); if (o.k === 'tree') { if (Math.abs(b.p.x - p.x) < b.R + .12 && Math.abs(b.p.z - p.z) < 1.1 + b.R) sup = Math.max(sup, b.p.y + b.W + .13); } else if (q < (o.R + b.R) * .86 && p.y > b.p.y + (o.W + b.W) * .55) { sup = Math.max(sup, b.p.y + b.W + o.W); on = b; } else if (q < o.R + b.R && q > .01 && Math.abs(p.y - b.p.y) < o.W + b.W) { const e = (o.R + b.R - q) / 2, nx = (p.x - b.p.x) / q, nz = (p.z - b.p.z) / q; p.x += nx * e; p.z += nz * e; b.p.x -= nx * e; b.p.z -= nz * e; const vn = (v.x - b.v.x) * nx + (v.z - b.v.z) * nz; if (vn < 0) { v.x -= nx * vn * .65; v.z -= nz * vn * .65; b.v.x += nx * vn * .65; b.v.z += nz * vn * .65; o.w += (rnd() - .5) * vn; B(o, -vn); } } } }
        p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; o.yaw += o.w * h;
        if (!o.out && p.y <= sup) { const hit = -v.y; p.y = sup; if (hit > .25) { v.y = hit * .32; if (hit > .5) { B(o, hit); for (const i of [0, 1]) o.tv[i] += (rnd() - .5) * Math.min(3, hit * 1.3) * (o.k === 'tree' ? .25 : 1); o.w += (rnd() - .5) * hit * 1.5; } } else v.y = Math.max(0, v.y); const f = Math.max(4, -A[1]) * (o.k === 'rim' ? .35 : .55) * h, s = Math.hypot(v.x, v.z), k = s > f ? 1 - f / s : 0; v.x *= k; v.z *= k; o.w *= Math.exp(-6 * h); }
        if (!o.out) { const X = HW - (o.k === 'tree' ? .5 : o.R), a = o.k === 'tree' ? -1.1 : ZF - o.R, b = o.k === 'tree' ? -1.95 : ZB + o.R; if (Math.abs(p.x) > X) { p.x = Math.sign(p.x) * X; if (v.x * p.x > 0) { B(o, Math.abs(v.x)); v.x *= -.3; } } if (p.z > a) { p.z = a; if (v.z > 0) { B(o, v.z); v.z *= -.3; } } if (p.z < b) { p.z = b; if (v.z < 0) { B(o, -v.z); v.z *= -.3; } } if (A[1] > 3 && p.y > TOP + .15) o.out = true; }
        for (const i of [0, 1]) { if (o.out) { o.t[i] += o.tv[i] * h; continue; } o.tv[i] += (-130 * o.t[i] - 7 * o.tv[i]) * h; o.t[i] = clamp(o.t[i] + o.tv[i] * h, -.22, .22); }
        // край плашмя лежащего колеса приподнимается, а не уходит в пол
        if (o.out && (o.k === 'tree' ? p.z < ZB - LEN * .42 || p.y < FL - .4 : Math.abs(p.x) > HW + o.R + .05 || p.z < ZB - o.R - .05 || p.y > 2.6 || p.y < -.6)) { free(o, car, loose); } } }
    for (const o of L) if (!o.gone) { pose(o); if (!o.out && o.k !== 'tree') o.g.position.y += (Math.abs(o.t[0]) + Math.abs(o.t[1])) * o.R * .8; }
    // у каждого груза свой голос и свой промежуток между ударами
    for (const k in hit1) if (hit1[k] > .6 && t - seen[k] > GAP[k]) { seen[k] = t; ev.push({ t: 'bang', k, v: Math.min(1, hit1[k] / 3) }); }
  }
  // ёлка на дороге: падает, скользит, машина может её толкнуть
  const EX = new V(), qd = new THREE.Quaternion(), Zd = new V();
  function fall(d, car) { for (const f of fallen) { f.t += d; Zd.set(0, 0, 1).applyQuaternion(f.q); if (car && f.t > .4) { const h = shove(car, f.p, f.v, (x, y, z) => .28 + Math.abs(Zd.x * x + Zd.y * y + Zd.z * z) * LEN * .42); if (h) { f.live = true; f.w.y += (rnd() - .5) * h * .5; } } if (f.live === false) continue; f.v.y -= 9.81 * d; f.p.addScaledVector(f.v, d); const w = f.w.length(); if (w > .01) f.q.premultiply(qd.setFromAxisAngle(EX.copy(f.w).divideScalar(w), w * d));
      const g = heightAt(T, f.p.x, f.p.z), lo = .24 + Math.abs(Zd.y) * LEN * .4; if (f.p.y < g + lo) { f.p.y = g + lo; if (f.v.y < -1.5) f.v.y *= -.2; else f.v.y = 0; const k = Math.exp(-2.6 * d); f.v.x *= k; f.v.z *= k; f.w.multiplyScalar(Math.exp(-4 * d)); a0.copy(Zd).setY((heightAt(T, f.p.x + Zd.x, f.p.z + Zd.z) - heightAt(T, f.p.x - Zd.x, f.p.z - Zd.z)) / 2); if (a0.lengthSq() > .01) { qd.setFromUnitVectors(Zd, a0.normalize()); f.q.slerp(qd.multiply(f.q), 1 - Math.exp(-7 * d)); } if (f.t > 1 && f.v.length() < .2) f.live = false; } f.g.position.copy(f.p); } }
  return { items, ev, reset, dbg: tick, root, tick(d, car, loose) { tick(d, car, loose); fall(d, car); }, get left() { return items.filter(o => !o.gone).length; }, clear() { for (const f of fallen) scene.remove(f.g); fallen.length = 0; } };
}
