// «ГАЗель NN» бортовая, задний привод: база 3145, кузов 3,1 × 2,07 м, сзади двускатные колёса. По фото заказчика (голубая машина).
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/addons/utils/BufferGeometryUtils.js';
import { salon } from './salon.js?v=75';
import { makeDriver } from './driver.js?v=75';
import { kit, makeWheel } from './carmodel.js?v=75';
import { tools } from './vehicles.js?v=75';
import { detail } from './detail.js?v=75';
import { Shell, rp, circ, ring, strip } from './shell.js?v=75';
import { roofAd } from './ads.js?v=75';
import { ADV } from './adv.js?v=75';
const PI = Math.PI, H = PI / 2, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, cl = (x, a, b) => Math.min(b, Math.max(a, x)), P = (s, x, y, z) => [s * x, y, z];
export const text = (K, txt, w, h, col, font, k = .5) => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const q = cv.getContext('2d'); q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle'; const m = q.measureText(txt).width; q.translate(512, 0); q.scale(980 / m, 1); q.fillStyle = col; q.fillText(txt, 0, cv.height * .54); const x = new THREE.CanvasTexture(cv); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return K.dirty(new THREE.MeshStandardMaterial({ map: x, transparent: true, roughness: .4, metalness: .2, polygonOffset: true, polygonOffsetFactor: -2 }), k); };

export function buildGazel(color = '#1a93bd') {
  const K = kit(color, 3, .85), { paint, black, rubber, steel, dark, glass, chrome, leather, plastic, dial, orange, lampW, lampR, lampO, revL, lens, refl, add, box, cyl, both, tube } = K;
  paint.roughness = .36; paint.metalness = .18; paint.clearcoat = 1; paint.side = THREE.DoubleSide; paint.shadowSide = THREE.BackSide; leather.color.set('#24272b');
  const M = (c, r, m = 0, o = {}) => K.dirty(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, shadowSide: THREE.BackSide, ...o }));
  const grey = M('#54585d', .62), alu = M('#c6cacc', .5, .22), aluD = M('#8f9498', .5, .4), sat = M('#17191b', .55), brite = M('#e4e8ea', .22, .55), gloss = K.dirty(new THREE.MeshPhysicalMaterial({ color: '#0c0d0f', roughness: .25, clearcoat: 1 }));
  const t = tools(K, [0, .75, .4]), { mir, line } = t, g = new THREE.Group(), AF = 1.7, AR = -1.445, AY = -.33;
  // ---------- кабина одной оболочкой: короткий покатый капот, сильно наклонённое лобовое, прямая задняя стенка
  const S = new Shell({
    sil: [[2.2, -.43], [2.5, -.45], [2.62, -.41], [2.685, -.24], [2.7, .04], [2.68, .24], [2.63, .39], [2.55, .475], [2.4, .545], [2.2, .61], [2.02, .672], [1.92, .73], [1.82, .8], [1.6, .97], [1.35, 1.155], [1.13, 1.31], [1.02, 1.375], [.9, 1.42], [.7, 1.455], [.45, 1.468], [.22, 1.46], [.12, 1.42], [.085, 1.33], [.08, 1.1], [.08, .5], [.08, 0], [.09, -.23], [.15, -.3], [.6, -.31], [1.2, -.31], [1.8, -.33]],
    hw: (z, y) => .985 - Math.max(0, y - .56) * .16 - Math.max(0, y - 1.25) ** 2 * .7 - Math.max(0, z - 1.95) ** 2 * .2 - Math.max(0, .02 - y) ** 2 * .14 - .012 * ss(.5, .62, y),
    r: (z, y) => .06 + .22 * ss(1.95, 2.3, z) * ss(-.3, .1, y) + .07 * ss(1.2, 1.42, y) + .06 * ss(1.5, 2, z),
    mid: z => [cl(z, .3, 2.0), z > 1.6 ? .12 : .5],
    warp: p => { const a = Math.min(1, Math.abs(p.x)), a2 = a * a; p.z -= a2 * (.17 * ss(1.0, 1.8, p.z) * ss(.55, .8, p.y) + .3 * ss(2.25, 2.7, p.z)); p.y -= a2 * (.045 * ss(1.3, 1.45, p.y) + .05 * ss(1.9, 2.3, p.z) * ss(.3, .5, p.y));
      p.y += .016 * ss(.62, .5, a) * ss(1.98, 2.15, p.z) * ss(2.66, 2.5, p.z) * ss(.35, .45, p.y); return p; }, // выпуклая середина капота
    n: 280, flat: 20, arc: 10, rings: 26 });
  const S0 = new Shell({ tris: S.t.slice() });
  const front = (p, n) => n.z > .2 && p.z > 2.1, up = (p, n) => n.y > .3, sd = (p, n) => n.x > .4, put = (m, s, o) => add(m, s.geo(o));
  const gap = (ax, l, w = .01, when = sd) => put(dark, S.take(ax, strip(l, w), when), { off: -.004 });
  const roofS = new Shell({ tris: S.t.filter(q => q[0].p.y > 1.3 && q[0].n.y > .3) }), X0 = new Shell({ tris: S.t.filter(q => q[0].n.x > .3) }), X = (z, y, d = .97) => X0.at('x', z, y)?.p.x ?? d;
  // арка
  S.take('x', circ(AF, AY, .475, 44)); S.take('x', [[AF - .475, AY], [AF + .475, AY], [AF + .475, -.7], [AF - .475, -.7]]);
  // ---------- стёкла
  { const f = (p, n) => p.z > .9 && p.y > .62 && n.z > .25, a = S.take('z', rp([[-.02, .735, 0], [.87, .745, .05], [.765, 1.345, .1], [-.02, 1.395, 0]]), f), b = a.take('z', rp([[-.02, .79, 0], [.815, .8, .05], [.725, 1.31, .09], [-.02, 1.36, 0]])); put(gloss, a, { off: .002 }); put(K.glassF, b, { off: -.004 }); }
  { const q = [[1.55, .6, .04], [1.62, .655, .05], [1.02, 1.215, .07], [.27, 1.25, .08], [.255, .6, .05]], a = S.take('x', rp(q), sd), b = a.take('x', rp([[1.49, .622, .04], [1.52, .67, .04], [1.0, 1.185, .06], [.3, 1.222, .06], [.285, .625, .04]])); put(rubber, a, { off: .006, skirt: .02 });
    const sail = b.take('x', [[1.18, .5], [1.7, .5], [1.7, .74], [1.18, .745]]); put(gloss, sail, { off: .003, skirt: .01 }); put(new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .8, side: THREE.DoubleSide }), sail, { off: -.008 }); put(rubber, b.take('x', strip([[1.0, .55], [1.0, 1.25]], .034)), { off: .004, skirt: .012 }); put(glass, b, { off: -.006 }); }
  { const bk = (p, n) => n.z < -.3, a = S.take('z', rp([[-.02, .66, 0], [.62, .66, .07], [.59, 1.2, .08], [-.02, 1.2, 0]]), bk), b = a.take('z', rp([[-.02, .69, 0], [.59, .69, .05], [.56, 1.17, .06], [-.02, 1.17, 0]])); put(rubber, a, { off: .006, skirt: .02 }); put(glass, b, { off: -.006 }); }
  // ---------- нос: фара, решётка, серый бампер до арок
  const LD = p => [p.x * .75 - p.z * .66, p.y], N0 = new Shell({ tris: S.t.filter(q => q[0].p.z > 1.9) }), fz = (x, y) => N0.at('z', x, y, (p, n) => n.z > .05)?.p.z ?? 2.6, F = (x, y) => { const z = fz(x, y); return LD({ x, y, z }); };
  const lq = rp([[...F(.5, .35), .02], [...F(.53, .21), .03], [...F(.7, .145), .05], [...F(.85, .16), .03], [...F(.915, .43), .02], [...F(.76, .415), .05], [...F(.6, .38), .04]]), lamp = S.take(LD, lq, (p, n) => p.z > 2.0 && n.z > -.2);
  const grl = S.take('z', rp([[-.02, .37, 0], [.465, .345, .03], [.475, .27, .03], [.36, -.03, .04], [-.02, -.04, 0]]), front);
  const low = S.take('z', rp([[-.02, -.1, 0], [.37, -.095, .02], [.345, -.2, .03], [-.02, -.205, 0]]), front), fog = S.take('z', rp([[.5, -.055, .02], [.83, -.045, .02], [.83, -.21, .02], [.62, -.215, .06], [.5, -.12, .03]]), front);
  const bp = S.take('x', [[1.9, -.7], [2.9, -.7], [2.9, .5], [2.63, .5], [2.52, .26], [2.4, .16], [2.24, .13], [2.06, -.02]], (p, n) => p.z > 1.95 && n.y < .75 && !(Math.abs(p.x) < .56 && p.y > .345)), side = S.take('x', [[1.9, -.7], [2.2, -.7], [2.2, -.05], [2.1, -.1]], (p, n) => p.z > 2.1);
  put(grey, bp, { off: .006, skirt: .02 }); put(grey, side, { off: .006 }); put(dark, grl, { off: -.055 }); put(dark, low, { off: -.04 }); put(sat, fog, { off: -.03 }); { const e = rp([[.5, -.055, .02], [.83, -.045, .02], [.83, -.21, .02], [.62, -.215, .06], [.5, -.12, .03]]); mir(s => { for (let i = 0; i < e.length; i++) { const a = e[i], b = e[(i + 1) % e.length]; tube(gloss, P(s, a[0], a[1], fz(...a) + .004), P(s, b[0], b[1], fz(...b) + .004), .009); } }); }
  put(grey, S.take('z', strip([[.47, -.012], [.62, .0], [.98, .004]], .02), front), { off: .016, skirt: .022 }); put(grey, S.take('z', strip([[0, -.232], [.6, -.232], [.98, -.2]], .05), front), { off: .022, skirt: .035 });
  // дворники
  for (const x0 of [.6, -.12]) { const W2 = u => { const x = x0 - u * .6, y = .765 + u * .12, z = wz(x, y); return [x, y, z]; }, wz = (x, y) => (S0.at('z', Math.abs(x) + .001, y, (p, n) => p.z > .9)?.p.z ?? 1.8) + .022; line(black, [[x0 + .03, .72, wz(x0, .72)], W2(.2), W2(.55)], .011); line(rubber, [W2(0), W2(.35), W2(.7), W2(1)], .008); }
  // решётка: пять рёбер, хром сверху, сетка между ними
  const rib = (y, m, h, d = .03, k = 1) => { const w = (y > .27 ? .47 : .36 + (y + .03) * .38) * k, R = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => -w + w * i / 4); for (let i = 0; i < 8; i++) for (const [a, b] of [[R[i], R[i + 1]]]) { const p = [a, y, fz(Math.abs(a), y) + .006], q = [b, y, fz(Math.abs(b), y) + .006], l = Math.hypot(b - a, q[2] - p[2]); add(m, box(l + .004, h, d, .006), (a + b) / 2, y, (p[2] + q[2]) / 2 - d / 2, 0, -Math.atan2(q[2] - p[2], b - a)); } };
  rib(.34, brite, .03, .024); for (const y of [.288, .228, .168, .108, .048]) { rib(y, sat, .034); rib(y + .016, gloss, .006, .034); } rib(-.018, sat, .03);
  for (let i = -11; i <= 11; i++) for (const [y0, y1] of [[.035, .3]]) { const x = i * .04; if (Math.abs(x) > .34) continue; tube(black, [x, y0, fz(Math.abs(x), y0) - .03], [x, y1, fz(Math.abs(x), y1) - .03], .004); } for (let i = -9; i <= 9; i++) tube(black, [i * .036, -.195, fz(Math.abs(i * .036), -.19) - .012], [i * .036, -.105, fz(Math.abs(i * .036), -.11) - .012], .0035); for (let i = 0; i < 4; i++) { const y = -.112 - i * .024; tube(black, [-.34, y, fz(.34, y) - .012], [.34, y, fz(.34, y) - .012], .0035); tube(black, [-.34, y, fz(0, y) - .02], [.34, y, fz(0, y) - .02], .006); }
  // номер и щит с оленем
  add(sat, box(.52, .125, .018, .006), 0, -.03, fz(0, -.03) + .018); add(text(K, 'GAZelle NN', .4, .06, '#eef1f2', '700 italic 120px Arial,sans-serif'), new THREE.PlaneGeometry(.4, .06), 0, -.03, fz(0, -.03) + .029);
  { const z = fz(0, .29) + .012, cy0 = .272, sh = k => { const q = new THREE.Shape(); q.moveTo(-.046 * k, .06 * k); q.lineTo(-.016 * k, .066 * k); q.lineTo(.016 * k, .066 * k); q.lineTo(.046 * k, .06 * k); q.lineTo(.042 * k, -.03 * k); q.quadraticCurveTo(.03 * k, -.056 * k, 0, -.07 * k); q.quadraticCurveTo(-.03 * k, -.056 * k, -.042 * k, -.03 * k); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: .012, bevelEnabled: true, bevelSize: .002, bevelThickness: .003, bevelSegments: 2 }); };
    add(chrome, sh(1.1), 0, cy0, z); add(black, sh(.88), 0, cy0, z + .005); const L2 = (p, w = .003) => mir(s => line(chrome, p.map(([x, y]) => [s * x, cy0 + y, z + .022]), w)); L2([[0, -.047], [.013, -.03], [.014, -.004], [.004, .008]], .0046); L2([[.006, .008], [.015, .022], [.028, .028], [.03, .044]]); L2([[.013, .02], [.011, .046]]); L2([[.021, .026], [.02, .048]]); }
  // фары: чёрный корпус, две линзы, ходовой огонь по нижнему краю и у решётки
  put(M('#6d757b', .3, .6), lamp, { off: -.075 }); { const q = lamp.take(LD, strip([[...F(.6, .37)], [...F(.76, .4)], [...F(.905, .415)]], .03)); put(M('#7f878c', .35, .5), q, { off: -.03, skirt: .04 }); put(lens, q, { off: .004 }); } put(lens, lamp, { off: .004 }); put(dark, lamp.take(LD, strip([...lq, lq[0]], .012)), { off: .002, skirt: .07 });
  mir(s => { for (const [x, y, r] of [[.6, .262, .036], [.695, .272, .042], [.795, .288, .042]]) { const z = fz(x, y) - .035; add(chrome, new THREE.TorusGeometry(r, .006, 8, 32), s * x, y, z, 0, s * .35); add(refl, new THREE.LatheGeometry([[.012, 0], [.05, .012], [.085, .035], [.113, .075]].map(v => new THREE.Vector2(...v)), 28).rotateX(H).scale(r / .113, r / .113, r / .113), s * x, y, z - .012, 0, s * .35); add(lampW, new THREE.SphereGeometry(r * .5, 16, 12), s * x, y, z + .004); }
    const dr = [[.53, .33], [.55, .226], [.7, .167], [.838, .18]]; for (let i = 0; i < 3; i++) { const [a, b] = [dr[i], dr[i + 1]]; for (let k = 0; k < 6; k++) { const u = (a[0] + (b[0] - a[0]) * k / 6), v = a[1] + (b[1] - a[1]) * k / 6, u2 = a[0] + (b[0] - a[0]) * (k + 1) / 6, v2 = a[1] + (b[1] - a[1]) * (k + 1) / 6; tube(lampW, P(s, u, v, fz(u, v) - .012), P(s, u2, v2, fz(u2, v2) - .012), .0085); } }
    add(lampO, box(.05, .05, .02, .006), s * .862, .33, fz(.862, .33) - .035, 0, s * .8);
    // противотуманки
    { const z = fz(.62, -.12) - .012; add(black, new THREE.TorusGeometry(.046, .01, 10, 28), s * .61, -.115, z, 0, s * .15); add(refl, new THREE.CircleGeometry(.042, 24), s * .61, -.115, z - .004, 0, s * .15); add(lampW, new THREE.SphereGeometry(.018, 12, 8), s * .61, -.115, z); for (let i = 0; i < 3; i++) add(gloss, box(.12, .012, .02, .003), s * .745, -.09 - i * .035, fz(.745, -.1) - .014, 0, s * .35); } });
  put(sat, S.take('x', [[2.1, -.7], [2.9, -.7], [2.9, -.375], [2.1, -.375]], (p, n) => p.z > 2.15), { off: .004 }); 
  // ---------- арка, порог, швы, выштамповки
  put(paint, S.take('x', ring(AF, AY, .47, .53, .5, PI + .0, 34), (p, n) => n.x > .2 && p.z < 2.12), { off: .016, skirt: .045 });
  gap('x', [[1.62, .6], [1.6, .44], [1.4, .2]].slice(0, 2)); gap('x', [[1.6, .44], [1.38, .2], [1.21, -.08], [1.17, -.26]]); gap('x', [[1.17, -.255], [.2, -.255]]); gap('x', [[.2, -.255], [.2, 1.28], [1.0, 1.255], [1.66, .66], [1.6, .44]]);
  gap('z', [[-.01, .425], [.5, .41], [.78, .43], [.95, .53]], .011, (p, n) => p.z > 2 && n.y > -.2); gap('y', [[.9, 2.42], [.9, 1.95], [.84, 1.84]], .01, (p, n) => p.y < .72 && p.y > .4 && n.y > .1);
  put(paint, S.take('x', strip([[1.12, .1], [1.18, .3], [1.3, .44], [1.46, .52]], .022), sd), { off: .009, skirt: .014 }); put(paint, S.take('x', strip([[.28, -.12], [1.08, -.12]], .02), sd), { off: .008, skirt: .012 }); put(paint, S.take('x', strip([[.28, .5], [1.4, .5]], .014), sd), { off: .005, skirt: .008 });
  for (const x of [.33]) put(paint, S.take('y', strip([[x, 2.02], [x * .82, 2.55]], .024), (p, n) => p.y > .4 && p.y < .7), { off: .006, skirt: .01 });
  put(rubber, S.take('x', strip([[1.06, 1.285], [.98, 1.33], [.14, 1.35]], .02), (p, n) => p.x > .6), { off: .005, skirt: .014 });
  mir(s => { // ручка, надпись, петли, габариты на крыше, зеркало, брызговик
    const xh = X(.36, .43); add(dark, box(.012, .09, .15, .02), s * (xh + .001), .43, .345); add(black, box(.03, .035, .16, .014), s * (xh + .02), .44, .345); add(chrome, box(.004, .008, .12, .002), s * (xh + .036), .447, .345);
    add(text(K, 'GAZelle NN', .34, .045, '#15181b', '700 italic 120px Arial,sans-serif'), new THREE.PlaneGeometry(.34, .045), s * (X(1.0, .34) + .005), .36, .98, 0, s * H);
    line(black, [P(s, X(1.36, .66) - .02, .665, 1.36), P(s, 1.05, .69, 1.35)], .036); add(black, box(.15, .09, .11, .035), s * 1.04, .665, 1.37); add(black, box(.2, .35, .16, .06), s * 1.14, .8, 1.37, 0, s * .14); add(sat, box(.17, .3, .05, .03), s * 1.142, .8, 1.43, 0, s * .14); add(refl, box(.158, .285, .01, .004), s * 1.135, .805, 1.288, 0, s * .14); add(brite, box(.02, .05, .05, .008), s * 1.236, .73, 1.4, 0, s * .4);
    add(orange, box(.05, .025, .09, .01), s * .62, (roofS.at('y', .62, .92)?.p.y ?? 1.4) + .01, .92);
    add(dark, new THREE.CylinderGeometry(.475, .475, .36, 30, 1, true, H, PI).rotateX(H), s * .78, AY, AF, 0, H); add(rubber, box(.27, .3, .014, .004), s * .85, -.47, AF - .5, .06); });
  add(orange, box(.05, .025, .09, .01), 0, (roofS.at('y', .003, .97)?.p.y ?? 1.42) + .01, .95);
  roofAd(K, roofS, { kind: 'gaz', w: 1.5, z0: .1, z1: .88, ink: '#ffffff', accent: '#ffffff' });
  // ---------- рама, подвеска кузова, бак, запаска, задний брус
  const Z0 = -.02, Z1 = -3.08, ZM = (Z0 + Z1) / 2, BL = Z0 - Z1, FL = .17, BT = .57, HW = 1.03;
  both(sat, () => box(.07, .17, 5.2, .012), .42, -.08, -.35); for (const z of [.0, -.7, -1.3, -2.0, -2.8]) add(sat, box(.84, .11, .07, .012), 0, -.08, z); for (const z of [-.2, -.75, -1.3, -1.85, -2.4, -2.95]) add(aluD, box(2.0, .075, .05, .008), 0, .1, z);
  add(sat, box(.34, .25, .75, .05), .72, -.2, -.5); both(steel, () => box(.35, .26, .02, .004).translate(.72, 0, 0), 0, -.2, -.4); add(black, cyl(.045, .1, 18), .88, -.05, -.32, 0, 0, -1.2); add(sat, box(.3, .22, .36, .03), -.74, -.18, -.42); add(sat, cyl(.13, .5, 22).rotateX(H), -.74, -.2, -.88);
  add(rubber, new THREE.TorusGeometry(.26, .09, 12, 30).rotateX(H), 0, -.2, -2.45); add(steel, cyl(.18, .06, 24), 0, -.2, -2.45); hoseUnder();
  function hoseUnder() { add(sat, cyl(.05, 1.3, 14).rotateX(H), .1, -.24, -.55); add(steel, cyl(.09, .5, 18).rotateX(H), -.28, -.24, .25); tube(steel, [-.28, -.24, 0], [-.35, -.2, -2.0], .026); tube(steel, [-.35, -.2, -2.0], [-.7, -.24, -2.15], .026); }
  mir(s => { // крылья над двускатными колёсами, брызговики
    const sh = new THREE.Shape(); sh.absarc(0, 0, .455, .0, PI, false); sh.absarc(0, 0, .443, PI, 0, true); add(sat, new THREE.ExtrudeGeometry(sh, { depth: .46, bevelEnabled: false, curveSegments: 30 }).translate(0, 0, -.23).rotateY(H), s * .77, AY, AR); for (const z of [-.46, .46]) for (let i = 0; i < 5; i++) add(sat, box(.03, .24, .012, .003), s * (.6 + i * .085), AY - .06, AR + z); for (const z of [-.452, .452]) add(sat, box(.45, .26, .012, .003), s * .77, AY - .08, AR + z); add(rubber, box(.42, .22, .012, .004), s * .77, -.5, AR - .46, .06); tube(sat, [s * .44, .0, AR], [s * .8, .1, AR], .018);
    for (const z of [AR + .2, AR - .2]) tube(sat, [s * .44, -.05, z], [s * .98, .08, z], .014);
    add(sat, box(.05, .28, .28, .012), s * .42, -.15, -2.72, .25); for (const [x, m, w] of [[.88, lampR, .15], [.72, lampO, .1], [.61, revL, .09], [.5, lampR, .1]]) { add(black, box(w + .015, .105, .03, .008), s * x, -.24, -2.88); add(m, box(w, .085, .02, .006), s * x, -.24, -2.898); } add(lampR, box(.02, .11, .1, .008), s * .985, -.24, -2.83); });
  add(sat, box(1.96, .12, .09, .014), 0, -.24, -2.82); t.plate('NN 029', 0, -.24, -2.901, .4);
  // ---------- бортовая платформа: алюминиевые борта в два профиля, замки, скобы, стойка за кабиной
  add(sat, box(2.0, .025, BL - .04, .005), 0, FL - .035, ZM); for (let i = 0; i < 10; i++) add(i % 2 ? K.wood : K.wood, box(.198, .02, BL - .06, .003), -.9 + i * .2, FL - .012, ZM);
  const board = L => { const e = FL - .01, h = BT - e, pr = [[0, e], [.026, e], [.026, e + .02], [.021, e + .03], [.021, e + h * .49], [.018, e + h * .495], [.018, e + h * .505], [.021, e + h * .51], [.021, BT - .03], [.028, BT - .024], [.028, BT], [0, BT]]; return new THREE.ExtrudeGeometry(new THREE.Shape(pr.map(a => new THREE.Vector2(...a))), { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2); };
  add(alu, board(BL - .08), HW - .028, 0, ZM); { const b = board(BL - .08); b.rotateY(PI); add(alu, b, -(HW - .028), 0, ZM); } add(alu, board(HW * 2 - .08).rotateY(H), 0, 0, Z1 + .028); add(alu, board(HW * 2 - .08).rotateY(-H), 0, 0, Z0 - .028);
  add(aluD, box(HW * 2, .07, .05, .008), 0, FL - .05, Z1 + .02); mir(s => { add(aluD, box(.045, .07, BL, .008), s * (HW - .02), FL - .05, ZM);
    for (const z of [Z0 - .022, Z1 + .022]) { add(aluD, box(.05, BT - FL + .03, .05, .006), s * (HW - .022), (BT + FL) / 2, z); } add(lampR, box(.006, .12, .03, .003), s * (HW + .006), FL + .28, Z0 - .02); add(lampR, box(.006, .12, .03, .003), s * (HW + .006), FL + .28, Z1 + .02);
    for (let i = 0; i < 6; i++) { const z = Z0 - .3 - i * .5; add(sat, box(.012, .06, .045, .004), s * (HW + .004), FL - .03, z); add(steel, cyl(.008, .07, 8).rotateX(H), s * (HW + .012), FL - .005, z); add(dark, box(.004, .022, .03, .004), s * (HW + .001), BT - .06, z); }
    for (let i = 0; i < 4; i++) add(lampO, box(.006, .03, .06, .003), s * (HW + .005), FL - .055, Z0 - .5 - i * .7);
    for (const z of [Z0 - .012, Z1 + .012]) { add(sat, box(.03, .12, .03, .006), s * (HW - .06), BT - .1, z + (z > -1 ? .02 : -.02)); }
    // стойка-ворота за кабиной
    tube(sat, [s * .8, FL, Z0 - .06], [s * .8, 1.12, Z0 - .06], .022); });
  for (const y of [1.1, .92, .74]) tube(sat, [-.8, y, Z0 - .06], [.8, y, Z0 - .06], y > 1 ? .024 : .015);
  // надпись и на заднем борту: крыша кабины короткая, сзади её почти не видно
  { const F = 'Oswald,"Arial Narrow",Arial,sans-serif'; add(text(K, 'ОФИЦИАЛЬНЫЙ ДИЛЕР ' + ADV.gaz.title[1], 1.74, .135, '#0c3a5e', `700 78px ${F}`), new THREE.PlaneGeometry(1.74, .135), 0, .462, Z1 - .006, 0, PI); if (ADV.gaz.phone) add(text(K, ADV.gaz.phone, .8, .15, '#0c3a5e', `700 190px ${F}`), new THREE.PlaneGeometry(.8, .15), 0, .272, Z1 - .006, 0, PI); }
  // ---------- салон
  add(dark, box(1.7, .04, 1.6, .01), 0, .02, .9); add(dark, box(1.5, .34, 1.7), 0, -.16, 1.0); add(dark, box(1.2, .5, .4), 0, .1, 2.1); add(steel, box(.9, .02, .6, .005), 0, -.38, 2.3, -.12);
  const sal = salon('gazel', g, S0, [['z', rp([[-.02, .79, 0], [.815, .8, .05], [.725, 1.31, .09], [-.02, 1.36, 0]]), (p, n) => p.z > .9 && p.y > .62 && n.z > .25], ['x', rp([[1.49, .622, .04], [1.52, .67, .04], [1.0, 1.185, .06], [.3, 1.222, .06], [.285, .625, .04]]), sd], ['z', rp([[-.02, .69, 0], [.59, .69, .05], [.56, 1.17, .06], [-.02, 1.17, 0]]), (p, n) => n.z < -.3]], [[.46, .3, .7, .48, .62], [-.46, .3, .7, .48, .62]]), sw = sal.sw, drv = makeDriver(g, sw, [.46, .36, .68], .96, .19, .3, .0155); sal.seat();
  put(paint, S); detail('gazel', K, S); t.finish(g);
  // ---------- колёса: серебристая штамповка, сзади по два
  const mk = makeWheel(K, { sc: .36 / .43, wd: .82, txt: '185/75 R16C', rimC: '#dde0e2', style: 'steel', tread: 'road' }), hubG = mergeGeometries([cyl(.075, .05, 28, .06).rotateZ(-H).translate(.085, 0, 0), cyl(.04, .03, 20).rotateZ(-H).translate(.115, 0, 0)].map(q => q.toNonIndexed()));
  const hubM = K.dirty(new THREE.MeshStandardMaterial({ color: '#4a4e52', roughness: .5, metalness: .5 }), .8, true); let nth = 0; const mkw = () => { const w = mk(); w.add(new THREE.Mesh(hubG, hubM)); if (nth++ > 1) { const b = mk(); w.userData.dual = .085; w.children.forEach(c => { c.position.x = .085; }); b.children.slice(0, 3).forEach(c => { c.position.x = -.135; c.userData.keep = true; w.add(c); }); } return w; };
  const wh = t.wheels(g, mkw, 4, cyl(.14, .016, 30).rotateZ(H).translate(-.03, 0, 0)), axles = [0, 1].map(i => { const a = new THREE.Mesh(mergeGeometries([cyl(i ? .06 : .035, 1.4, 16).rotateZ(H), ...(i ? [new THREE.SphereGeometry(.17, 22, 14).scale(1, 1, .9)] : [])].map(q => q.toNonIndexed())), black); a.castShadow = true; g.add(a); return a; });
  const leaf = [0, 1].map(() => [0, 1, 2, 3].map(k => t.rod(g, .024 - (k > 1 ? .006 : 0), steel, .07))), shocks = [0, 1, 2, 3].map(() => [t.rod(g, .028, black), t.rod(g, .013, chrome)]), shaft = t.rod(g, .035, steel), tie = t.rod(g, .016, steel);
  const update = steer => { sw.rotation.z = -steer * 7; drv(sw.rotation.z); for (let i = 0; i < 4; i++) { const w = wh[i].position, q = i % 2 ? -1 : 1, f = i < 2 ? 1 : -1, lo = [q * .54, w.y - .02, w.z - f * .12], hi = [q * .5, .02, w.z - f * .2], mi = lo.map((a, k) => a + (hi[k] - a) * .45); t.span(shocks[i][0], mi, hi); t.span(shocks[i][1], lo, mi); if (i > 1) [[1, 0, .6], [-1, 0, .6], [1, -.035, .36], [-1, -.035, .36]].forEach(([d, e, l], k) => t.span(leaf[i - 2][k], [q * .5, w.y + .09 + e, w.z], [q * .5, w.y + .09 + (-.2 - w.y - .09) * l / .6 + e * .6, w.z + d * l])); }
    const a = (wh[2].position.y + wh[3].position.y) / 2; t.span(shaft, [0, a, AR + .12], [.05, -.26, .3]); t.span(tie, [.62, wh[0].position.y - .03, AF - .17], [-.62, wh[1].position.y - .03, AF - .17]); };
  return { spare: mk, update, group: g, wheels: wh, axles, springs: [], paint, lampR, lampW, revL, view: { D: 7.6, H: 3.3, menu: 7.2, ma: .62, my: .42, cab: [0, .98, 1.28], lamps: [.71, .28, 2.5], tail: [0, -.1, -3.7], ex: [-.7, -.28, -2.2], hook: [0, -.2, 2.7], beam: 1 } };
}
