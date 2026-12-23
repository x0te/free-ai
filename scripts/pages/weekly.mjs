// 주간 요약: data/changelog.json 을 월~일(KST) 단위로 묶는다. RSS(weekly.xml)에는 끝난 주만 넣는다.
const DAY = 86400e3;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function weekStart(date) {
  const ms = Date.parse(date + 'T00:00:00Z');
  return iso(ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY);
}

const GROUPS = [
  ['new', ['new']],
  ['ended', ['ended']],
  ['promo', ['promo']],
  ['update', ['update', 'fix']],
];

export function buildWeeks(changelog, today) {
  const by = new Map();
  for (const e of changelog) {
    const start = weekStart(e.date);
    if (!by.has(start)) by.set(start, { start, end: iso(Date.parse(start) + 6 * DAY), days: [] });
    by.get(start).days.push(e);
  }
  return [...by.values()]
    .sort((a, b) => b.start.localeCompare(a.start))
    .map((w) => {
      const items = w.days.sort((a, b) => b.date.localeCompare(a.date)).flatMap((e) => (e.items || []).map((i) => ({ ...i, date: e.date })));
      const groups = GROUPS.map(([key, types]) => ({ key, items: items.filter((i) => types.includes(i.type)) })).filter((g) => g.items.length);
      return { ...w, last: w.days[0].date, done: w.end < today, groups, changes: groups.reduce((n, g) => n + g.items.length, 0) };
    });
}

export function weeklyPages({ changelog, tools, today, h }) {
  const { esc, url, abs, crumbs, ld, config, L, tt, th } = h;
  const range = (w) => L.range(w.start, w.end);
  const groupName = (g) => tt(`weekly.group.${g.key}`);
  const summary = (w) => (w.changes ? w.groups.map((g) => tt('weekly.count', { name: groupName(g), n: g.items.length })).join(tt('list.sep')) : tt('weekly.nothing'));
  const ongoing = (w) => (w.done ? '' : ` ${th('weekly.ongoing')}`);
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
  const weeks = buildWeeks(changelog, today);
  const withChanges = weeks.filter((w) => w.changes); // 점검만 한 주는 내용이 없으므로 따로 페이지를 만들지 않는다
  const groupsHtml = (w, href, tag) =>
    w.groups
      .map((g) => `<${tag}>${esc(groupName(g))} <span class="count">${g.items.length}</span></${tag}><ul class="changes">${g.items
        .map((i) => `<li><time class="ctype" datetime="${i.date}">${L.shortDate(i.date)}</time><span>${byId[i.id] ? `<a href="${href(`t/${i.id}/`)}">${esc(i.text)}</a>` : esc(i.text)}</span></li>`)
        .join('')}</ul>`)
      .join('');
  const pages = {};
  withChanges.forEach((w, i) => {
    const path = `weekly/${w.start}/`;
    const name = tt('weekly.titleOf', { range: range(w) });
    const desc = tt('weekly.descOf', { range: range(w), summary: summary(w) });
    const trail = [[tt('nav.home'), ''], [tt('foot.weekly'), 'weekly/'], [range(w), path]];
    const near = [[withChanges[i + 1], 'prev'], [withChanges[i - 1], 'next']].filter(([x]) => x);
    pages[path + 'index.html'] = {
      title: name, desc, path, modified: w.last, css: true, active: 'updates',
      jsonLd: [ld.page('WebPage', { path, name, desc, modified: w.last }), ld.crumbs(trail)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${esc(name)}</h1>
<p>${esc(summary(w))}.${w.done ? '' : ` ${th('weekly.ongoingNote')}`}</p>
${groupsHtml(w, url, 'h2')}
<p class="verify">${th('weekly.verify')}</p>
<p class="near">${near.map(([x, l]) => `<a href="${url(`weekly/${x.start}/`)}">${th(`weekly.${l}`, { range: range(x) })}</a>`).join('')}</p></article>`,
    };
  });

  const trail = [[tt('nav.home'), ''], [tt('foot.weekly'), 'weekly/']];
  const desc = tt('weekly.desc');
  const latest = withChanges[0];
  pages['weekly/index.html'] = {
    title: tt('weekly.title'), desc, path: 'weekly/', modified: weeks[0]?.last, css: true, active: 'updates',
    jsonLd: [ld.page('CollectionPage', { path: 'weekly/', name: tt('weekly.title'), desc, modified: weeks[0]?.last }), ld.crumbs(trail)],
    body: `<section class="intro intro-sm">${crumbs(trail)}<h1>${th('weekly.title')}</h1><p class="muted">${th('weekly.intro', { weekly: `<a href="${url('weekly.xml')}">${th('weekly.rss')}</a>`, daily: `<a href="${url('feed.xml')}">${th('weekly.rssDaily')}</a>` })}</p></section>
${latest ? `<section class="panel"><h2>${range(latest)}${ongoing(latest)} <a class="panel-more" href="${url(`weekly/${latest.start}/`)}">${th('weekly.more')}</a></h2>${groupsHtml(latest, url, 'h3')}</section>` : ''}
<ul class="link-list">${weeks.map((w) => {
      const inner = `<b>${range(w)}${ongoing(w)}</b><span>${esc(summary(w))}</span>`;
      return `<li>${w.changes ? `<a href="${url(`weekly/${w.start}/`)}">${inner}</a>` : `<div>${inner}</div>`}</li>`;
    }).join('')}</ul>`,
  };

  // 월요일 0시(KST) 발행으로 표기 = 일요일 15:00 UTC
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${th('rss.weekly', { site: esc(config.title) })}</title><link>${abs('weekly/')}</link><description>${esc(desc)}</description><language>${L.html}</language>
<atom:link href="${abs('weekly.xml')}" rel="self" type="application/rss+xml"/>
${withChanges.filter((w) => w.done).slice(0, 26).map((w) => {
    const link = abs(`weekly/${w.start}/`);
    return `<item><title>${esc(`${tt('weekly.titleOf', { range: range(w) })} — ${summary(w)}`)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${new Date(Date.parse(w.end + 'T15:00:00Z')).toUTCString()}</pubDate><description>${esc(groupsHtml(w, abs, 'h3'))}</description></item>`;
  }).join('\n')}
</channel></rss>`;
  return { pages, feed, weeks };
}
