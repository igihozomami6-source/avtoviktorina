// Lada Vesta SW Cross, передний привод: 4424 × 1785 × 1537, база 2635. По фото заказчика (серо-голубая, чёрная крыша, диски R17).
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/addons/utils/BufferGeometryUtils.js';
import { makeDriver } from './driver.js?v=55';
import { kit, makeWheel } from './carmodel.js?v=55';
import { tools } from './vehicles.js?v=55';
import { detail } from './detail.js?v=55';
import { Shell, rp, circ, ring, strip } from './shell.js?v=55';
import { roofAd } from './ads.js?v=55';
import { text } from './gazel.js?v=55';
import { boat } from './niva.js?v=55';
const PI = Math.PI, H = PI / 2, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, cl = (x, a, b) => Math.min(b, Math.max(a, x)), P = (s, x, y, z) => [s * x, y, z];

export function buildVesta(color = '#6a7486') {
  const K = kit(color, 3, .85), { paint, black, rubber, steel, dark, glass, chrome, leather, plastic, dial, lampW, lampR, lampO, revL, lens, refl, add, box, cyl, both, tube } = K;
  paint.roughness = .3; paint.metalness = .35; paint.clearcoat = 1; paint.side = THREE.DoubleSide; paint.shadowSide = THREE.BackSide; leather.color.set('#26282b');
  const M = (c, r, m = 0) => K.dirty(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, shadowSide: THREE.BackSide }));
  const sat = M('#1c1e20', .62), brite = M('#d3d7da', .3, .5), gloss = K.dirty(new THREE.MeshPhysicalMaterial({ color: '#08090a', roughness: .2, clearcoat: 1, side: THREE.DoubleSide, shadowSide: THREE.BackSide })), redD = M('#5e0a0d', .2);
  const t = tools(K, [0, .3, -.2]), { mir, line } = t, g = new THREE.Group(), AF = 1.24, AR = -1.395, AY = -.26;
  // выштамповки в форме буквы X на дверях
  const dent = (z, y) => { let d = 0; for (const [z0, y0, dir, sl, L] of [[.16, .19, 1, .02, .8], [-1.02, .06, -1, .34, .62], [-.62, .2, 1, -.42, .5]]) { const u = (z - z0) * dir; if (u <= 0 || u >= L) continue; const w = .012 + .16 * u, k = Math.abs(y - y0 - sl * u); d = Math.max(d, .013 * ss(w, w * .5, k) * ss(0, .16, u) * ss(L, L * .55, u)); } return d; };
  const S = new Shell({
    sil: [[1.85, -.335], [1.99, -.325], [2.06, -.29], [2.09, -.2], [2.104, -.07], [2.104, .05], [2.09, .14], [2.055, .195], [1.98, .232], [1.8, .287], [1.5, .352], [1.28, .397], [1.13, .43], [1.03, .468], [.85, .566], [.6, .703], [.38, .806], [.2, .868], [0, .905], [-.3, .924], [-.7, .918], [-1.2, .886], [-1.62, .84], [-1.88, .802], [-1.975, .77], [-2.03, .69], [-2.12, .53], [-2.185, .425], [-2.24, .345], [-2.265, .2], [-2.272, .04], [-2.31, -.03], [-2.32, -.13], [-2.3, -.245], [-2.24, -.31], [-2.1, -.335], [-1.6, -.34], [-.8, -.34], [0, -.34], [.8, -.34], [1.4, -.34]],
    hw: (z, y) => .882 - Math.max(0, y - .36) * .5 - .02 * ss(.3, .42, y) - Math.max(0, z - 1.25) ** 2 * .13 - Math.max(0, -1.45 - z) ** 2 * .1 - Math.max(0, .0 - y) ** 2 * .18 - dent(z, y),
    r: (z, y) => .05 + .07 * ss(.5, .8, y) + .06 * ss(1.4, 2, z) * ss(-.3, .1, y) + .05 * ss(-1.8, -2.2, z) * ss(.5, .2, y),
    mid: z => [cl(z, -1.5, 1.35), z > 1.2 ? .02 : z < -1.5 ? .1 : .3],
    warp: p => { const a2 = Math.min(1, Math.abs(p.x) / .87) ** 2; p.z -= a2 * (.3 * ss(1.55, 2.08, p.z) + .2 * ss(.3, 1.0, p.z) * ss(1.25, 1.05, p.z) * ss(.4, .55, p.y) - .15 * ss(-1.6, -2.2, p.z)); p.y -= a2 * (.05 * ss(.8, .92, p.y) + .06 * ss(1.0, 1.4, p.z) * ss(.15, .3, p.y));
      p.y += .014 * ss(.62, .5, Math.abs(p.x)) * ss(2.02, 1.8, p.z) * ss(.95, 1.2, p.z) * ss(.18, .26, p.y); return p; },
    n: 320, flat: 20, arc: 10, rings: 40 });
  const front = (p, n) => n.z > .15 && p.z > 1.5, back = (p, n) => n.z < -.12 && p.z < -1.5, sd = (p, n) => n.x > .4, put = (m, s, o) => add(m, s.geo(o));
  const gap = (ax, l, w = .009, when = sd) => put(dark, S.take(ax, strip(l, w), when), { off: -.004 });
  const only = f => new Shell({ tris: S.t.filter(f) }), roofS = only(q => q[0].p.y > .7 && q[0].n.y > .3), X0 = only(q => q[0].n.x > .3), X = (z, y, d = .86) => X0.at('x', z, y)?.p.x ?? d, F0 = only(q => q[0].p.z > 1.4 && q[0].n.z > .12), fz = (x, y) => F0.at('z', Math.abs(x) + .001, y)?.p.z ?? 1.95, B0 = new Shell({ tris: S.t.filter(q => q[0].p.z < -1.6 && q[0].n.z < -.1).map(q => q.map(v => ({ p: new THREE.Vector3(v.p.x, v.p.y, -v.p.z), n: v.n }))) }), bz = (x, y) => -(B0.at('z', Math.abs(x) + .001, y)?.p.z ?? 2.1);
  for (const [z, r] of [[AF, .37], [AR, .37]]) { S.take('x', circ(z, AY, r, 48)); S.take('x', [[z - r, AY], [z + r, AY], [z + r, -.7], [z - r, -.7]]); }
  // ---------- стёкла: общий чёрный контур, внутри три боковых стекла
  { const a = S.take('z', rp([[-.02, .455, 0], [.75, .43, .05], [.6, .81, .08], [-.02, .858, 0]]), (p, n) => p.z > 0 && p.y > .4 && n.z > .2), b = a.take('z', rp([[-.02, .49, 0], [.7, .468, .04], [.565, .785, .07], [-.02, .828, 0]])); put(gloss, a, { off: .002 }); put(K.glassF, b, { off: -.004 }); }
  { const a = S.take('x', rp([[.86, .4, .03], [.8, .46, .05], [.24, .775, .1], [-.2, .832, .1], [-.95, .815, .15], [-1.45, .748, .1], [-1.92, .53, .05], [-1.9, .492, .05], [-1.1, .435, .1]]), sd); const G = [[[.55, .43, .02], [.6, .54, .02], [.23, .742, .06], [-.195, .795, .04], [-.205, .43, .03]], [[-.29, .432, .03], [-.28, .8, .04], [-.94, .78, .05], [-1.08, .47, .04], [-1.06, .458, .03]], [[-1.17, .47, .03], [-1.03, .77, .04], [-1.42, .72, .08], [-1.85, .525, .03], [-1.83, .508, .03]], [[.8, .425, .01], [.64, .515, .01], [.6, .425, .01]]].map(q => a.take('x', rp(q))); put(gloss, a, { off: .004, skirt: .014 }); G.forEach(q => put(glass, q, { off: -.003 })); }
  { const a = S.take('z', rp([[-.02, .445, 0], [.66, .455, .05], [.555, .715, .06], [-.02, .735, 0]]), back); put(glass, a.take('z', rp([[-.02, .465, 0], [.625, .473, .04], [.53, .705, .05], [-.02, .725, 0]])), { off: -.003 }); put(gloss, a, { off: .003 }); }
  put(gloss, S.take('y', rp([[-.02, .16, 0], [.52, .1, .06], [.53, -1.55, .05], [-.02, -1.62, 0]]), (p, n) => p.y > .75 && n.y > .3), { off: .002 }); // чёрная крыша
  // ---------- перед
  const LD = p => [p.x * .75 - p.z * .66, p.y], F = (x, y) => LD({ x, y, z: fz(x, y) });
  const lq = rp([[...F(.47, .12), .02], [...F(.49, .185), .02], [...F(.68, .225), .05], [...F(.835, .262), .02], [...F(.835, .19), .03], [...F(.7, .115), .04], [...F(.56, .092), .03]]), lamp = S.take(LD, lq, (p, n) => p.z > 1.5);
  const xl = [[.8, .085], [.62, .05], [.415, -.03], [.47, -.115], [.56, -.15], [.76, -.15]], xf = S.take('z', strip(xl, .024), front);
  const grl = S.take('z', rp([[-.02, .182, 0], [.455, .172, .02], [.45, .09, .03], [.375, -.03, .03], [.44, -.13, .03], [.44, -.2, .02], [-.02, -.2, 0]]), front);
  const pocket = S.take('z', rp([[.55, -.02, .02], [.79, .015, .03], [.79, -.115, .02], [.6, -.115, .04]]), front);
  const low = S.take('z', [[-.02, -.5], [.95, -.5], [.95, -.18], [.5, -.18], [.44, -.2], [-.02, -.2]], front), trim = low.take('z', strip([[-.02, -.232], [.4, -.232], [.5, -.283], [.74, -.275]], .036)), mouth = low.take('z', rp([[-.02, -.258, 0], [.36, -.258, .02], [.4, -.3, .02], [-.02, -.305, 0]]));
  put(brite, xf, { off: .014, skirt: .03 }); put(dark, grl, { off: -.05 }); put(gloss, pocket, { off: -.035 }); put(sat, low, { off: .008, skirt: .014 }); put(brite, trim, { off: .02, skirt: .03 }); put(dark, mouth, { off: -.03 });
  { const e = rp([[.455, .172, .02], [.45, .09, .03], [.375, -.03, .03], [.44, -.13, .03], [.44, -.2, .02]]); mir(s => line(gloss, e.map(([x, y]) => P(s, x, y, fz(x, y))), .01)); line(gloss, [-8, -6, -4, -2, 0, 2, 4, 6, 8].map(i => [i * .056, .176, fz(i * .056, .176)]), .009);
    // соты
    const hx = new THREE.TorusGeometry(.036, .0048, 5, 6).rotateZ(PI / 6).scale(1.25, .72, 1); for (let j = 0; j < 9; j++) for (let i = -7; i <= 7; i++) { const x = (i + (j % 2 ? .5 : 0)) * .078, y = .15 - j * .039, w = y > .06 ? .43 : y > -.03 ? .36 + (y + .03) * .7 : .36 + (-.03 - y) * .5; if (Math.abs(x) > w - .03) continue; add(gloss, hx.clone(), x, y, fz(x, y) - .018, 0, 0, 0); } }
  boat(K, chrome, 0, .1, fz(0, .1) + .012, 1.55);
  const sign = (y, z, ry) => { const d = ry ? -1 : 1; add(M('#eef0ee', .45), box(.46, .112, .01, .004), 0, y, z); add(text(K, 'VESTA SW', .34, .052, '#14171a', '900 italic 150px Arial,sans-serif', .4), new THREE.PlaneGeometry(.34, .052), 0, y + .016, z + d * .007, 0, ry); add(text(K, 'CROSS', .16, .024, '#14171a', '700 120px Arial,sans-serif', .4), new THREE.PlaneGeometry(.16, .024), 0, y - .032, z + d * .007, 0, ry); };
  sign(-.035, fz(.1, -.03) + .014, 0);
  put(gloss, lamp, { off: -.06 }); put(lens, lamp, { off: .003 }); put(dark, lamp.take(LD, strip([...lq, lq[0]], .01)), { off: .002, skirt: .06 });
  mir(s => { const seg = (m, a, r, o = -.012) => { for (let i = 0; i < a.length - 1; i++) for (let k = 0; k < 4; k++) { const q = u => [a[i][0] + (a[i + 1][0] - a[i][0]) * u, a[i][1] + (a[i + 1][1] - a[i][1]) * u], A = q(k / 4), B = q((k + 1) / 4); tube(m, P(s, A[0], A[1], fz(...A) + o), P(s, B[0], B[1], fz(...B) + o), r); } };
    seg(lampW, [[.505, .172], [.68, .207], [.82, .24]], .0055); seg(chrome, [[.53, .108], [.7, .132], [.82, .195]], .006); for (const [x, y] of [[.58, .15], [.65, .16], [.72, .172]]) { const z = fz(x, y) - .03; add(refl, box(.055, .042, .03, .008), s * x, y, z, 0, s * .5); add(lampW, new THREE.SphereGeometry(.013, 12, 8), s * x, y, z + .016); }
    add(lampW, box(.05, .034, .02, .006), s * .66, -.055, fz(.66, -.055) - .012, 0, s * .4); for (const y of [-.02, -.09]) seg(gloss, [[.62, y - .004], [.77, y + .012]], .006, -.006); });
  // ---------- пластик понизу: арки, пороги, нижняя часть дверей
  put(sat, S.take('x', [[AF - .3, -.6], [AR + .3, -.6], [AR + .3, -.2], [AF - .3, -.2]], (p, n) => n.x > .1 || p.y < -.3), { off: .009, skirt: .014 }); put(brite, X0sil(), { off: .012, skirt: .012 });
  function X0sil() { return S.take('x', strip([[.74, -.188], [-.93, -.188]], .012), sd); }
  for (const z of [AF, AR]) put(sat, S.take('x', ring(z, AY, .362, .435, -.32, PI + .32, 44), (p, n) => n.x > .12), { off: .013, skirt: .045 });
  put(sat, S.take('x', [[AF + .3, -.6], [2.2, -.6], [2.2, -.19], [AF + .3, -.17]], (p, n) => p.z < 1.95 && n.x > .1), { off: .008 });
  // ---------- швы и двери
  gap('x', [[.795, .4], [.8, .15], [.76, -.05], [.7, -.18]]); gap('x', [[-.245, .44], [-.25, -.18]]); gap('x', [[-1.12, .44], [-1.12, .28], [-1.05, .1], [-.98, -.02], [-.95, -.18]]);
  gap('y', [[0, 2.02], [.3, 1.985], [.52, 1.9], [.7, 1.7], [.75, 1.5], [.77, 1.15]], .009, (p, n) => p.y > .16 && n.y > .1); gap('z', [[.72, .06], [.84, .1]], .008, front);
  for (const x of [.36]) put(paint, S.take('y', strip([[x + .1, 1.15], [x, 1.85]], .022), (p, n) => p.y > .2 && p.y < .46), { off: .005, skirt: .009 });
  put(dark, S.take('x', rp([[-1.42, .34, .03], [-1.42, .2, .03], [-1.56, .2, .03], [-1.56, .34, .03]]).map((a, i, l) => strip([a, l[(i + 1) % l.length]], .006)[0]), sd), { off: -.003 });
  mir(s => { for (const [z, y] of [[-.1, .3], [-.92, .33]]) { const x = X(z, y); add(dark, box(.01, .05, .12, .012), s * (x + .001), y, z); add(paint, box(.022, .026, .17, .011), s * (x + .022), y + .004, z); }
    line(black, [P(s, X(.62, .43) - .01, .435, .62), P(s, .92, .47, .6)], .022); add(gloss, box(.2, .125, .11, .042), s * .98, .515, .6, 0, s * .16); add(refl, box(.165, .1, .008, .003), s * .975, .515, .543, 0, s * .16); add(lampO, box(.12, .012, .01, .004), s * .985, .53, .652, 0, s * .16); add(brite, box(.13, .01, .008, .003), s * .985, .518, .654, 0, s * .16);
    const Q = [.28, .1, -.2, -.6, -1, -1.4, -1.65, -1.8].map((z, i) => { const x = .585 - Math.max(0, -z - 1) * .03, y = (roofS.at('y', x, z)?.p.y ?? .84); return P(s, x, y + (i === 0 || i === 7 ? -.004 : .042), z); }); line(brite, Q, .014); for (const i of [1, 3, 5]) add(sat, box(.025, .045, .07, .006), Q[i][0], Q[i][1] - .024, Q[i][2]);
    for (const z of [AF, AR]) add(dark, new THREE.CylinderGeometry(.375, .375, .34, 30, 1, true, H, PI).rotateX(H), s * .66, AY, z, 0, H); add(rubber, box(.2, .15, .01, .004), s * .74, -.36, AR - .385, .06); add(rubber, box(.2, .15, .01, .004), s * .74, -.36, AF - .385, .06); });
  // ---------- корма
  { const RD = p => [p.x * .75 + p.z * .66, p.y], Rb = (x, y) => RD({ x, y, z: bz(x, y) }), Rs = (z, y) => RD({ x: X(z, y), y, z }), q = rp([[...Rb(.41, .3), .02], [...Rb(.43, .2), .02], [...Rb(.7, .135), .04], [...Rs(-2.0, .155), .03], [...Rs(-1.86, .29), .02], [...Rs(-2.02, .325), .05], [...Rb(.66, .325), .04]]), l = S.take(RD, q, (p, n) => p.z < -1.7);
    const bar = l.take(RD, strip([[...Rb(.45, .285)], [...Rb(.7, .3)], [...Rs(-1.98, .295)]], .022)), bar2 = l.take(RD, strip([[...Rb(.45, .285)], [...Rb(.47, .22)], [...Rb(.7, .165)], [...Rs(-2.02, .175)]], .02)), wh2 = l.take(RD, rp([[...Rb(.54, .262), .01], [...Rb(.54, .225), .01], [...Rb(.7, .195), .01], [...Rb(.7, .268), .01]])); put(redD, l, { off: -.004 }); put(lampR, bar, { off: .002 }); put(lampR, bar2, { off: .002 }); put(revL, wh2, { off: -.002 }); }
  gap('z', [[0, .755], [.56, .735], [.68, .46], [.64, .34], [.56, .13], [.52, .02], [0, .0]], .009, back);
  { for (const [i, c] of [...'LADA'].entries()) add(text(K, c, .05, .05, '#e9edef', '900 700px Arial,sans-serif', .5), new THREE.PlaneGeometry(.056, .05), (1.5 - i) * .115, .365, bz(.05, .365) - .008, .25, PI); sign(.2, bz(.1, .2) - .012, PI);
    const bp = S.take('z', [[-.02, -.5], [1, -.5], [1, -.055], [-.02, -.055]], back); const dif = bp.take('z', rp([[-.02, -.115, 0], [.5, -.115, .03], [.62, -.095, .03], [.78, -.12, .04], [.7, -.27, .03], [-.02, -.27, 0]])), ex = dif.take('z', rp([[.42, -.15, .02], [.62, -.135, .02], [.7, -.155, .02], [.66, -.225, .02], [.46, -.22, .02]])); const lit = dif.take('z', rp([[-.02, -.145, 0], [.13, -.145, .01], [.12, -.175, .01], [-.02, -.175, 0]]));
    put(sat, bp, { off: .008, skirt: .014 }); put(brite, dif, { off: .014, skirt: .02 }); put(dark, ex, { off: -.02, skirt: .02 }); put(lampR, lit, { off: .01 }); mir(s => { const e = rp([[.42, -.15, .02], [.62, -.135, .02], [.7, -.155, .02], [.66, -.225, .02], [.46, -.22, .02]]).map(([x, y]) => P(s, x, y, bz(x, y) - .016)); line(chrome, [...e, e[0]], .007); });
    put(sat, S.take('x', [[AR - .3, -.6], [-2.4, -.6], [-2.4, -.055], [-2.05, -.06], [AR - .3, -.17]], (p, n) => n.x > .1), { off: .008 });
    // спойлер, плавник антенны, дворник
    { const N = 10, pos = [], ix = []; for (let i = 0; i <= N; i++) { const x = .57 * (i / N * 2 - 1), a = Math.abs(x), y0 = (roofS.at('y', a + .002, -1.86)?.p.y ?? .77) + .004, ze = -2.065 + a * a * .22; pos.push(x, y0, -1.86, x, y0 - .028, ze, x, y0 - .05, ze + .004, x, y0 - .05, -1.95); if (i < N) for (let k = 0; k < 3; k++) { const p = i * 4 + k, q = p + 4; ix.push(p, q, p + 1, q, q + 1, p + 1); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); b.setIndex(ix); b.computeVertexNormals(); add(gloss, b); } add(lampR, box(.22, .014, .012, .004), 0, .742, -2.052);
    add(brite, new THREE.SphereGeometry(.05, 18, 10, 0, 6.3, 0, H).scale(.42, 1.1, 1.25), 0, .815, -1.72, .1); add(sat, box(.1, .03, .03, .01), 0, .462, bz(.05, .462) - .014); tube(rubber, [.02, .47, bz(.02, .47) - .02], [-.36, .53, bz(.36, .53) - .012], .008); }
  for (const x0 of [.52, -.1]) { const Q = u => { const x = x0 - u * .5, y = .475 + u * .03; return [x, y, 1.035 - (y - .47) * 1.7 - (x / .87) ** 2 * .2 + .016]; }; tube(black, [x0 + .02, .43, 1.06 - x0 * x0 * .2], Q(.4), .009); tube(rubber, Q(0), Q(.5), .007); tube(rubber, Q(.5), Q(1), .007); }
  roofAd(K, roofS, { kind: 'tyres', w: .98, z0: -1.45, z1: .02, ink: '#ffffff', accent: '#ffd21f' });
  // ---------- низ и салон
  add(sat, box(1.5, .04, 3.4, .01), 0, -.335, -.1); add(sat, box(1.2, .3, .55, .04), 0, -.12, 1.4); tube(steel, [-.25, -.36, .7], [-.3, -.36, -1.5], .024); add(sat, cyl(.08, .5, 18).rotateZ(H), .1, -.29, -2.0);
  add(dark, box(1.5, .03, 2.9, .01), 0, -.2, -.6); add(plastic, box(1.46, .05, .55, .02), 0, .385, .82); add(plastic, box(1.46, .22, .3, .07), 0, .3, .62); add(plastic, box(.4, .1, .18, .035), .37, .42, .56); add(dial, box(.28, .07, .01, .003), .37, .425, .468); add(black, box(.26, .16, .025, .01), 0, .39, .5); add(dial, box(.22, .12, .006, .003), 0, .39, .486); add(plastic, box(.26, .28, .9, .04), 0, -.03, .1); add(black, new THREE.SphereGeometry(.026, 14, 10), 0, .17, .22);
  for (const x of [.38, -.38]) { add(leather, box(.5, .14, .5, .06), x, -.01, .0); add(leather, box(.48, .58, .13, .06), x, .3, -.3, -.2); add(leather, box(.26, .15, .09, .04), x, .65, -.4); } add(leather, box(1.3, .13, .48, .06), 0, .0, -.95); add(leather, box(1.3, .54, .13, .06), 0, .28, -1.22, -.2); add(plastic, box(1.2, .02, .6, .006), 0, .4, -1.65); add(plastic, box(.22, .06, .03, .012), 0, .745, .42);
  const sw = t.steerW(g, .38, .38, .4, .18, .4), drv = makeDriver(g, sw, [.38, .06, -.02], .92, .18, .3);
  put(paint, S); detail('vesta', K, S); t.finish(g);
  // ---------- колёса: 205/50 R17
  const wh = t.wheels(g, makeWheel(K, { sc: .32 / .43, wd: .8, txt: '205/50 R17', rimC: '#111315', style: 'cross', tread: 'road', low: true }), 4, cyl(.15, .014, 32).rotateZ(H).translate(-.02, 0, 0)), axles = [0, 1].map(i => { const a = new THREE.Mesh(cyl(i ? .035 : .018, 1.3, 14).rotateZ(H), black); a.castShadow = true; g.add(a); return a; }), sh = [0, 1, 2, 3].map(() => [t.rod(g, .03, black), t.rod(g, .013, chrome)]), arm = [0, 1].map(() => t.rod(g, .02, black));
  const update = steer => { sw.rotation.z = -steer * 7; drv(sw.rotation.z); for (let i = 0; i < 4; i++) { const w = wh[i].position, q = i % 2 ? -1 : 1, lo = [q * .56, w.y, w.z - .03], hi = [q * .52, .16, w.z - .08], mi = lo.map((a, k) => a + (hi[k] - a) * .45); t.span(sh[i][0], mi, hi); t.span(sh[i][1], lo, mi); if (i < 2) t.span(arm[i], [q * .6, w.y - .1, w.z], [q * .25, -.3, w.z - .1]); } };
  return { update, group: g, wheels: wh, axles, springs: [], paint, lampR, lampW, revL, view: { D: 5.9, H: 2.05, menu: 5.7, ma: .62, my: .2, cab: [0, .56, .7], lamps: [.65, .16, 2.0], tail: [0, 0, -2.9], ex: [-.3, -.33, -2.3], hook: [0, -.1, 2.2], beam: .9 } };
}
