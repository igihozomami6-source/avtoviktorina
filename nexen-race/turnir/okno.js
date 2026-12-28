// Подключается первым обычным скриптом. В изолированном окне localStorage запрещён,
// поэтому здесь его замена: начальные значения приходят в window.name, записи хранит страница-хозяин.
(() => {
  // смахивание вправо браузер понимает как «Назад» и уходит из игры, поэтому забираем жест себе
  document.documentElement.style.overscrollBehavior = 'none';
  addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault(); }, { passive: false, capture: true });
  // то же для пальца от края экрана; кнопки и поля не трогаем, иначе они перестанут нажиматься
  addEventListener('touchstart', e => { const x = e.touches[0]?.clientX; if (e.touches.length === 1 && (x < 30 || x > innerWidth - 30) && !e.target.closest?.('button,a,input,label,select,dialog')) e.preventDefault(); }, { passive: false, capture: true });

  if (window.parent === window || !window.name.startsWith('igra:')) return;
  let all = {}; try { all = JSON.parse(window.name.slice(5)); } catch { /* пусто */ }
  const m = new Map(Object.entries(all.store || {}));
  // window.name переживает перезагрузку окна, поэтому держим в нём свежие значения
  const tell = (k, v) => { all.store = Object.fromEntries(m); window.name = 'igra:' + JSON.stringify(all); window.parent.postMessage({ igra: 1, m: 'store', a: [k, v] }, '*'); };
  const box = {
    getItem: k => m.has(String(k)) ? m.get(String(k)) : null,
    setItem(k, v) { k = String(k); v = String(v); m.set(k, v); tell(k, v); },
    removeItem(k) { m.delete(String(k)); tell(String(k), null); },
    clear() { for (const k of [...m.keys()]) this.removeItem(k); },
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; },
  };
  // картинки в изоляции считаются чужими: без этой пометки их нельзя читать и отдавать в WebGL
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'), put = (im, v) => { if (im.crossOrigin === null) im.crossOrigin = 'anonymous'; src.set.call(im, v); };
  // изолированное окно браузер не кэширует и качал бы картинки заново при каждой смене трассы,
  // поэтому их отдаёт страница-хозяин; не ответила за две минуты, качаем сами
  const waits = new Map(), here = new URL('.', location.href).href; let n = 0;
  addEventListener('message', e => { const d = e.data; if (e.source !== window.parent || d?.igra !== 1 || !waits.has(d.id)) return; waits.get(d.id)(d.r); waits.delete(d.id); });
  const file = f => new Promise(ok => { const id = 'f' + ++n; waits.set(id, ok); setTimeout(() => { if (waits.delete(id)) ok(null); }, 120000); window.parent.postMessage({ igra: 1, m: 'file', a: [f], id }, '*'); });
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) {
    let f = null; if (all.files) try { const u = new URL(v, location.href).href; if (u.startsWith(here)) f = /^(tex\/[\w-]+\.(?:jpg|png))(?:\?v=\d+)?$/.exec(u.slice(here.length))?.[1]; } catch { /* странный адрес отдаём как есть */ }
    if (!f) return put(this, v);
    file(f).then(b => { if (!(b instanceof Blob)) return put(this, v); const u = URL.createObjectURL(b), free = () => URL.revokeObjectURL(u); this.addEventListener('load', free, { once: true }); this.addEventListener('error', free, { once: true }); put(this, u); });
  } });
  Object.defineProperty(window, 'localStorage', { value: box, configurable: true });
})();
