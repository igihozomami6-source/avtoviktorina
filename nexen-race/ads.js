// Надписи дилера на крышах: одна картинка по крыше, читается сзади-сверху, как смотрит камера в езде.
import * as THREE from './lib/three.module.js';
import { ADV } from './adv.js?v=54';
export function adTexture(kind, w, h, ink = '#fff', accent = '#ffcf3a') {
  const a = ADV[kind], c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const q = c.getContext('2d'), W = c.width, H = c.height;
  const L = [...a.title.map((t, i) => [t, i ? ink : kind === 'gaz' ? ink : accent, i ? 1 : kind === 'gaz' ? .62 : 1.1]), ...(a.phone ? [[a.phone, accent, .85]] : [])], F = 'Oswald,"Arial Narrow",Arial,sans-serif', sz = L.map(([t]) => { q.font = `700 100px ${F}`; return 100 * W * .95 / q.measureText(t).width; });
  // строки занимают всю высоту, но ни одна не шире крыши
  // камера смотрит вдоль крыши, поэтому свободная глубина уходит в высоту букв, как у разметки на дороге
  const sum = L.reduce((a, l) => a + l[2], 0), rows = L.map((l, i) => Math.min(sz[i] * .82, H * .9 * l[2] / sum)), tot = rows.reduce((a, r) => a + r, 0), k = Math.min(2.1, H * .9 / tot), gap = (H - tot * k) / (L.length + 1); let y = gap;
  L.forEach(([t, col], i) => { q.save(); q.translate(W / 2, y + rows[i] * k * .5); const f = Math.min(sz[i], rows[i] / .82); q.scale(1, k); q.font = `700 ${f}px ${F}`; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillStyle = col; q.fillText(t, 0, f * .41); q.restore(); y += rows[i] * k + gap; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
const mat = (K, t) => K.dirty(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .85, emissive: '#fff', emissiveMap: t, emissiveIntensity: .22, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), .35);
// по поверхности кузова из shell.js: w ширина, z0 задний край, z1 передний
export function roofAd(K, S, { kind, w, z0, z1, ink, accent }) {
  const Y = (x, z) => S.at('y', Math.max(.003, Math.abs(x)), z, (p, n) => n.y > .3)?.p.y;
  sheetAd(K, Y, { kind, w, z0, z1, ink, accent });
}
// по любой поверхности y(x, z)
export function sheetAd(K, Y, { kind, w, z0, z1, ink, accent, off = .006, nx = 16, nz = 14 }) {
  const P = [], U = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, x = w * (.5 - u), z = z0 + (z1 - z0) * v; P.push(x, (Y(x, z) ?? 0) + off, z); U.push(u, v); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } K.add(mat(K, adTexture(kind, w, z1 - z0, ink, accent)), g);
}
