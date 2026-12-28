// Lada Niva Legend, трёхдверная, постоянный полный привод: 3740 × 1680 × 1640, база 2200. По фото заказчика (бордовая и оранжевая машины).
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/addons/utils/BufferGeometryUtils.js';
import { makeDriver } from './driver.js?v=54';
import { kit, makeWheel } from './carmodel.js?v=54';
import { tools } from './vehicles.js?v=54';
import { detail } from './detail.js?v=54';
import { Shell, rp, circ, ring, strip } from './shell.js?v=54';
import { roofAd } from './ads.js?v=54';
import { text } from './gazel.js?v=54';
const PI = Math.PI, H = PI / 2, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, cl = (x, a, b) => Math.min(b, Math.max(a, x)), P = (s, x, y, z) => [s * x, y, z];
// овал с ладьёй: общий для Нивы и Весты
export function boat(K, m, x, y, z, k = 1, back = 0) { const { add, tube } = K, d = back ? -1 : 1, e = new THREE.TorusGeometry(.05, .0055, 10, 44).scale(1.35, .82, 1); add(K.black, new THREE.CylinderGeometry(.05, .05, .008, 40).rotateX(H).scale(1.3 * k, .8 * k, 1), x, y, z); add(m, e.scale(k, k, k), x, y, z + d * .005);
  const L = [[-.036, .002], [-.02, -.022], [.018, -.022], [.036, -.004]], S = [[-.012, -.012], [-.002, .026], [.016, .02], [.024, .002], [.006, -.006]]; for (const Q of [L, S]) for (let i = 0; i < Q.length - 1; i++) tube(m, [x + d * Q[i][0] * k, y + Q[i][1] * k, z + d * .008], [x + d * Q[i + 1][0] * k, y + Q[i + 1][1] * k, z + d * .008], .0042 * k); }

export function buildNiva(color = '#5e0f1c') {
  const K = kit(color, 3, .85), { paint, black, rubber, steel, dark, glass, chrome, leather, plastic, dial, lampW, lampR, lampO, revL, lens, refl, add, box, cyl, both, tube } = K;
  paint.roughness = .34; paint.metalness = .12; paint.clearcoat = 1; paint.side = THREE.DoubleSide; paint.shadowSide = THREE.BackSide; leather.color.set('#2a2c2f');
  const M = (c, r, m = 0) => K.dirty(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, shadowSide: THREE.BackSide }));
  const sat = M('#1b1d1f', .58), bump = M('#26282b', .5), brite = M('#e4e8ea', .22, .55);
  const t = tools(K, [0, .4, -.4]), { mir, line } = t, g = new THREE.Group(), AF = 1.12, AR = -1.08, AY = -.3;
  // ---------- кузов: плоские борта, капот-«раковина», стоячая корма
  const S = new Shell({
    sil: [[1.45, -.24], [1.64, -.235], [1.685, -.21], [1.7, -.12], [1.71, .04], [1.712, .18], [1.706, .262], [1.68, .298], [1.62, .312], [1.4, .338], [1.1, .368], [.85, .392], [.72, .41], [.65, .45], [.52, .575], [.36, .735], [.22, .87], [.15, .925], [.06, .958], [-.12, .977], [-.45, .99], [-.8, .986], [-1.1, .968], [-1.28, .94], [-1.355, .905], [-1.41, .83], [-1.52, .63], [-1.62, .45], [-1.675, .35], [-1.7, .25], [-1.71, .1], [-1.712, -.05], [-1.705, -.17], [-1.67, -.235], [-1.45, -.245], [-1, -.25], [-.4, -.25], [.4, -.25], [1, -.25]],
    hw: (z, y) => .782 - Math.max(0, y - .37) * .2 - Math.max(0, y - .37) ** 2 * .1 + .012 * ss(-.2, .2, y) * ss(.4, .25, y) - Math.max(0, z - .9) ** 2 * .035 - Math.max(0, -1.1 - z) ** 2 * .06 - Math.max(0, .02 - y) ** 2 * .25,
    r: (z, y) => .035 + .055 * ss(.7, .95, y) + .012 * ss(.8, .3, z) * ss(.3, .5, y),
    mid: z => [cl(z, -1.35, 1.35), z > .75 ? .06 : z < -1.3 ? .1 : .4],
    warp: p => { const a2 = Math.min(1, Math.abs(p.x) / .78) ** 2; p.z -= a2 * (.028 * ss(1.5, 1.7, p.z) + .07 * ss(.05, .3, p.z) * ss(.8, .62, p.z) * ss(.42, .55, p.y) - .04 * ss(-1.3, -1.6, p.z)); p.y -= a2 * (.03 * ss(.85, .97, p.y) + .02 * ss(.8, 1, p.z) * ss(.25, .32, p.y));
      p.y += .012 * ss(.6, .5, Math.abs(p.x)) * ss(1.6, 1.4, p.z) * ss(.72, .95, p.z) * ss(.28, .32, p.y); return p; },
    n: 300, flat: 20, arc: 8, rings: 28 });
  const front = (p, n) => n.z > .3 && p.z > 1.45, back = (p, n) => n.z < -.2 && p.z < -1.2, sd = (p, n) => n.x > .4, put = (m, s, o) => add(m, s.geo(o));
  const gap = (ax, l, w = .009, when = sd) => put(dark, S.take(ax, strip(l, w), when), { off: -.004 });
  const roofS = new Shell({ tris: S.t.filter(q => q[0].p.y > .8 && q[0].n.y > .3) }), X0 = new Shell({ tris: S.t.filter(q => q[0].n.x > .3) }), X = (z, y, d = .78) => X0.at('x', z, y)?.p.x ?? d, F0 = new Shell({ tris: S.t.filter(q => q[0].p.z > 1.4 && q[0].n.z > .3) }), fz = (x, y) => F0.at('z', Math.abs(x) + .001, y)?.p.z ?? 1.69, B0 = new Shell({ tris: S.t.filter(q => q[0].p.z < -1.2 && q[0].n.z < -.1).map(q => q.map(v => ({ p: new THREE.Vector3(v.p.x, v.p.y, -v.p.z), n: v.n }))) }), bz = (x, y) => -(B0.at('z', Math.abs(x) + .001, y)?.p.z ?? 1.7);
  for (const [z, r] of [[AF, .415], [AR, .405]]) { S.take('x', circ(z, AY, r, 44)); S.take('x', [[z - r, AY], [z + r, AY], [z + r, -.7], [z - r, -.7]]); }
  // ---------- стёкла
  { const a = S.take('z', rp([[-.02, .455, 0], [.695, .46, .05], [.585, .885, .06], [-.02, .905, 0]]), (p, n) => p.z > 0 && p.y > .4 && n.z > .25), b = a.take('z', rp([[-.02, .488, 0], [.655, .492, .04], [.555, .86, .05], [-.02, .878, 0]])); put(rubber, a, { off: .006, skirt: .014 }); put(K.glassF, b, { off: -.004 }); }
  { const wd = (o, i) => { const a = S.take('x', rp(o), sd), b = a.take('x', rp(i)); put(rubber, a, { off: .005, skirt: .016 }); put(glass, b, { off: -.005 }); return b; };
    wd([[.47, .425, .03], [.44, .5, .03], [.1, .855, .05], [-.375, .885, .05], [-.395, .425, .05]], [[.435, .45, .02], [.415, .495, .03], [.09, .832, .045], [-.352, .86, .04], [-.37, .45, .04]]);
    wd([[-.485, .425, .05], [-.47, .888, .05], [-1.09, .862, .06], [-1.27, .5, .05], [-1.25, .425, .05]], [[-.51, .45, .04], [-.495, .863, .04], [-1.075, .838, .05], [-1.243, .5, .04], [-1.225, .45, .04]]); }
  { const a = S.take('z', rp([[-.02, .475, 0], [.615, .475, .06], [.545, .85, .06], [-.02, .862, 0]]), back), b = a.take('z', rp([[-.02, .503, 0], [.58, .503, .045], [.515, .824, .05], [-.02, .835, 0]])); put(rubber, a, { off: .006, skirt: .014 }); put(glass, b, { off: -.004 }); }
  // ---------- перед: чёрная рамка с круглыми фарами, решётка, «поворотники» над фарами
  const fr = S.take('z', rp([[-.02, .188, 0], [.7, .188, .035], [.708, -.045, .05], [-.02, -.045, 0]]), front), hole = fr.take('z', rp([[-.02, .165, 0], [.445, .165, .02], [.445, -.022, .02], [-.02, -.022, 0]]));
  put(bump, fr, { off: .012, skirt: .03 }); put(dark, hole, { off: -.05 });
  for (const y of [.135, .1, .065, .03, -.002]) add(sat, box(.89, .014, .03, .005), 0, y, fz(.2, y) - .004); for (const x of [-.3, -.15, 0, .15, .3]) add(sat, box(.012, .19, .02, .003), x, .07, fz(.2, .07) - .02); add(sat, box(.17, .11, .02, .02), 0, .07, fz(0, .07) - .002); boat(K, chrome, 0, .07, fz(0, .07) + .012, .95);
  mir(s => { t.lamp(s * .578, .072, fz(.578, .07) + .012, .083, bump);
    const z = fz(.56, .235) + .004; add(sat, box(.24, .088, .03, .012), s * .572, .238, z - .01, 0, s * .06); add(lampO, box(.125, .066, .03, .008), s * .625, .238, z - .002, 0, s * .06); add(refl, box(.085, .066, .026, .008), s * .512, .238, z - .002, 0, s * .06); add(lampW, box(.03, .02, .02, .004), s * .512, .238, z + .006);
    add(sat, box(.012, .042, .105, .008), s * (X(1.47, .2) + .004), .2, 1.47); add(lampO, box(.012, .032, .09, .006), s * (X(1.47, .2) + .009), .2, 1.47); });
  // бамперы: чёрный брус с угловыми накладками
  for (const f of [1, -1]) { const z = f > 0 ? 1.79 : -1.8, y = f > 0 ? -.125 : -.15; add(bump, box(1.36, .1, .07, .012), 0, y, z); add(brite, box(1.34, .012, .006, .002), 0, y + .03, z + f * .037); add(brite, box(1.34, .008, .006, .002), 0, y - .032, z + f * .037); add(sat, box(1.2, .03, .06, .01), 0, y - .05, z - f * .03);
    mir(s => { add(sat, box(.2, .125, .1, .028), s * .73, y, z - f * .012, 0, s * f * .16); add(sat, box(.05, .115, .2, .022), s * .815, y, z - f * .13); tube(sat, [s * .42, y, z - f * .03], [s * .42, y, z - f * .25], .022); }); }
  add(sat, box(1.3, .11, .02, .006), 0, -.215, 1.66, -.12);
  { const z = 1.79 + .042; add(M('#f0f1ee', .45), box(.42, .11, .012, .004), 0, -.13, z); add(text(K, 'NIVA', .17, .045, '#15181b', '900 italic 200px Arial,sans-serif', .4), new THREE.PlaneGeometry(.17, .045), 0, -.113, z + .008); add(text(K, 'LEGEND', .14, .02, '#15181b', '700 110px Arial,sans-serif', .4), new THREE.PlaneGeometry(.14, .02), 0, -.156, z + .008); }
  // ---------- швы, рёбра, арки, пороги
  gap('x', [[.525, .405], [.53, .02], [.5, -.14], [.44, -.195], [-.4, -.195], [-.435, -.15], [-.44, .4], [-.42, .91], [.1, .882], [.33, .665], [.49, .5], [.525, .405]]);
  gap('x', [[1.705, .272], [1.4, .282], [.9, .31], [.68, .345], [.625, .41]], .009); gap('z', [[-.01, .2], [.44, .2], [.445, .278], [.71, .278]], .007, front);
  put(paint, S.take('x', strip([[1.6, .175], [.8, .195], [-.3, .205], [-1.6, .19]], .022), sd), { off: .008, skirt: .012 });
  put(sat, S.take('x', [[AF - .4, -.6], [AR + .4, -.6], [AR + .4, -.185], [AF - .4, -.185]].map(([a, b]) => [a, b]), (p, n) => p.y < -.185), { off: .006, skirt: .012 });
  for (const [z, r] of [[AF, .41], [AR, .4]]) put(paint, S.take('x', ring(z, AY, r - .005, r + .055, .12, PI - .12, 36), sd), { off: .02, skirt: .05 });
  for (const x of [.3]) put(paint, S.take('y', strip([[x, .85], [x * 1.05, 1.62]], .02), (p, n) => p.y > .2 && p.y < .45 && n.y > .5), { off: .005, skirt: .008 });
  add(sat, box(.9, .012, .1, .004), 0, .407, .78, .1); for (let i = -4; i <= 4; i++) add(dark, box(.06, .006, .07, .002), i * .09, .415, .78, .1);
  mir(s => { // водосток, ручка, зеркало, прорези вентиляции, брызговики
    line(rubber, [[.03, .918], [-.4, .928], [-1.0, .91], [-1.24, .885], [-1.38, .72], [-1.56, .4]].map(([z, y]) => P(s, X(z, y, .66) + .004, y, z)), .009);
    { const x = X(-.33, .3); add(sat, box(.012, .055, .15, .014), s * (x + .002), .31, -.31); add(black, box(.02, .024, .12, .01), s * (x + .016), .317, -.31); }
    line(black, [P(s, X(.36, .46) - .01, .47, .36), P(s, .84, .5, .35)], .024); add(black, box(.19, .135, .1, .035), s * .91, .53, .35, 0, s * .1); add(refl, box(.16, .105, .008, .003), s * .905, .53, .297, 0, s * .1); add(black, box(.02, .09, .12, .01), s * (X(.36, .47) + .002), .47, .36);
    for (const [z, y] of [[-1.235, .775], [-1.275, .7], [-1.315, .625]]) add(dark, box(.012, .062, .03, .01), s * (X(z, y) + .002), y, z, .46);
    add(rubber, box(.22, .26, .012, .004), s * .69, -.42, AF - .43, .06); add(rubber, box(.22, .26, .012, .004), s * .69, -.42, AR - .43, .05);
    for (const z of [AF, AR]) add(dark, new THREE.CylinderGeometry(.42, .42, .34, 30, 1, true, H, PI).rotateX(H), s * .6, AY, z, 0, H); });
  gap('x', rp([[-.6, .13, .02], [-.6, -.0, .02], [-.72, -.0, .02], [-.72, .13, .02]]).concat([[-.6, .12]]), .006);
  // ---------- корма: высокие фонари, дверь с окном и дворником
  gap('z', [[.605, -.12], [.615, .33], [.655, .46], [.575, .885], [0, .902]], .009, back); gap('z', [[0, -.12], [.605, -.12]], .009, back);
  mir(s => { const z = y => bz(.69, y) - .012, x = .688; add(sat, box(.125, .325, .04, .012), s * x, .055, z(.05) + .016); for (const [m, y, h] of [[lampO, .165, .09], [revL, .083, .06], [lampR, -.02, .13]]) add(m, box(.1, h, .03, .006), s * x, y, z(y)); add(lampR, box(.022, .3, .05, .006), s * .747, .055, z(.05) + .014); add(paint, box(.06, .05, .1, .014), s * .36, .925, -1.32, -.6); });
  { const z = bz(.1, .27); add(bump, box(.42, .042, .035, .01), 0, .285, z - .014); add(sat, box(.52, .135, .01, .004), 0, .17, bz(.1, .17) - .002); t.plate('А029ГА 29', 0, .17, bz(.1, .17) - .012, .48); add(black, box(.12, .025, .02, .008), 0, .05, bz(.05, .05) - .01);
    for (const [i, c] of [...'LADA'].entries()) { const m = text(K, c, .042, .042, '#e9edef', '900 700px Arial,sans-serif', .5); add(m, new THREE.PlaneGeometry(.062, .056), (1.5 - i) * .1, .388, bz(.05, .385) - .008, .0, PI); } add(text(K, '4x4', .075, .03, '#e9edef', '900 italic 340px Arial,sans-serif', .5), new THREE.PlaneGeometry(.075, .03), .5, .2, bz(.5, .2) - .008, 0, PI);
    const w0 = [-.02, .43, bz(.02, .43) - .02], w1 = [-.26, .62, bz(.2, .62) - .014]; tube(black, w0, w1, .008); tube(rubber, [-.13, .5, bz(.13, .5) - .018], [-.4, .73, bz(.4, .73) - .014], .006); }
  // дворники, антенна
  { for (const x0 of [.42, -.12]) { const Q = u => { const x = x0 - u * .42, y = .47 + u * .05; return [x, y, .645 - (y - .45) * 1.04 - (x / .78) ** 2 * .06 + .018]; }; tube(black, [x0 + .02, .43, .69], Q(.3), .009); tube(black, Q(.3), Q(.55), .007); tube(rubber, Q(0), Q(1), .007); } }
  tube(black, [.12, .955, .1], [.1, 1.2, -.16], .0035); add(black, cyl(.014, .03, 12), .12, .955, .1);
  roofAd(K, roofS, { kind: 'tyres', w: 1.06, z0: -1.2, z1: -.08, ink: '#ffffff', accent: '#ffd21f' });
  // ---------- низ, салон
  add(sat, box(1.3, .05, 2.6, .01), 0, -.27, -.05); add(sat, box(1.1, .3, .5, .03), 0, -.1, 1.25); add(steel, box(.8, .02, .5, .005), 0, -.32, 1.25, -.12); tube(steel, [-.2, -.33, .5], [-.35, -.33, -1.2], .024); add(sat, cyl(.08, .5, 18).rotateX(H), -.4, -.32, -1.35); tube(steel, [-.42, -.3, -1.5], [-.44, -.27, -1.86], .022);
  add(dark, box(1.36, .03, 2.1, .01), 0, -.13, -.55); add(plastic, box(1.36, .05, .34, .02), 0, .37, .5); add(plastic, box(1.36, .2, .26, .05), 0, .29, .4); add(plastic, box(.4, .1, .16, .03), .33, .42, .36); add(dial, box(.28, .07, .01, .003), .33, .42, .278); add(plastic, box(.26, .24, .28, .03), 0, .1, .28); tube(black, [0, .0, .02], [0, .2, -.02], .011); add(black, new THREE.SphereGeometry(.024, 14, 10), 0, .21, -.02);
  for (const x of [.34, -.34]) { add(leather, box(.45, .13, .46, .05), x, .04, -.12); add(leather, box(.44, .52, .12, .05), x, .34, -.38, -.16); add(leather, box(.25, .14, .08, .04), x, .665, -.44); } add(leather, box(1.16, .12, .42, .05), 0, .04, -.85); add(leather, box(1.16, .46, .12, .05), 0, .3, -1.08, -.16); add(plastic, box(1.2, .02, .35, .006), 0, .42, -1.32); add(plastic, box(.2, .055, .025, .01), 0, .8, .2);
  const sw = t.steerW(g, .34, .4, .2, .185, .35), drv = makeDriver(g, sw, [.34, .1, -.14], .9, .185, .3);
  put(paint, S); detail('niva', K, S); t.finish(g);
  // ---------- колёса: 185/75 R16, литые диски из пяти спиц
  const wh = t.wheels(g, makeWheel(K, { sc: .35 / .43, wd: .82, txt: '185/75 R16', rimC: '#a9adb1', style: 'legend', tread: 'road' }), 4, cyl(.13, .014, 30).rotateZ(H).translate(-.03, 0, 0)), axles = [0, 1].map(i => { const a = new THREE.Mesh(mergeGeometries([cyl(i ? .045 : .024, 1.24, 14).rotateZ(H), new THREE.SphereGeometry(i ? .12 : .09, 20, 12)].map(q => q.toNonIndexed())), black); a.castShadow = true; g.add(a); return a; });
  const spr = [0, 1, 2, 3].map(() => t.rod(g, .026, black)), rod = [0, 1, 2, 3].map(() => t.rod(g, .012, chrome)), shaft = [t.rod(g, .026, steel), t.rod(g, .024, steel)], coils = [0, 1, 2, 3].map(() => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => new THREE.Vector3(Math.cos(i / 72 * PI * 11) * .062, i / 72 - .5, Math.sin(i / 72 * PI * 11) * .062))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 150, .009, 6), black); m.castShadow = true; g.add(m); return m; });
  const update = steer => { sw.rotation.z = -steer * 7; drv(sw.rotation.z); for (let i = 0; i < 4; i++) { const w = wh[i].position, q = i % 2 ? -1 : 1, lo = [q * .5, w.y - .04, w.z - .09], hi = [q * .45, .1, w.z - .13], mi = lo.map((a, k) => a + (hi[k] - a) * .45); t.span(spr[i], mi, hi); t.span(rod[i], lo, mi); const a = w.y + .02, b = .04; coils[i].position.set(q * .46, (a + b) / 2, w.z + .03); coils[i].scale.y = Math.max(.05, b - a); }
    t.span(shaft[0], [0, (wh[0].position.y + wh[1].position.y) / 2, AF - .08], [0, -.26, .3]); t.span(shaft[1], [0, (wh[2].position.y + wh[3].position.y) / 2, AR + .1], [0, -.26, -.2]); };
  return { update, group: g, wheels: wh, axles, springs: [], paint, lampR, lampW, revL, view: { D: 5.5, H: 2.15, menu: 5.2, ma: .62, my: .22, cab: [0, .56, .42], lamps: [.578, .072, 1.72], tail: [0, 0, -2.4], ex: [-.44, -.27, -1.9], hook: [0, -.15, 1.88], beam: .9 } };
}
