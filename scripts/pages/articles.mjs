// 안내 글. 문장 틀만 여기 있고, 서비스 이름·한도·개수는 전부 data/tools 에서 온다.
// 데이터가 바뀌면 다음 빌드에서 글도 바뀐다. 여기에 특정 서비스의 수치를 직접 적지 않는다.
import { countFlags, countText, maxDate } from './seo.mjs';
import { original } from '../lib/i18n.mjs';

const PUBLISHED = '2026-12-23';

// 조건 판단은 번역문이 아니라 한국어 원문으로 한다. 제목·문장 틀은 ui.json 의 article.<slug>.*
export const ARTICLES = [
  { slug: 'free-ai-video', category: 'video' },
  { slug: 'free-ai-image', category: 'image' },
  { slug: 'free-ai-music', category: 'music' },
  { slug: 'free-ai-voice', category: 'voice' },
  { slug: 'no-login', field: 'signup', test: (t) => !t.flags.login },
  {
    slug: 'no-watermark', field: 'watermark', categories: ['image', 'video', 'music', 'voice', '3d'],
    test: (t) => t.flags.watermark === 'none' && !/불명|보임/.test(original(t).freeTier.watermark || ''),
  },
  { slug: 'commercial-use', field: 'commercialUse', test: (t) => t.flags.commercial === true && !/보고/.test(original(t).freeTier.commercialUse || '') },
];

// 글에서 권하는 곳: 무료 이용 중 + 신뢰도 낮음 제외 + 한국 사용 '가능'으로 적힌 곳
export const eligible = (t) => t.status === 'active' && t.confidence !== 'low' && /^가능(?!성)/.test(original(t).freeTier.korea || '');
const PICKS = 3;
const MAX = 6;

export function articlePages({ tools, categories, sortTools, isPromoActive, lastUpdate, h }) {
  const { esc, url, logo, crumbs, ld, L, tt, th } = h;
  const link = (t) => `<a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a>`;
  const line = (field, value) => th('article.field', { name: th(`tool.${field}`), value: value ? esc(value) : th('v.unknown') });
  const item = (t, field) =>
    `<li>${logo(t, 18)}<div><b>${link(t)}</b> ${esc(t.headline)}${field && t.freeTier[field] ? `<small>${line(field, t.freeTier[field])}</small>` : ''}</div></li>`;
  const list = (ts, field) => `<ul class="pick-list">${ts.map((t) => item(t, field)).join('')}</ul>`;
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const pages = {};
  const made = [];

  for (const a of ARTICLES) {
    const title = tt(`article.${a.slug}.title`);
    const scope = tools.filter((t) => (a.category ? t.category === a.category : (a.categories || Object.keys(catName)).includes(t.category)));
    const ok = sortTools(scope.filter(eligible));
    let body;
    let desc;
    let shown;
    if (a.category) {
      const n = countFlags(scope);
      const picks = ok.filter((t) => ['daily', 'weekly', 'monthly', 'unlimited'].includes(t.flags.reset)).slice(0, PICKS);
      if (!picks.length) continue;
      const groups = [
        ['login', (t) => !t.flags.login, 'signup'],
        ['wm', ARTICLES.find((x) => x.slug === 'no-watermark').test, 'watermark'],
        ['com', ARTICLES.find((x) => x.slug === 'commercial-use').test, 'commercialUse'],
        ['promo', isPromoActive],
        ['once', (t) => t.flags.reset === 'once', 'reset'],
      ].map(([name, test, field]) => ({ name, field, ts: ok.filter(test).slice(0, MAX) })).filter((g) => g.ts.length);
      const limited = sortTools(scope.filter((t) => t.status === 'limited')).slice(0, MAX);
      shown = [...new Set([...picks, ...groups.flatMap((g) => g.ts), ...limited])];
      desc = tt(`article.${a.slug}.desc`, { n: n.total, picks: picks.map((t) => t.platform).join(tt('list.sep')) });
      body = `<p>${th(`article.${a.slug}.intro`, { date: lastUpdate, n: n.total })}${countText(n, L) ? ` ${th('article.breakdown', { detail: esc(countText(n, L)) })}` : ''} ${th('article.grouped')}</p>
<h2>${th('article.picks')}</h2>
<p class="muted">${th('article.picksNote')}</p>
${picks.map((t) => `<section class="pick"><h3>${logo(t, 28)}${link(t)}</h3>
<p><b>${esc(t.headline)}</b></p>
<p>${esc(t.description)}</p>
${t.howTo.length ? `<ol class="steps">${t.howTo.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
<p class="muted">${line('watermark', t.freeTier.watermark)} · ${line('commercialUse', t.freeTier.commercialUse)}</p></section>`).join('')}
${groups.map((g) => `<h2>${th(`article.group.${g.name}`)}</h2>${list(g.ts, g.field)}`).join('')}
${limited.length ? `<h2>${th('article.limited')}</h2><p class="muted">${th('article.limitedNote')}</p>${list(limited)}` : ''}
<p><a class="cta" href="${url(`c/${a.category}/`)}">${th('article.all', { cat: esc(catName[a.category]), n: n.total })}</a></p>`;
    } else {
      const hits = ok.filter(a.test);
      if (!hits.length) continue;
      const groups = categories.map((c) => ({ c, ts: hits.filter((t) => t.category === c.id) })).filter((g) => g.ts.length);
      shown = groups.flatMap((g) => g.ts);
      const lead = tt(`article.${a.slug}.lead`, { n: hits.length });
      desc = tt('article.condDesc', { lead, detail: groups.map((g) => tt('article.catCount', { cat: g.c.name, n: g.ts.length })).join(tt('list.sep')) });
      body = `<p>${th('article.asOf', { date: lastUpdate, lead: esc(lead) })} ${th(`article.${a.slug}.note`)}</p>
${groups.map((g) => `<h2>${esc(g.c.name)}</h2>${list(g.ts, a.field)}`).join('')}`;
    }
    const path = `articles/${a.slug}/`;
    const modified = maxDate(PUBLISHED, scope.map((t) => t.updated));
    const trail = [[tt('nav.home'), ''], [tt('foot.articles'), 'articles/'], [title, path]];
    pages[path + 'index.html'] = {
      title, desc, path, modified, css: true,
      jsonLd: [ld.article({ path, name: title, desc, published: PUBLISHED, modified }), ld.crumbs(trail), ld.list(title, shown)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${esc(title)}</h1>
<p class="muted">${th('article.modified', { date: `<time datetime="${modified}">${modified}</time>` })}</p>
${body}
<p class="verify">${th('article.verify')}</p>
</article>`,
    };
    made.push({ ...a, title, path, desc });
  }

  if (made.length) {
    const trail = [[tt('nav.home'), ''], [tt('foot.articles'), 'articles/']];
    const desc = tt('articles.desc');
    const modified = maxDate(made.map((m) => pages[m.path + 'index.html'].modified));
    pages['articles/index.html'] = {
      title: tt('articles.title'), desc, path: 'articles/', modified, css: true,
      jsonLd: [ld.page('CollectionPage', { path: 'articles/', name: tt('articles.title'), desc, modified }), ld.crumbs(trail)],
      body: `<section class="intro intro-sm">${crumbs(trail)}<h1>${th('articles.title')}</h1><p class="muted">${th('articles.intro')}</p></section>
<ul class="link-list">${made.map((m) => `<li><a href="${url(m.path)}"><b>${esc(m.title)}</b><span>${esc(m.desc)}</span></a></li>`).join('')}</ul>`,
    };
  }
  return { pages, made };
}
