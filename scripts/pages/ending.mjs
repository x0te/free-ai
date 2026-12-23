// 무료 종료 예정·종료 안내.
// 예정: 항목의 endNotice(무료 자체가 끝나는 날) + 날짜가 정해진 promo. 종료: status "ended" + 변경 기록의 ended.
import { maxDate } from './seo.mjs';
import { original } from '../lib/i18n.mjs';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export const endNoticeError = (t) =>
  !t.endNotice || (isDate(t.endNotice.date) && t.endNotice.text) ? '' : "endNotice 는 { date: 'YYYY-MM-DD', text } 형식이어야 함";

export function endNoticeHtml(t, today, { esc, th }) {
  if (!t.endNotice || t.status === 'ended') return '';
  const { date, text } = t.endNotice;
  return `<div class="promo-box"><b>${th(date >= today ? 'ending.notice' : 'ending.noticePassed')}</b> ${esc(text)} <span class="muted">(${date})</span></div>`;
}

export function collectEnding({ tools, categories, changelog, today }) {
  const open = tools.filter((t) => t.status !== 'ended');
  const notices = open.filter((t) => t.endNotice).map((t) => ({ t, date: t.endNotice.date, text: t.endNotice.text, kind: 'end' }));
  const promos = open.filter((t) => t.promo?.text);
  const dated = promos.filter((t) => isDate(t.promo.until) && t.promo.until >= today).map((t) => ({ t, date: t.promo.until, text: t.promo.text, kind: 'promo' }));
  const byDate = (a, b) => a.date.localeCompare(b.date);
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
  const ended = [];
  const seen = new Set();
  for (const e of [...changelog].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const i of e.items || []) {
      if (i.type !== 'ended' || (i.id && seen.has(i.id))) continue;
      const t = byId[i.id];
      if (t && t.status !== 'ended') continue; // 이후 다시 무료가 된 곳
      seen.add(i.id);
      ended.push({ t, date: e.date, text: i.text, category: t?.category || categories.find((c) => i.id?.endsWith('-' + c.id))?.id });
    }
  }
  for (const t of tools) if (t.status === 'ended' && !seen.has(t.id)) ended.push({ t, date: t.updated, text: `${t.platform} — ${t.headline}`, category: t.category });
  return {
    upcoming: [...notices.filter((x) => x.date >= today), ...dated].sort(byDate),
    passed: notices.filter((x) => x.date < today).sort(byDate),
    undated: promos.filter((t) => !isDate(t.promo.until)),
    ended: ended.sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export function endingPage({ tools, categories, changelog, today, sortTools, eligible, h }) {
  const { esc, url, logo, crumbs, ld, tt, th } = h;
  const { upcoming, passed, undated, ended } = collectEnding({ tools, categories, changelog, today });
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const path = 'ending/';
  const name = tt('ending.title');
  const desc = `${upcoming.length ? tt('ending.descUpcoming', { n: upcoming.length }) : ''}${tt('ending.desc', { n: ended.length })}`;
  const modified = maxDate(ended.map((x) => x.date), [...upcoming, ...passed].map((x) => x.t.updated), undated.map((t) => t.updated)) || changelog[0]?.date;
  const trail = [[tt('nav.home'), ''], [tt('foot.ending'), path]];
  const line = (t, text, small) => `<li>${logo(t, 18)}<div><b><a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a></b> ${esc(text)}<small>${small}</small></div></li>`;
  const dday = (d) => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 86400e3); return n ? th('ending.daysLeft', { n }) : th('ending.today'); };
  const alternatives = (cat) => sortTools(tools.filter((t) => t.category === cat && eligible(t))).slice(0, 3);
  return {
    [path + 'index.html']: {
      title: name, desc, path, modified, css: true,
      jsonLd: [ld.page('WebPage', { path, name, desc, modified }), ld.crumbs(trail)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${esc(name)}</h1>
<p>${th('ending.intro')}</p>
<h2>${th('ending.upcoming')} <span class="count">${upcoming.length}</span></h2>
${upcoming.length ? `<ul class="pick-list">${upcoming.map((x) => line(x.t, x.text, `${th(`ending.kind.${x.kind}`)} <time datetime="${x.date}">${x.date}</time> · ${dday(x.date)}`)).join('')}</ul>` : `<p class="muted">${th('ending.noUpcoming')}</p>`}
${passed.length ? `<h2>${th('ending.passed')}</h2><p class="muted">${th('ending.passedNote')}</p><ul class="pick-list">${passed.map((x) => line(x.t, x.text, th('ending.passedDate', { date: x.date }))).join('')}</ul>` : ''}
${undated.length ? `<h2>${th('ending.undated')} <span class="count">${undated.length}</span></h2><p class="muted">${th('ending.undatedNote')}</p><ul class="pick-list">${sortTools(undated).map((t) => line(t, t.promo.text, /^불명/.test(original(t).promo.until || '') || !t.promo.until ? th('ending.noDate') : esc(t.promo.until))).join('')}</ul>` : ''}
<h2>${th('ending.ended')} <span class="count">${ended.length}</span></h2>
${ended.length ? `<ul class="pick-list">${ended.map((x) => {
        const alt = alternatives(x.category);
        return `<li><div>${x.t ? `<a href="${url(`t/${x.t.id}/`)}">${esc(x.text)}</a>` : esc(x.text)}<small>${th('ending.recorded', { date: x.date })}${alt.length ? ` · ${th('ending.alternatives', { cat: esc(catName[x.category]), links: alt.map((t) => `<a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a>`).join(th('list.sep')) })}` : ''}</small></div></li>`;
      }).join('')}</ul>` : `<p class="muted">${th('ending.none')}</p>`}
<p class="verify">${th('ending.verify', { link: `<a href="${url('board/')}">${th('board.title')}</a>` })}</p>
</article>`,
    },
  };
}
