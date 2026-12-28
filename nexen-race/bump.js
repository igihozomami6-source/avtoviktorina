// Лёгкие предметы не проходят сквозь машину: кузов отталкивает их с той стороны, с которой они в него вошли, и отбрасывает.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const L = [0, 0, 0], V = [0, 0, 0], E = [0, 0, 0], N = [0, 0, 0];
// ext(ax, ay, az): половина размера предмета вдоль оси; p и v меняются на месте. Возвращает скорость удара или 0.
export function shove(car, p, v, ext, { kick = .3, test = false, pad = 0 } = {}) {
  const C = car.C, R = car.R, P = car.p, dx = p.x - P[0], dy = p.y - P[1], dz = p.z - P[2]; if (dx * dx + dy * dy + dz * dz > 40) return 0;
  const vx = v.x - car.v[0], vy = v.y - car.v[1], vz = v.z - car.v[2];
  for (let k = 0; k < 3; k++) { const a = R[k], b = R[k + 3], c = R[k + 6]; L[k] = a * dx + b * dy + c * dz; V[k] = a * vx + b * vy + c * vz; E[k] = ext(a, b, c) + pad; } L[2] -= C.cz;
  // кузов по пояс и кабина над ним
  const H = C.half, lo = -H[1] - .12, belt = H[1] + .1, top = C.roof ?? belt + .75; let best = null, bt = 1e9;
  for (const [hx, y0, y1, z0, z1] of [[H[0] + .06, lo, belt, -H[2], H[2]], [H[0] - .1, belt, top, -H[2] * .8, H[2] * .35]]) {
    const q = [[0, 1, hx + E[0] - L[0]], [0, -1, L[0] + hx + E[0]], [1, 1, y1 + E[1] - L[1]], [2, 1, z1 + E[2] - L[2]], [2, -1, L[2] - z0 + E[2]]]; if (q.some(o => o[2] <= 0) || L[1] - y0 + E[1] <= 0) continue;
    for (const o of q) { const t = o[2] / Math.max(.6, -V[o[0]] * o[1]); if (t < bt) { bt = t; best = o; } } }
  if (!best) return 0; if (test) return 1; const [k, s, pen] = best, hit = Math.max(0, -V[k] * s); N[0] = R[k] * s; N[1] = R[k + 3] * s; N[2] = R[k + 6] * s;
  p.x += N[0] * pen; p.y += N[1] * pen; p.z += N[2] * pen;
  if (hit > 0) { const j = hit * (1 + kick), side = k === 2 ? clamp(L[0] / H[0], -1, 1) * hit * .42 : 0, up = k === 1 ? 0 : Math.min(4.5, hit * .22);
    v.x += N[0] * j + R[0] * side; v.y += N[1] * j + up; v.z += N[2] * j + R[6] * side; }
  return hit || .01;
}
// колесо: ось a, радиус r, половина ширины w
export const wheelExt = (a, r, w) => (x, y, z) => { const c = Math.min(1, Math.abs(a.x * x + a.y * y + a.z * z)); return c * w + Math.sqrt(1 - c * c) * r; };
