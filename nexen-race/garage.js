// Гараж: магазин за игровые монеты (цвет, шины, диски, мотор, подвеска) и полный ремонт.
// Монеты, покупки и что стоит на машине хранит сервер (turnir.shop). Цены проверяет он же по файлу ceny.json:
// меняете цену здесь, поменяйте и там (node tools не нужен, ключи «машина:часть:id», цвета «paint:id»).
import * as THREE from './lib/three.module.js';
import { kit, makeWheel } from './carmodel.js?v=95';
import { VEH } from './vehicles.js?v=95';
import * as base from './stock.js?v=95';
import { topOf } from './physics.js?v=95';
import { turnir } from './turnir/turnir.js?v=95';

const PAINT = [
  { id: 'stock', n: 'Заводской', p: 0 },
  { id: 'red', n: 'Красный', c: '#c8371c', p: 0 }, { id: 'yellow', n: 'Жёлтый', c: '#d99a1c', p: 0 }, { id: 'green', n: 'Зелёный', c: '#4a5a35', p: 0 }, { id: 'blue', n: 'Синий', c: '#2f5f8a', p: 0 },
  { id: 'white', n: 'Белый', c: '#e4e4df', p: 150 }, { id: 'black', n: 'Чёрный', c: '#0c0d0f', p: 150 }, { id: 'orange', n: 'Оранжевый', c: '#e2570c', p: 150 }, { id: 'mint', n: 'Мятный', c: '#6fae9a', p: 150 }, { id: 'pink', n: 'Розовый', c: '#d2688f', p: 150 },
  { id: 'silver', n: 'Серебро', c: '#aeb4b8', p: 300, r: .3, m: .75 }, { id: 'bronze', n: 'Бронза', c: '#8a5a2e', p: 300, r: .32, m: .75 }, { id: 'ocean', n: 'Морской металлик', c: '#0f4f7c', p: 300, r: .28, m: .65 }, { id: 'cherry', n: 'Вишня', c: '#6b0d1c', p: 300, r: .28, m: .55 },
  { id: 'graphite', n: 'Матовый графит', c: '#34373a', p: 500, r: .82, m: .1, cc: .02 }, { id: 'sand', n: 'Матовый песок', c: '#a78d62', p: 500, r: .85, m: 0, cc: .02 }, { id: 'swamp', n: 'Матовое болото', c: '#3d4427', p: 500, r: .85, m: 0, cc: .02 }
];
// множители сцепления по поверхностям; снег и лёд решают зимние колёса на трассе
const TYRE = [
  { id: 'stock', n: 'Штатные', p: 0, d: 'То, с чем машина приехала' },
  { id: 'mud', n: 'Грязевые', p: 400, d: 'Высокие грунтозацепы, вылезают из болота', t: 'M/T', roll: .012, g: { mud: 1.24, forest: 1.14, moor: 1.14, river: 1.08, dirt: .95, sav: .95, gravel: .93, rock: .92, wood: .95, asphalt: .93 } },
  { id: 'rock', n: 'Скальные', p: 400, d: 'Мягкая резина для камней и подъёмов', t: 'R/T', roll: .006, g: { rock: 1.14, gravel: 1.1, scree: 1.14, wood: 1.12, river: 1.12, mud: .97, asphalt: .98 } },
  { id: 'rally', n: 'Раллийные', p: 550, d: 'Цепкие на твёрдой дороге, в болоте слабые', t: 'A/T', roll: -.004, g: { asphalt: 1.08, dirt: 1.14, gravel: 1.14, sav: 1.16, rock: 1.06, mud: .94, forest: .95, moor: .95 } }
];
const RIM = [
  { id: 'stock', n: 'Штатные', p: 0, d: 'Родные диски' },
  { id: 'steel', n: 'Штамповка', p: 150, d: 'Чёрная сталь, проще не бывает', s: { style: 'steel', rimC: '#1b1d1f' } },
  { id: 'five', n: 'Пять спиц', p: 350, d: 'Литые, графит', s: { style: 'dakar', rimC: '#4a4e52' } },
  { id: 'six', n: 'Шесть спиц', p: 500, d: 'Кованые, бронза', s: { style: 'six', rimC: '#a0702f' } },
  { id: 'mesh', n: 'Сетка', p: 700, d: 'Раллийные, белые', s: { style: 'mesh', rimC: '#e2e2dc' } },
  { id: 'turbo', n: 'Тарелка', p: 900, d: 'Лопатки, светлый металл', s: { style: 'turbo', rimC: '#b9bec2' } }
];
const ENG = [
  { id: 'stock', n: 'Штатный', p: 0, d: 'Заводская настройка', k: 1 },
  { id: 'chip', n: 'Настройка', p: 500, d: 'Новая программа мотора', k: 1.12 },
  { id: 'turbo', n: 'Турбина', p: 1300, d: 'Больше воздуха, больше тяги', k: 1.25 },
  { id: 'sport', n: 'Спортивный', p: 2800, d: 'Кованые поршни и две турбины', k: 1.42, rev: 1.08 }
];
// подвеска: dy - на сколько выше кузов, k - жёсткость, c - амортизаторы, a - стабилизаторы, t - прибавка хода
const SUSP = [
  { id: 'stock', n: 'Штатная', p: 0, d: 'Заводские пружины и амортизаторы' },
  { id: 'lift', n: 'Лифт', p: 600, d: 'Кузов выше, меньше цепляет камни, но кренится сильнее', u: { dy: .08, k: 1.05, c: 1.05, a: .65, t: .05 } },
  { id: 'soft', n: 'Длинноходная', p: 900, d: 'Мягко глотает ямы, колёса держатся за землю, в поворотах валкая', u: { dy: .03, k: .78, c: 1, a: .35, t: .1 } },
  { id: 'sport', n: 'Спортивная', p: 1100, d: 'Низкая и жёсткая: почти без крена, но трясёт и цепляет днищем', u: { dy: -.05, k: 1.45, c: 1.5, a: 2.2, t: -.03 } }
];
const TABS = { paint: ['Цвет', PAINT], tyre: ['Шины', TYRE], rim: ['Диски', RIM], eng: ['Мотор', ENG], susp: ['Подвеска', SUSP] };
const KEYN = { mud: 'грязь', forest: 'лес', moor: 'пустошь', river: 'дно реки', gravel: 'гравий', rock: 'камни', wood: 'брёвна', scree: 'осыпь', dirt: 'грунт', sav: 'степь', asphalt: 'асфальт' };
export const FIX = 100; // полный ремонт

const CSS = `
#gar{position:fixed;z-index:6;display:none;flex-direction:column;gap:12px;background:#11150feb;border-radius:10px;padding:16px;left:max(16px,env(safe-area-inset-left));top:max(16px,env(safe-area-inset-top));bottom:max(16px,env(safe-area-inset-bottom));width:min(430px,44vw)}
#gar.on{display:flex}body.gar #menu{display:none}
#gar h2{font:700 30px/1 Oswald,Impact,sans-serif;margin:0;flex:1}.gt{display:flex;gap:10px;align-items:center}.coin{font-weight:700;font-size:20px;white-space:nowrap;color:var(--a)}
.gtabs{display:grid;grid-template-columns:repeat(5,auto);gap:5px}.gtabs button{padding:0 2px;font-size:16px}#gs{display:grid;grid-template-columns:1fr 1fr;gap:5px 16px;font-size:16px}#gs div{display:grid;grid-template-columns:74px 1fr;gap:8px;align-items:center}#gs i{height:7px;border-radius:4px;background:#ffffff22;position:relative;overflow:hidden}#gs i b{position:absolute;top:0;bottom:0}.gtabs button[aria-pressed=true]{background:var(--ink);color:#14180f}
#gcar{display:flex;align-items:center;gap:8px}#gcar b{flex:1;text-align:center;font-size:19px}#gcar button{width:44px;padding:0;font-size:20px}
#gl{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(2,1fr);gap:8px;align-content:start;min-height:60px;touch-action:pan-y;overscroll-behavior:contain}
#gl button{display:grid;grid-template-columns:auto 1fr;gap:0 10px;align-items:center;text-align:left;min-height:58px;padding:8px 12px;border:2px solid transparent}#gl button[aria-pressed=true]{border-color:#fff}
#gl i{grid-row:1/3;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 2px #ffffff40}#gl span{font-size:18px;line-height:1.1}#gl small{font-weight:400;font-size:15px;opacity:.85}#gl .no small{color:var(--a);opacity:1}#gl span,#gl small{grid-column:2}#gl .t span,#gl .t small{grid-column:1/3}
#gpick{display:none;align-items:center;gap:8px}#gpick button{width:44px;padding:0;font-size:20px;flex:none}#gsw{width:30px;height:30px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 2px #ffffff40}#gsw[hidden]{display:none}#gsel{flex:1;min-width:0;font:700 17px "PT Sans Narrow",sans-serif;color:#14180f;background:var(--ink);border:0;border-radius:6px;min-height:42px;padding:0 30px 0 11px;text-overflow:ellipsis;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,#0000 50%,#14180f 50%),linear-gradient(-45deg,#0000 50%,#14180f 50%);background-size:7px 7px;background-position:right 17px center,right 10px center;background-repeat:no-repeat}#gsel:focus-visible{outline:3px solid #fff;outline-offset:2px}#gsel option{background:#232a20;color:var(--ink)}
#gr{flex:none;min-height:44px;padding:6px 12px;font-size:16px;line-height:1.15;text-align:left;background:none;border:2px solid var(--a);color:var(--a)}#gr:hover{background:#ffb02e22}#gr[hidden]{display:none}
#gd{flex:none;min-height:48px;font-size:17px}#gd b{display:block}#gb{background:var(--a);color:#1a1204;min-height:52px;font-size:21px}#gb:hover{background:#ffc357}#gb:disabled{background:#2c3328;color:#c9cdbf;cursor:default}

#gf{min-height:46px}#gf:disabled{opacity:.55;cursor:default}#gmsg{color:var(--a)}
@media(max-aspect-ratio:1/1){#gar{top:auto;width:auto;right:max(10px,env(safe-area-inset-right));left:max(10px,env(safe-area-inset-left));height:70%;gap:8px;padding:12px}#gl{min-height:60px}#gb{flex:none}#gar.whole #gf{display:none}#gar h2{font-size:25px}#gd{min-height:0;font-size:16px}#gl button{min-height:52px}#gs{grid-template-columns:repeat(3,1fr);gap:4px 10px;font-size:14px}#gs div{grid-template-columns:1fr;gap:3px}}
@media(max-height:500px){#gar.whole #gf{display:none}#gb,#gf{min-height:38px!important}#gar{gap:7px 10px;padding:10px;top:8px;bottom:8px;width:min(430px,52vw)}#gar.on{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto auto 1fr auto auto auto auto}#gl{grid-row:4}#gr{min-height:38px!important;font-size:14px!important;padding:3px 10px!important}#gar>*{grid-column:1/3}#gar h2{display:none}#gcar{grid-area:1/1!important;gap:2px}#gcar b{font-size:16px;line-height:1.05}#gar .gt{grid-area:1/2!important}.coin{font-size:17px}#gcar button,.gtabs button,#gx{min-height:38px}#gcar button{width:36px}#gl button{min-height:46px;padding:4px 10px}#gs{grid-template-columns:repeat(3,1fr);gap:3px 10px;font-size:14px}#gs div{grid-template-columns:56px 1fr;gap:5px}#gd{min-height:0;font-size:14px;line-height:1.2}#gd b{display:inline}#gb{min-height:42px;font-size:18px}}
/* телефон: список со стрелками вместо плиток, панель по содержимому, машину видно */
#gbtn{display:contents}
@media(max-width:560px),(max-height:500px),(pointer:coarse) and (hover:none){#gl{display:none}#gpick{display:flex}#gar{height:auto}#gar.on{display:grid;grid-template-columns:1fr auto;grid-template-rows:none;align-content:start;gap:8px 10px;overflow:auto}#gar>*{grid-column:1/3}#gar h2{display:none}#gcar{grid-area:1/1!important;gap:2px;min-width:0}#gcar b{min-width:0;font-size:16px;line-height:1.05}#gcar button{width:34px}#gar .gt{grid-area:1/2!important;gap:8px}#gar .coin{font-size:16px}#gar .gtabs button,#gx,#gcar button{min-height:38px;font-size:16px}#gd{min-height:0;font-size:15px;line-height:1.25}#gd b{display:inline}#gd b::after{content:"."}#gar[data-tab=paint] #gs,#gar[data-tab=rim] #gs{display:none}#gbtn{display:flex;gap:8px}#gbtn button{flex:1 1 0;min-width:0;min-height:44px!important;font-size:17px;line-height:1.1;padding:4px 8px}#gar #gr{min-height:36px;font-size:15px;padding:5px 10px}}
@media(max-aspect-ratio:1/1) and (max-width:560px){#gar{top:auto;max-height:70%;bottom:max(10px,env(safe-area-inset-bottom))}#gpick{gap:6px}#gpick button{width:38px}#gsel{font-size:16px}}
@media(max-width:350px){#gar .gtabs button{font-size:15px}#gar .coin,#gcar b{font-size:14px}#gcar button{width:28px}#gx{padding:0 9px}}
@media(max-height:500px){#gar{bottom:auto;max-height:calc(100% - 16px);width:min(460px,56vw)}#gcar b,#gar .coin{font-size:15px}#gar .gt{gap:6px}#gx{padding:0 10px}#gar.on{gap:5px 8px}#gar #gr{min-height:32px!important;padding:2px 10px!important;font-size:13px!important}#gsel{min-height:38px}#gpick button{min-height:38px}#gd{font-size:13px;line-height:1.2}#gbtn button{min-height:40px!important}}
@media(max-height:340px){#gar #gs{display:none}}
@media(max-aspect-ratio:1/1) and (max-height:620px){#gar{max-height:80%}}`;

export function createGarage({ ctx, heightAt, pick, changed, cfgs, broken, fix, racing, toast }) {
  const coins = () => turnir.shop?.coins ?? 0;
  const $ = i => document.getElementById(i), el = (t, a = {}, ...c) => { const e = Object.assign(document.createElement(t), a); e.append(...c); return e; };
  const item = (t, id) => TABS[t][1].find(x => x.id === id) || TABS[t][1][0], cur = (k, t) => item(t, turnir.shop?.fit?.[k]?.[t] ?? 'stock').id;
  const key = (k, t, id) => (t === 'paint' ? '' : k + ':') + t + ':' + id, has = (k, t, x) => !x.p || (turnir.shop?.own ?? []).includes(key(k, t, x.id));
  let open = false, tab = 'paint', sel = null; const sets = new Map(); let K0;

  // ---------- вид машины
  const paint = (m, k, id) => { const x = item('paint', id), p = m.paint, b = p.userData.base ??= { r: p.roughness, m: p.metalness, c: p.clearcoat }; p.color.set(x.c || VEH[k].col); p.roughness = x.r ?? b.r; p.metalness = x.m ?? b.m; p.clearcoat = x.cc ?? b.c; };
  const wheels = (m, k, tyre, rim) => { m.wheels.forEach((s, i) => { const w = s.userData.spin, st = w.userData.stock ??= [...w.children]; let list = st;
      if (tyre !== 'stock' || rim !== 'stock') { const { opt } = w.userData; if (!opt) return; const T = item('tyre', tyre), R = item('rim', rim), id = [opt.sc, opt.wd, opt.txt, tyre, rim].join();
        if (!sets.has(id)) { K0 ??= kit('#000'); sets.set(id, makeWheel(K0, { ...opt, ...R.s, txt: T.t ? opt.txt.replace(/\s+\S+$/, '  ' + T.t) : opt.txt, tread: tyre === 'stock' ? opt.tread || '' : tyre })); }
        const have = w.userData.set ??= {}; list = have[id] ??= [...sets.get(id)().children]; if (rim === 'stock') list = [...list, ...st.slice(w.userData.n)]; else list = [...list, ...st.filter(c => c.userData.keep)]; for (const c of list) if (!st.includes(c)) c.position.x = w.userData.dual || 0; }
      w.clear(); w.add(...list); }); changed?.wheels?.(); };
  const show = (over = {}) => { const { model, veh } = ctx(); if (!model) return; const f = t => over[t] ?? cur(veh, t); paint(model, veh, f('paint')); wheels(model, veh, f('tyre'), f('rim')); };
  // ---------- физика
  const cfg = (C0, k, over = {}) => { const C = base.cfg(C0, k), e = item('eng', over.eng ?? cur(k, 'eng')), u = item('susp', over.susp ?? cur(k, 'susp')).u, r = e.rev || 1, o = { ...C, redline: C.redline * r, peak: [C.peak[0] * e.k, C.peak[1] * r, C.peak[2] * r], vmax: topOf(C, e.k, r) }; if (!u) return o;
    // длина подвески подобрана так, чтобы кузов в покое поднялся ровно на dy при любой жёсткости
    const s = C.R / .43, sag = C.mass * 9.81 / C.wheels.length / C.k, h = u.dy * s; return Object.assign(o, { k: C.k * u.k, cb: C.cb * u.c, cr: C.cr * u.c, arb: C.arb * u.a, travel: C.travel + u.t * s, L: C.L + h + sag / u.k - sag, ride: C.ride + h, over: C.over + h, clr: C.clr + h }); };
  const grip = (k, id = cur(k, 'tyre')) => { const x = item('tyre', id), o = base.grip(k); o._roll = x.roll || 0; for (const s in x.g) o[s] = (o[s] ?? o._) * x.g[s]; return o; };
  // характеристики 0..1 из той же физики, по которой едет машина
  const stats = (k, over = {}) => { const C = cfg(cfgs[k], k, over), g = grip(k, over.tyre), f = q => C.peak[0] * C.gears[q] * C.final * .86 / C.R / C.mass, tr = C.wheels[0][0] * 2, rs = C.arb * tr * tr / 2 + C.k * tr * tr / 4 * C.wheels.length / 2;
    return [['Тяга', f(0) / 10], ['Скорость', Math.min(C.vmax ? C.vmax / 3.6 : 99, C.redline / 9.549 / C.gears[4] / C.final * C.R, Math.cbrt(C.peak[0] * C.redline / 9.549 * .7 / C.drag)) / 62], ['Просвет', (C.clr - .32) / .5], ['Без крена', 1.15 - C.mass * 9.81 * C.ride / rs * 3.2], ['Грязь', .5 * (g.mud || 1) ** 2.4], ['Камни', .62 * (g.rock || 1) ** 2.4]]; };

  // ---------- экран
  document.head.append(el('style', { textContent: CSS }));
  const gar = el('section', { id: 'gar' }); gar.setAttribute('aria-label', 'Гараж');
  gar.innerHTML = '<div class="gt"><h2>Гараж</h2><span class="coin" id="gc"></span><button id="gx">Готово</button></div><div id="gcar"><button id="gp" aria-label="Предыдущая машина">‹</button><b id="gn"></b><button id="gq" aria-label="Следующая машина">›</button></div><div class="gtabs" id="gtabs"></div><button id="gr" hidden></button><div id="gl"></div><div id="gpick"><button id="gsp" aria-label="Предыдущий вариант">‹</button><i id="gsw"></i><select id="gsel" autocomplete="off"></select><button id="gsn" aria-label="Следующий вариант">›</button></div><div id="gs"></div><div id="gd" role="status"></div><div id="gbtn"><button id="gb"></button><button id="gf"></button></div>';
  document.body.append(gar); const bg = $('bgar'); let busy = false, msg = '';
  for (const t in TABS) $('gtabs').append(el('button', { textContent: TABS[t][0], onclick: () => { tab = t; sel = null; msg = ''; show(); draw(true); } }));
  const word = n => { const a = n % 100, b = n % 10; return n + ' ' + (a > 10 && a < 15 ? 'монет' : b === 1 ? 'монета' : b > 1 && b < 5 ? 'монеты' : 'монет'); }, pct = x => (x > 1 ? '+' : '−') + Math.round(Math.abs(x - 1) * 100) + '%';
  // лошадиные силы: наибольшая мощность по той же кривой момента, что в physics.js (torqueAt)
  const power = (k, id) => { const C = cfg(cfgs[k], k, { eng: id }); let b = 0; for (let n = C.idle; n <= C.redline; n += 20) b = Math.max(b, C.peak[0] * (1 - ((n - C.peak[1]) / C.peak[2]) ** 2 * .75) * n); return Math.round(b / 9549 * 1.3596); };
  const effect = x => x.g ? Object.entries(x.g).map(([k, v]) => KEYN[k] + ' ' + pct(v)).join(', ') : x.k ? (h => { const w = power(ctx().veh, cur(ctx().veh, 'eng')); return h === w ? `${h} л.с.` : `${h} л.с. вместо ${w}, ${h > w ? 'прибавка' : 'меньше на'} ${Math.abs(h - w)}`; })(power(ctx().veh, x.id)) : x.u ? `Кузов ${x.u.dy > 0 ? '+' : '−'}${Math.abs(x.u.dy * 100)} см, жёсткость ${pct(x.u.k)}` : '';
  function chip() { bg.textContent = turnir.shop ? `Гараж: ${word(coins())}` : 'Гараж'; }
  // монеты за честный отзыв: окно со ссылками и скриншотом открывает страница магазина
  function review() { const r = turnir.shop?.reviews, b = $('gr'), l = r ? [r.arhgaz, r.nexen] : [], left = l.filter(x => x !== 'ok').length; b.hidden = !turnir.review || !left; if (b.hidden) return; const wait = l.includes('wait'); b.textContent = l.every(x => x === 'wait' || x === 'ok') ? 'Отзыв проверяем, монеты придут после проверки' : `${left > 1 ? 'До 1000' : '500'} монет за честный отзыв ${left < 2 && r.arhgaz === 'ok' ? 'о nexen29.ru' : 'об Arhgaz.ru'}${left > 1 ? ' и nexen29.ru' : ''}${wait ? '. Один уже проверяем' : ''}`; }
  $('gr').onclick = async () => { try { await turnir.review(); } catch (e) { console.error(e); } if (open) draw(); };
  function draw(top) { review(); const { veh } = ctx(), c = cur(veh, tab), s = sel ?? c, x = item(tab, s); chip(); $('gc').textContent = word(coins()); $('gn').textContent = VEH[veh].n;
    [...$('gtabs').children].forEach((b, i) => b.setAttribute('aria-pressed', Object.keys(TABS)[i] === tab));
    const y = $('gl').scrollTop; $('gl').replaceChildren(...listOf(veh, c).map(q => { const own = has(veh, tab, q), b = el('button', { className: (own ? '' : 'no ') + (tab === 'paint' ? '' : 't'), onclick: () => choose(q.id) }); b.dataset.id = q.id; if (tab === 'paint') { const i = el('i'); i.style.background = swatch(q, veh); b.append(i); } b.append(el('span', { textContent: q.n + (tab === 'eng' ? `, ${power(veh, q.id)} л.с.` : '') }), el('small', { textContent: q.id === c ? 'Стоит' : own ? 'Есть' : word(q.p) })); b.setAttribute('aria-pressed', q.id === s); return b; })); $('gl').scrollTop = top ? 0 : y;
    gar.dataset.tab = tab; pickList(veh, c, s, x);
    const A = stats(veh), B = stats(veh, { [tab]: s }), q = v => Math.min(1, Math.max(.04, v)) * 100; $('gs').replaceChildren(...A.map(([n, a], i) => { const b = B[i][1], bar = el('i'), seg = (l, r, c) => { const e = el('b'); e.style.cssText = `left:${l}%;width:${r - l}%;background:${c}`; bar.append(e); }, lo = Math.min(q(a), q(b)), hi = Math.max(q(a), q(b)); seg(0, lo, '#f1efe8'); if (hi - lo > .4) seg(lo, hi, b > a ? '#8fd18a' : '#ff6a3d'); return el('div', {}, el('span', { textContent: n }), bar); }));
    const own = has(veh, tab, x), e = effect(x); $('gd').replaceChildren(...(msg ? [el('b', { id: 'gmsg', textContent: msg })] : []), el('b', { textContent: x.d || x.n }), ' ' + (e || (tab === 'paint' ? (x.p ? 'Цвет открывается сразу для всех машин' : 'Бесплатно') : tab === 'rim' ? 'Меняет только вид' : '')) + (racing() && ['tyre', 'eng', 'susp'].includes(tab) && s !== c ? '. Заезд начнётся заново' : ''));
    const b = $('gb'), miss = x.p - coins(); b.disabled = busy || s === c || (!own && miss > 0); b.textContent = s === c ? 'Уже стоит' : own ? 'Поставить' : miss > 0 ? 'Не хватает: ' + word(miss) : 'Купить за ' + word(x.p);
    const f = $('gf'), bad = broken(); gar.classList.toggle('whole', !bad); f.disabled = busy || !bad || coins() < FIX; f.textContent = bad ? coins() < FIX ? `Ремонт стоит ${word(FIX)}` : `Полный ремонт за ${word(FIX)}` : 'Машина целая, ремонт не нужен'; }
  // пока ждём сервер, кнопки выключены: оплату он не повторяет
  const ask = async f => { if (busy) return; busy = true; msg = ''; draw(); let r; try { r = await f(); } catch (e) { console.error(e); } busy = false; if (!r?.ok) msg = r?.text || 'Нет связи с сервером, попробуйте ещё раз'; if (open) draw(); return r; };
  // на телефоне вместо плиток список, как у трассы: всё видно на одном экране
  const swatch = (q, veh) => q.m > .4 ? `linear-gradient(135deg,#fff8,${q.c} 45%,#0006),${q.c}` : q.c || VEH[veh].col, choose = id => { sel = id; msg = ''; show({ [tab]: id }); draw(); };
  const listOf = (veh, c) => TABS[tab][1].filter(q => q.c !== VEH[veh].col || q.id === c);
  function pickList(veh, c, s, x) { const L = $('gsel'); L.setAttribute('aria-label', TABS[tab][0]); L.replaceChildren(...listOf(veh, c).map(q => el('option', { value: q.id, textContent: `${q.n}${tab === 'eng' ? `, ${power(veh, q.id)} л.с.` : ''}: ${q.id === c ? 'стоит' : has(veh, tab, q) ? 'есть' : word(q.p)}` }))); L.value = s; $('gsw').hidden = tab !== 'paint'; if (tab === 'paint') $('gsw').style.background = swatch(x, veh); }
  const step = d => { const { veh } = ctx(), c = cur(veh, tab), l = listOf(veh, c).map(q => q.id); choose(l[(l.indexOf(sel ?? c) + d + l.length) % l.length]); };
  $('gsel').onchange = e => choose(e.target.value); $('gsp').onclick = () => step(-1); $('gsn').onclick = () => step(1);
  $('gb').onclick = () => { const { veh } = ctx(), t = tab, x = item(t, sel ?? cur(veh, t)); return ask(async () => { if (!has(veh, t, x)) { const r = await turnir.buy(key(veh, t, x.id)); if (!r.ok) return r; } const r = await turnir.fit(veh, { [t]: x.id }); if (r.ok) sel = null; return r; }); };
  $('gf').onclick = () => ask(async () => { const r = await turnir.pay(FIX); if (r.ok) { fix(); toast('Машина как новая'); } return r; });
  // сервер прислал другой набор: вид сразу, характер машины только если он правда сменился
  let sig = ''; const sign = () => { const { veh } = ctx(); return ['tyre', 'eng', 'susp'].map(t => cur(veh, t)).join(); }, sync = () => { sig = sign(); show(); if (open) draw(); };
  turnir.onShop(() => { chip(); const { veh, car } = ctx(); if (!car) return; if (!turnir.shop && open) toggle(false); show(open && sel ? { [tab]: sel } : {}); if (sign() !== sig) { sig = sign(); changed?.car?.(car, veh); } if (open && !busy) draw(); });
  const go = d => { const l = Object.keys(VEH); pick(l[(l.indexOf(ctx().veh) + d + l.length) % l.length]); sel = null; msg = ''; draw(true); }; $('gp').onclick = () => go(-1); $('gq').onclick = () => go(1);
  const toggle = v => { if (v && !ctx().car) return; open = v; sel = null; msg = ''; show(); if (v) draw(true); gar.classList.toggle('on', v); document.body.classList.toggle('gar', v); (v ? $('gx') : bg).focus({ preventScroll: true }); };
  bg.onclick = async () => { if (!turnir.user) await turnir.enter(); if (!turnir.user) return; if (turnir.shop) toggle(true); else toast('Магазин пока недоступен'); }; $('gx').onclick = () => toggle(false);
  addEventListener('keydown', e => { if (e.code === 'Escape' && open) { toggle(false); e.stopImmediatePropagation(); } });
  chip(); const tgt = new THREE.Vector3();
  return { word, cfg, grip, show, sync, drop() { sets.clear(); K0 = null; }, get open() { return open; },
    // камера гаража: для цвета вся машина, для шин и дисков переднее колесо
    cam(cam, T, view, yaw, ox, oy, zoom) { if (!open) return false; const { model } = ctx(), wide = innerWidth > innerHeight, near = tab === 'tyre' || tab === 'rim' || tab === 'susp', w = model.wheels[0], big = view.menu / 5.6;
      if (near) w.getWorldPosition(tgt); else tgt.copy(model.group.position); const a = yaw + (near ? 1.2 : .72) + ox, d = zoom * (near ? 2.5 * Math.max(1, w.position.x > .95 ? 1.45 : 1) : view.menu * (wide ? 1.02 : 1.5)), o = wide ? d * (innerHeight <= 500 ? .46 : .3) : 0;
      cam.position.set(tgt.x + Math.sin(a) * d, tgt.y + (near ? .35 : 1.1 * big) + oy * d * .6, tgt.z + Math.cos(a) * d); cam.position.y = Math.max(cam.position.y, heightAt(T, cam.position.x, cam.position.z) + .4);
      cam.lookAt(tgt.x - Math.cos(a) * o, tgt.y + (near ? 0 : .3 * big) - (wide ? 0 : d * .24), tgt.z + Math.sin(a) * o); return true; }
  };
}
