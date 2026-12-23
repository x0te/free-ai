// 주간 요약: data/changelog.json 을 월~일(KST) 단위로 묶는다. RSS(weekly.xml)에는 끝난 주만 넣는다.
const DAY = 86400e3;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function weekStart(date) {
  const ms = Date.parse(date + 'T00:00:00Z');
  return iso(ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY);
}

const GROUPS = [
  ['new', '새로 추가', ['new']],
  ['ended', '무료 종료', ['ended']],
  ['promo', '이벤트 소식', ['promo']],
  ['update', '조건 변경·정정', ['update', 'fix']],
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
      const groups = GROUPS.map(([key, name, types]) => ({ key, name, items: items.filter((i) => types.includes(i.type)) })).filter((g) => g.items.length);
      return { ...w, last: w.days[0].date, done: w.end < today, groups, changes: groups.reduce((n, g) => n + g.items.length, 0) };
    });
}

const range = (w) => `${w.start.replaceAll('-', '.')}~${w.end.slice(5).replace('-', '.')}`;
const summary = (w) => (w.changes ? w.groups.map((g) => `${g.name} ${g.items.length}건`).join(', ') : '바뀐 내용 없음');

export function weeklyPages({ changelog, tools, today, h }) {
  const { esc, url, abs, crumbs, ld, config } = h;
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
  const weeks = buildWeeks(changelog, today);
  const withChanges = weeks.filter((w) => w.changes); // 점검만 한 주는 내용이 없으므로 따로 페이지를 만들지 않는다
  const groupsHtml = (w, href, tag) =>
    w.groups
      .map((g) => `<${tag}>${g.name} <span class="count">${g.items.length}</span></${tag}><ul class="changes">${g.items
        .map((i) => `<li><time class="ctype" datetime="${i.date}">${i.date.slice(5).replace('-', '.')}</time><span>${byId[i.id] ? `<a href="${href(`t/${i.id}/`)}">${esc(i.text)}</a>` : esc(i.text)}</span></li>`)
        .join('')}</ul>`)
      .join('');
  const pages = {};
  withChanges.forEach((w, i) => {
    const path = `weekly/${w.start}/`;
    const name = `무료 AI 주간 요약 ${range(w)}`;
    const desc = `${range(w)} 무료 AI 소식: ${summary(w)}.`;
    const trail = [['홈', ''], ['주간 요약', 'weekly/'], [range(w), path]];
    const near = [[withChanges[i + 1], '이전'], [withChanges[i - 1], '다음']].filter(([x]) => x);
    pages[path + 'index.html'] = {
      title: name, desc, path, modified: w.last, css: true, active: 'updates',
      jsonLd: [ld.page('WebPage', { path, name, desc, modified: w.last }), ld.crumbs(trail)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${name}</h1>
<p>${summary(w)}.${w.done ? '' : ' 아직 진행 중인 주라 내용이 더 늘어날 수 있습니다.'}</p>
${groupsHtml(w, url, 'h2')}
<p class="verify">그 주에 기록한 내용 그대로입니다. 이후에 조건이 또 바뀌었을 수 있으니 지금 조건은 각 서비스 글에서 확인하세요.</p>
<p class="near">${near.map(([x, l]) => `<a href="${url(`weekly/${x.start}/`)}">${l}: ${range(x)}</a>`).join('')}</p></article>`,
    };
  });

  const trail = [['홈', ''], ['주간 요약', 'weekly/']];
  const desc = '한 주 동안 새로 나온 무료 AI, 바뀐 무료 한도, 끝난 무료 서비스 모음';
  const latest = withChanges[0];
  pages['weekly/index.html'] = {
    title: '무료 AI 주간 요약', desc, path: 'weekly/', modified: weeks[0]?.last, css: true, active: 'updates',
    jsonLd: [ld.page('CollectionPage', { path: 'weekly/', name: '무료 AI 주간 요약', desc, modified: weeks[0]?.last }), ld.crumbs(trail)],
    body: `<section class="intro intro-sm">${crumbs(trail)}<h1>무료 AI 주간 요약</h1><p class="muted">${desc}입니다. 매주 월요일에 지난주 요약이 <a href="${url('weekly.xml')}">주간 RSS</a>로 나갑니다. 날마다 받으려면 <a href="${url('feed.xml')}">일간 RSS</a>.</p></section>
${latest ? `<section class="panel"><h2>${range(latest)}${latest.done ? '' : ' (진행 중)'} <a class="panel-more" href="${url(`weekly/${latest.start}/`)}">자세히</a></h2>${groupsHtml(latest, url, 'h3')}</section>` : ''}
<ul class="link-list">${weeks.map((w) => {
      const inner = `<b>${range(w)}${w.done ? '' : ' (진행 중)'}</b><span>${summary(w)}</span>`;
      return `<li>${w.changes ? `<a href="${url(`weekly/${w.start}/`)}">${inner}</a>` : `<div>${inner}</div>`}</li>`;
    }).join('')}</ul>`,
  };

  // 월요일 0시(KST) 발행으로 표기 = 일요일 15:00 UTC
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(config.title)} 주간 요약</title><link>${abs('weekly/')}</link><description>${esc(desc)}</description><language>ko</language>
<atom:link href="${abs('weekly.xml')}" rel="self" type="application/rss+xml"/>
${withChanges.filter((w) => w.done).slice(0, 26).map((w) => {
    const link = abs(`weekly/${w.start}/`);
    return `<item><title>${esc(`무료 AI 주간 요약 ${range(w)} — ${summary(w)}`)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid><pubDate>${new Date(Date.parse(w.end + 'T15:00:00Z')).toUTCString()}</pubDate><description>${esc(groupsHtml(w, abs, 'h3'))}</description></item>`;
  }).join('\n')}
</channel></rss>`;
  return { pages, feed, weeks };
}
