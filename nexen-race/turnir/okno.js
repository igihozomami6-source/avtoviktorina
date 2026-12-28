// Подключается первым обычным скриптом. В изолированном окне localStorage запрещён,
// поэтому здесь его замена: начальные значения приходят в window.name, записи хранит страница-хозяин.
(() => {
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
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { if (this.crossOrigin === null) this.crossOrigin = 'anonymous'; src.set.call(this, v); } });
  Object.defineProperty(window, 'localStorage', { value: box, configurable: true });
})();
