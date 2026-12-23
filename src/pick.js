// 하려는 일로 고르기 (scripts/pick.mjs). 고른 상태는 주소(?make=video&need=wm,login)에 남아 공유할 수 있다
(() => {
  const $ = (id) => document.getElementById(id);
  const items = [...document.querySelectorAll('.pick-item')];
  const cats = [...document.querySelectorAll('[data-pick-cat]')];
  const needs = [...document.querySelectorAll('[data-pick-need]')];
  const presets = [...document.querySelectorAll('.pick-presets a')];
  const out = $('pick-out');
  // 문구 틀은 페이지에 있다. {n} 은 개수, {n|site|sites} 는 단수·복수 (scripts/lib/i18n.mjs 의 format 과 같은 규칙)
  const plural = new Intl.PluralRules(document.documentElement.lang);
  const fill = (text, v) => text.replace(/\{(\w+)(?:\|([^{}|]*)\|([^{}|]*))?\}/g, (_, k, one, other) => (one === undefined ? v[k] : plural.select(v[k]) === 'one' ? one : other));
  let make = '';
  let need = new Set();

  function read() {
    const p = new URLSearchParams(location.search);
    make = cats.find((b) => b.dataset.pickCat === p.get('make'))?.dataset.pickCat || '';
    need = new Set((p.get('need') || '').split(',').filter((n) => needs.some((b) => b.dataset.pickNeed === n)));
  }

  function render() {
    const cat = cats.find((b) => b.dataset.pickCat === make);
    const noWm = !!cat && 'nowm' in cat.dataset;
    if (noWm) need.delete('wm');
    for (const b of cats) b.setAttribute('aria-pressed', String(b === cat));
    for (const b of needs) {
      b.setAttribute('aria-pressed', String(need.has(b.dataset.pickNeed)));
      b.disabled = noWm && b.dataset.pickNeed === 'wm';
    }
    const key = [...need].join(',');
    for (const a of presets) {
      if (a.dataset.make === make && a.dataset.need === key) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }

    out.hidden = !make && !need.size;
    if (out.hidden) return;
    const yes = [];
    const maybe = [];
    for (const el of items) {
      const states = [...need].map((n) => el.dataset[n]);
      if ((make && el.dataset.cat !== make) || states.includes('n')) continue;
      (states.includes('u') ? maybe : yes).push(el);
      for (const ev of el.querySelectorAll('[data-ev]')) ev.hidden = !need.has(ev.dataset.ev);
      el.querySelector('.pick-cat').hidden = !!make;
    }
    $('pick-yes').replaceChildren(...yes);
    $('pick-maybe').replaceChildren(...maybe);
    const picked = [cat?.textContent, ...needs.filter((b) => need.has(b.dataset.pickNeed)).map((b) => b.textContent)].filter(Boolean);
    $('pick-title').textContent = fill(out.dataset.result, { picked: picked.join(' · '), n: yes.length });
    $('pick-empty').hidden = yes.length > 0;
    $('pick-unknown').hidden = !maybe.length;
    $('pick-unknown').querySelector('summary').textContent = fill(out.dataset.unknown, { n: maybe.length });
  }

  function change(push) {
    render();
    const p = [make && `make=${make}`, need.size && `need=${[...need].join(',')}`].filter(Boolean).join('&');
    history[push ? 'pushState' : 'replaceState'](null, '', location.pathname + (p ? '?' + p : ''));
  }

  for (const b of cats) b.addEventListener('click', () => { make = make === b.dataset.pickCat ? '' : b.dataset.pickCat; change(); });
  for (const b of needs) b.addEventListener('click', () => { const n = b.dataset.pickNeed; if (!need.delete(n)) need.add(n); change(); });
  for (const a of presets) {
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      make = a.dataset.make;
      need = new Set([a.dataset.need]);
      change(true);
      $('pick-title').focus({ preventScroll: true });
      out.scrollIntoView({ block: 'start' });
    });
  }
  addEventListener('popstate', () => { read(); render(); });
  out.classList.add('is-ready');
  read();
  render();
  // 홈이나 공유 링크로 바로 들어오면 결과부터 보여 준다
  if (!out.hidden && !performance.getEntriesByType('navigation').some((n) => n.type !== 'navigate')) out.scrollIntoView({ block: 'start' });
})();
