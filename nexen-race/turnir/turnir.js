// Что подключает игра. Внутри изолированного окна (nexen29.ru/igra) все просьбы уходят странице-хозяину:
// телефоны, пароли и вход до кода игры не доходят. Вне окна работает полный модуль full.js.
const inFrame = window.parent !== window && window.name.startsWith('igra:');
export const turnir = inFrame ? bridge() : (await import('./full.js')).turnir;

function bridge() {
  let user = null, demo = false, shop = null, n = 0;
  const waits = new Map(), subs = new Set(), shopSubs = new Set(), send = (m, a, id) => window.parent.postMessage({ igra: 1, m, a, id }, '*');
  try { ({ user, demo, shop = null } = JSON.parse(window.name.slice(5))); } catch { /* хозяин пришлёт позже */ }
  const no = async () => ({ ok: false, kind: 'auth', text: 'Сначала войдите' });
  const ask = (m, ...a) => new Promise(ok => { waits.set(++n, ok); send(m, a, n); });
  addEventListener('message', e => {
    const d = e.data; if (e.source !== window.parent || d?.igra !== 1) return;
    if ('user' in d) { const was = user?.nick; user = d.user; demo = !!d.demo; if (was !== user?.nick) subs.forEach(f => { try { f(user); } catch (x) { console.error(x); } }); }
    if ('shop' in d && JSON.stringify(d.shop) !== JSON.stringify(shop)) { shop = d.shop; shopSubs.forEach(f => { try { f(shop); } catch (x) { console.error(x); } }); }
    if (waits.has(d.id)) { waits.get(d.id)(d.r); waits.delete(d.id); }
  });
  return {
    get user() { return user; }, get demo() { return demo; }, get shop() { return shop; },
    onUser(f) { subs.add(f); return () => subs.delete(f); },
    onShop(f) { shopSubs.add(f); return () => shopSubs.delete(f); },
    // без кошелька у хозяина спрашивать некого: старая страница таких просьб не знает
    buy: key => shop ? ask('buy', key) : no(), fit: (car, set) => shop ? ask('fit', car, set) : no(), pay: n => shop ? ask('pay', n) : no(), drift: n => shop ? ask('drift', n) : no(),
    me: () => ask('me'), enter: () => ask('enter'), logout: () => ask('logout'), table: track => ask('table', track), review: () => shop?.reviews ? ask('review') : Promise.resolve(null), finish: ms => ask('finish', ms),
    start: o => send('start', [{ track: o.track, car: o.car }]), mark: i => send('mark', [i]), cancel: () => send('cancel', []),
  };
}
