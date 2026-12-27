// Флаги стран: рисунок на холсте, полотнище полощется на ветру.
import * as THREE from './lib/three.module.js';
import { groundH } from './terrain.js?v=24';
const uT = { value: 0 }, cache = {}, TAU = Math.PI * 2;
const bands = (c, w, h, L) => { let y = 0; const s = L.reduce((a, b) => a + b[1], 0); for (const [col, k] of L) { c.fillStyle = col; c.fillRect(0, y, w, h * k / s + 1); y += h * k / s; } };
const poly = (c, col, P) => { c.fillStyle = col; c.beginPath(); P.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
// отношение сторон и рисунок
const DRAW = {
  ru: [1.5, (c, w, h) => bands(c, w, h, [['#ffffff', 1], ['#1c3f94', 1], ['#d1232a', 1]])],
  ar: [1.6, (c, w, h) => { bands(c, w, h, [['#74acdf', 1], ['#ffffff', 1], ['#74acdf', 1]]); const x = w / 2, y = h / 2, r = h * .062; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, R = h * (i % 2 ? .135 : .15), d = .085; poly(c, i % 2 ? '#c98a1c' : '#f6b40e', [[x + Math.cos(a - d) * r, y + Math.sin(a - d) * r], [x + Math.cos(a) * R, y + Math.sin(a) * R], [x + Math.cos(a + d) * r, y + Math.sin(a + d) * r]]); } c.fillStyle = '#f6b40e'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#85340a'; c.lineWidth = h * .004; c.stroke(); c.fillStyle = '#85340a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * .36, y - r * .18, r * .1, 0, TAU); c.fill(); } c.beginPath(); c.arc(x, y + r * .12, r * .42, .4, Math.PI - .4); c.stroke(); }],
  // зелёный у древка, чёрная полоса с жёлтой каймой от нижнего угла у древка к верхнему свободному, голубой
  tz: [1.5, (c, w, h) => { poly(c, '#1eb53a', [[0, 0], [w, 0], [0, h]]); poly(c, '#00a3dd', [[w, 0], [w, h], [0, h]]); const l = Math.hypot(w, h), nx = h / l, ny = w / l, band = (k, col) => { const d = h * k / 2, ex = w / l * h, ey = h / l * h; poly(c, col, [[-ex - nx * d, h + ey - ny * d], [w + ex - nx * d, -ey - ny * d], [w + ex + nx * d, -ey + ny * d], [-ex + nx * d, h + ey + ny * d]]); }; band(19 / 48, '#fcd116'); band(13 / 48, '#101010'); }],
};
function cloth(id) {
  if (cache[id]) return cache[id]; const [k, draw] = DRAW[id], h = 256, w = Math.round(h * k), cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .8, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .1 });
  // волна бежит от древка к свободному краю, у древка ткань закреплена
  m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `float fu=uv.x,fp=fu*7.5-uT*5.2+uv.y*1.1+modelMatrix[3].x;float fa=.17*fu;vec3 objectNormal=normalize(vec3(-(cos(fp)*7.5*fa+sin(fp)*.17)/2.4,0.,1.));`).replace('#include <begin_vertex>', `vec3 transformed=position;transformed.z+=sin(fp)*fa;transformed.x-=fu*fu*.1;transformed.y-=fu*fu*(.16+.03*sin(uT*1.7));`); };
  m.customProgramCacheKey = () => 'flag'; return cache[id] = { m, k };
}
// флагшток с флагом; yaw - куда смотрит лицевая сторона
export function nationFlag(T, X, addS, id, x, z, yaw, H = 6.6, hh = 1.7) {
  const { m, k } = cloth(id), y = groundH(T, x, z), w = hh * k, g = new THREE.Mesh(new THREE.PlaneGeometry(w, hh, 28, 8).translate(w / 2 + .05, 0, 0), m); g.position.set(x, y + H - hh / 2 - .12, z); g.rotation.y = yaw; g.castShadow = true; g.onBeforeRender = () => { uT.value = performance.now() / 1000 % 1000; }; addS(g, 420);
  const pm = cache.pole ??= new THREE.MeshStandardMaterial({ color: '#d3d7da', roughness: .35, metalness: .6 }), p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, H + .8, 10), pm); p.position.set(x, y + H / 2 - .4, z); p.castShadow = true; addS(p, 420); const b = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), cache.gold ??= new THREE.MeshStandardMaterial({ color: '#d9ab3c', roughness: .3, metalness: .7 })); b.position.set(x, y + H + .04, z); addS(b, 420);
  X.out.colliders.push({ x, z, r: .12, y0: y - 1, y1: y + H });
}
// у вершины: слева от знака флаг страны, справа российский
export function summitFlags(T, X, addS, ids, x, z, ry, d = 5.5, b = 1) { const at = (a, i) => nationFlag(T, X, addS, ids[i], x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b, ry); ids.forEach((q, i) => at(ids.length === 1 ? -d : i === ids.length - 1 ? d : -d - i * 3.4, i)); }
