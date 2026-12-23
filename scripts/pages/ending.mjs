// 무료 종료 예정·종료 안내.
// 예정: 항목의 endNotice(무료 자체가 끝나는 날) + 날짜가 정해진 promo. 종료: status "ended" + 변경 기록의 ended.
import { maxDate } from './seo.mjs';

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export const endNoticeError = (t) =>
  !t.endNotice || (isDate(t.endNotice.date) && t.endNotice.text) ? '' : "endNotice 는 { date: 'YYYY-MM-DD', text } 형식이어야 함";

export function endNoticeHtml(t, today, esc) {
  if (!t.endNotice || t.status === 'ended') return '';
  const { date, text } = t.endNotice;
  return `<div class="promo-box"><b>${date >= today ? '무료 종료 예정' : '공지된 종료일 지남'}</b> ${esc(text)} <span class="muted">(${date})</span></div>`;
}

export function collectEnding({ tools, categories, changelog, today }) {
  const open = tools.filter((t) => t.status !== 'ended');
  const notices = open.filter((t) => t.endNotice).map((t) => ({ t, date: t.endNotice.date, text: t.endNotice.text, kind: '무료 종료' }));
  const promos = open.filter((t) => t.promo?.text);
  const dated = promos.filter((t) => isDate(t.promo.until) && t.promo.until >= today).map((t) => ({ t, date: t.promo.until, text: t.promo.text, kind: '이벤트 마감' }));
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
  const { esc, url, logo, crumbs, ld } = h;
  const { upcoming, passed, undated, ended } = collectEnding({ tools, categories, changelog, today });
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const path = 'ending/';
  const name = '무료 종료 예정·종료된 AI';
  const desc = `${upcoming.length ? `무료 종료·이벤트 마감 예정 ${upcoming.length}건, ` : ''}무료가 끝난 AI ${ended.length}건과 대신 쓸 수 있는 무료 서비스 안내`;
  const modified = maxDate(ended.map((x) => x.date), [...upcoming, ...passed].map((x) => x.t.updated), undated.map((t) => t.updated)) || changelog[0]?.date;
  const trail = [['홈', ''], ['무료 종료 안내', path]];
  const line = (t, text, small) => `<li>${logo(t, 18)}<div><b><a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a></b> ${esc(text)}<small>${small}</small></div></li>`;
  const dday = (d) => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 86400e3); return n ? `${n}일 남음` : '오늘까지'; };
  const alternatives = (cat) => sortTools(tools.filter((t) => t.category === cat && eligible(t))).slice(0, 3);
  return {
    [path + 'index.html']: {
      title: name, desc, path, modified, css: true,
      jsonLd: [ld.page('WebPage', { path, name, desc, modified }), ld.crumbs(trail)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${name}</h1>
<p>곧 끝나는 무료 혜택과 이미 끝난 무료 서비스를 모았습니다.</p>
<h2>종료 예정 <span class="count">${upcoming.length}</span></h2>
${upcoming.length ? `<ul class="pick-list">${upcoming.map((x) => line(x.t, x.text, `${x.kind} <time datetime="${x.date}">${x.date}</time> · ${dday(x.date)}`)).join('')}</ul>` : '<p class="muted">종료 날짜가 공지된 무료 서비스나 이벤트가 지금은 없습니다.</p>'}
${passed.length ? `<h2>공지된 종료일이 지난 곳</h2><p class="muted">실제로 끝났는지 아직 확인하지 못했습니다.</p><ul class="pick-list">${passed.map((x) => line(x.t, x.text, `공지된 종료일 ${x.date}`)).join('')}</ul>` : ''}
${undated.length ? `<h2>종료일이 정해지지 않은 이벤트 <span class="count">${undated.length}</span></h2><p class="muted">예고 없이 끝날 수 있습니다.</p><ul class="pick-list">${sortTools(undated).map((t) => line(t, t.promo.text, /^불명/.test(t.promo.until || '') || !t.promo.until ? '종료일 미공개' : esc(t.promo.until))).join('')}</ul>` : ''}
<h2>무료가 끝난 곳 <span class="count">${ended.length}</span></h2>
${ended.length ? `<ul class="pick-list">${ended.map((x) => {
        const alt = alternatives(x.category);
        return `<li><div>${x.t ? `<a href="${url(`t/${x.t.id}/`)}">${esc(x.text)}</a>` : esc(x.text)}<small>${x.date} 기록${alt.length ? ` · 지금 무료인 ${esc(catName[x.category])}: ${alt.map((t) => `<a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a>`).join(', ')}` : ''}</small></div></li>`;
      }).join('')}</ul>` : '<p class="muted">기록된 종료 서비스가 없습니다.</p>'}
<p class="verify">'기록' 날짜는 이 사이트에 적은 날이며 실제 종료일과 다를 수 있습니다. 빠진 소식은 <a href="${url('board/')}">제보·질문</a>에 남겨 주세요.</p>
</article>`,
    },
  };
}
