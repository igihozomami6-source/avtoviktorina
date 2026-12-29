// Соревнование на главной nexen29.ru: постоянный баннер под первым экраном и окно при каждом открытии главной.
(() => {
  const DIR = '/igra/baner/', GAME = '/igra/';
  if (location.pathname !== '/') return;
  // баннер на странице: часть главной, не закрывается
  const mesto = document.querySelector('.TOP_BANNER'), telo = document.getElementById('content');
  if ((mesto || telo) && !document.getElementById('igra-polosa')) {
    const st = document.createElement('style'), box = document.createElement('div');
    st.textContent = `
#igra-polosa{max-width:1290px;margin:30px auto 0}
#igra-polosa a{display:flex;align-items:center;gap:28px;position:relative;overflow:hidden;min-height:150px;padding:20px 32px;box-sizing:border-box;background:#141914;color:#f1efe8;text-decoration:none;font-size:16px;line-height:1.45}
#igra-polosa img{position:absolute;left:400px;top:0;height:100%;width:calc(100% - 590px);object-fit:cover;object-position:50% 60%;-webkit-mask-image:linear-gradient(90deg,#0000,#000 18%,#000 86%,#0000);mask-image:linear-gradient(90deg,#0000,#000 18%,#000 86%,#0000)}
#igra-polosa span{position:relative;display:block;max-width:390px}
#igra-polosa strong{display:block;margin-bottom:4px;font-size:24px;line-height:1.25;color:#ffb02e}
#igra-polosa i{position:relative;margin-left:auto;background:#ffb02e;color:#121a22;padding:13px 40px;border-radius:3px;font-style:normal;font-weight:700;font-size:19px;white-space:nowrap}
#igra-polosa a:hover i{background:#ffc357}#igra-polosa a:focus-visible{outline:3px solid #6f0b63;outline-offset:3px}
@media(max-width:1350px){#igra-polosa{margin:30px 30px 0}}
@media(max-width:991px) and (min-width:701px){#igra-polosa img{left:330px;width:calc(100% - 510px)}#igra-polosa span{max-width:300px}}
@media(max-width:700px){#igra-polosa{margin:20px 15px 0}#igra-polosa span{max-width:none}#igra-polosa a{display:block;padding:0 18px 18px}#igra-polosa img{position:static;display:block;width:calc(100% + 36px);max-width:none;height:auto;aspect-ratio:4/1;margin:0 -18px 14px;-webkit-mask-image:none;mask-image:none}#igra-polosa strong{font-size:21px}#igra-polosa i{display:block;margin-top:14px;text-align:center}}`;
    box.id = 'igra-polosa';
    box.innerHTML = `<a href="${GAME}"><img src="${DIR}polosa.jpg" alt="" width="1000" height="250"><span><strong>Объявляем соревнование!</strong>Бесплатная гонка в браузере: четыре машины, три трассы и турнирная таблица</span><i>Играть</i></a>`;
    document.head.append(st); if (mesto) mesto.after(box); else telo.prepend(box);
  }
  if (!window.HTMLDialogElement) return;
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
    x.addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); }); // щелчок мимо картинки
    d.addEventListener('close', () => { d.remove(); st.remove(); });
    // на телефоне карточка в углу: страница под ней листается, поисковики не считают её помехой
    if (small) { d.show(); document.activeElement?.blur(); } else { d.showModal(); d.focus(); }
  };
  img.addEventListener('load', () => setTimeout(show, 1500), { once: true }); // картинки нет, окна тоже нет
  const go = () => { img.src = DIR + (small ? 'tel.jpg' : 'pk.jpg'); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
