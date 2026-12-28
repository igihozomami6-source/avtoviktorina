// Окно «Объявляем соревнование!» на главной nexen29.ru. Показ раз в сутки, после захода в игру неделю не показываем.
(() => {
  const KEY = 'igra.baner', DAY = 864e5, DIR = '/igra/baner/', GAME = '/igra/';
  const until = () => { try { return +localStorage.getItem(KEY) || 0; } catch { return 0; } };
  const quiet = days => { try { localStorage.setItem(KEY, Date.now() + days * DAY); } catch { /* запись запрещена */ } };
  if (location.pathname !== '/' || Date.now() < until() || !window.HTMLDialogElement) return;
  const css = `
#igra-baner{border:0;padding:0;background:#141914;border-radius:10px;overflow:hidden;color:#f1efe8;box-shadow:0 18px 60px #0009;z-index:3500;width:min(860px,calc(100vw - 48px),calc((100vh - 48px)*16/9));max-width:none;max-height:none;margin:auto;position:fixed;inset:0;height:fit-content}
#igra-baner::backdrop{background:#0009}
#igra-baner a{display:block;position:relative;color:#1a1204;text-decoration:none}
#igra-baner img{display:block;width:100%;height:auto}
#igra-baner b{position:absolute;left:50%;bottom:5%;transform:translateX(-50%);background:#ffb02e;color:#121a22;border-radius:6px;padding:14px 46px;font:700 24px/1.2 "PT Sans Narrow","PT Sans",Arial,sans-serif;white-space:nowrap}
#igra-baner a:hover b{background:#ffc357}
#igra-baner button{position:absolute;z-index:1;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:50%;background:#11150fd9;color:#fff;font:400 28px/44px Arial,sans-serif;padding:0;cursor:pointer}
#igra-baner button:hover{background:#000}
#igra-baner:focus{outline:0}#igra-baner :focus-visible{outline:3px solid #fff;outline-offset:-5px}
@media(max-width:700px){#igra-baner{inset:auto 12px 12px auto;margin:0;width:min(290px,calc(100vw - 24px),calc((100vh - 140px)*.8))}#igra-baner b{padding:12px 34px;font-size:21px}}`;
  const small = matchMedia('(max-width:700px)').matches, img = new Image();
  img.alt = 'Объявляем соревнование! Гонка nexen29.ru: четыре машины, бездорожье, турнирная таблица';
  [img.width, img.height] = small ? [800, 1000] : [1200, 675];
  const show = () => {
    const st = document.createElement('style'), d = document.createElement('dialog'), a = document.createElement('a'), b = document.createElement('b'), x = document.createElement('button');
    st.textContent = css; d.id = 'igra-baner'; d.tabIndex = -1; d.setAttribute('autofocus', ''); d.setAttribute('aria-label', 'Объявляем соревнование');
    a.href = GAME; b.textContent = 'Играть'; a.append(img, b);
    x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Закрыть');
    d.append(a, x); document.head.append(st); document.body.append(d);
    x.addEventListener('click', () => d.close()); a.addEventListener('click', () => quiet(7));
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // щелчок мимо картинки
    d.addEventListener('close', () => { d.remove(); st.remove(); });
    quiet(1);
    // на телефоне карточка в углу: страница под ней листается, поисковики не считают её помехой
    if (small) { d.show(); document.activeElement?.blur(); } else { d.showModal(); d.focus(); }
  };
  img.addEventListener('load', () => setTimeout(show, 1500), { once: true }); // картинки нет, окна тоже нет
  const go = () => { img.src = DIR + (small ? 'tel.jpg' : 'pk.jpg'); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
