// 안내 글. 문장 틀만 여기 있고, 서비스 이름·한도·개수는 전부 data/tools 에서 온다.
// 데이터가 바뀌면 다음 빌드에서 글도 바뀐다. 여기에 특정 서비스의 수치를 직접 적지 않는다.
import { countFlags, countText, maxDate } from './seo.mjs';

const PUBLISHED = '2026-12-23';

export const ARTICLES = [
  { slug: 'free-ai-video', category: 'video', title: '무료 AI 영상 만들기', topic: '영상을 만들' },
  { slug: 'free-ai-image', category: 'image', title: '무료 AI 이미지 만들기', topic: '이미지를 만들' },
  { slug: 'free-ai-music', category: 'music', title: '무료 AI 노래 만들기', topic: '노래나 배경음악을 만들' },
  { slug: 'free-ai-voice', category: 'voice', title: '무료 AI 음성·TTS 만들기', topic: '음성을 만들' },
  {
    slug: 'no-login', title: '로그인 없이 쓰는 무료 AI', field: 'signup', fieldName: '가입', test: (t) => !t.flags.login,
    lead: (n) => `가입하지 않아도 바로 쓸 수 있는 것으로 파악된 무료 AI는 ${n}곳입니다.`,
    note: '로그인하지 않으면 한도가 더 작거나 기록이 저장되지 않는 곳이 있습니다. 항목마다 적힌 가입 조건을 함께 보세요.',
  },
  {
    slug: 'no-watermark', title: '워터마크 없는 무료 AI', field: 'watermark', fieldName: '워터마크', categories: ['image', 'video', 'music', 'voice', '3d'],
    test: (t) => t.flags.watermark === 'none' && !/불명|보임/.test(t.freeTier.watermark || ''),
    lead: (n) => `무료 결과물에 눈에 보이거나 들리는 워터마크가 없는 것으로 파악된 곳은 ${n}곳입니다.`,
    note: '워터마크가 없다고 해서 상업적으로 써도 된다는 뜻은 아닙니다. 출처 표기 의무나 보이지 않는 식별 정보가 있는 곳도 있습니다.',
  },
  {
    slug: 'commercial-use', title: '상업적으로 쓸 수 있는 무료 AI', field: 'commercialUse', fieldName: '상업적 이용',
    test: (t) => t.flags.commercial === true && !/보고/.test(t.freeTier.commercialUse || ''),
    lead: (n) => `무료 계정으로 만든 결과물을 상업적으로 쓸 수 있는 것으로 파악된 곳은 ${n}곳입니다.`,
    note: '출처 표기나 용도 제한 같은 조건이 붙는 곳이 많습니다. 수익이 걸린 작업이라면 쓰기 전에 공식 약관을 직접 확인하세요.',
  },
];

// 글에서 권하는 곳: 무료 이용 중 + 신뢰도 낮음 제외 + 한국 사용 '가능'으로 적힌 곳
export const eligible = (t) => t.status === 'active' && t.confidence !== 'low' && /^가능(?!성)/.test(t.freeTier.korea || '');
const PICKS = 3;
const MAX = 6;

export function articlePages({ tools, categories, sortTools, isPromoActive, lastUpdate, h }) {
  const { esc, url, logo, crumbs, ld } = h;
  const link = (t) => `<a href="${url(`t/${t.id}/`)}">${esc(t.platform)}</a>`;
  const item = (t, field, name) =>
    `<li>${logo(t, 18)}<div><b>${link(t)}</b> ${esc(t.headline)}${field && t.freeTier[field] ? `<small>${name}: ${esc(t.freeTier[field])}</small>` : ''}</div></li>`;
  const list = (ts, field, name) => `<ul class="pick-list">${ts.map((t) => item(t, field, name)).join('')}</ul>`;
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const pages = {};
  const made = [];

  for (const a of ARTICLES) {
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
        ['로그인 없이 쓰는 곳', (t) => !t.flags.login, 'signup', '가입'],
        ['워터마크가 없는 곳', ARTICLES.find((x) => x.slug === 'no-watermark').test, 'watermark', '워터마크'],
        ['상업적으로 쓸 수 있는 곳', ARTICLES.find((x) => x.slug === 'commercial-use').test, 'commercialUse', '상업적 이용'],
        ['지금 이벤트 중인 곳', isPromoActive, null],
        ['가입할 때 한 번만 주는 곳', (t) => t.flags.reset === 'once', 'reset', '충전'],
      ].map(([name, test, field, label]) => ({ name, field, label, ts: ok.filter(test).slice(0, MAX) })).filter((g) => g.ts.length);
      const limited = sortTools(scope.filter((t) => t.status === 'limited')).slice(0, MAX);
      shown = [...new Set([...picks, ...groups.flatMap((g) => g.ts), ...limited])];
      desc = `무료로 ${a.topic} 수 있는 AI ${n.total}곳을 조건별로 정리했습니다. 먼저 써 볼 곳은 ${picks.map((t) => t.platform).join(', ')}. 사용 순서와 무료 한도까지.`;
      body = `<p>${lastUpdate} 업데이트 기준, 무료로 ${a.topic} 수 있는 곳은 ${n.total}곳입니다.${countText(n) ? ` 이 가운데 ${countText(n)}입니다.` : ''} 조건별로 나눠 정리했습니다.</p>
<h2>먼저 써 볼 만한 곳</h2>
<p class="muted">무료 한도가 다시 충전되거나 무제한인 곳 중 최근 커뮤니티 언급이 많은 순입니다.</p>
${picks.map((t) => `<section class="pick"><h3>${logo(t, 28)}${link(t)}</h3>
<p><b>${esc(t.headline)}</b></p>
<p>${esc(t.description)}</p>
${t.howTo.length ? `<ol class="steps">${t.howTo.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
<p class="muted">워터마크: ${esc(t.freeTier.watermark || '불명')} · 상업적 이용: ${esc(t.freeTier.commercialUse || '불명')}</p></section>`).join('')}
${groups.map((g) => `<h2>${g.name}</h2>${list(g.ts, g.field, g.label)}`).join('')}
${limited.length ? `<h2>무료로는 제한이 큰 곳</h2><p class="muted">이름은 알려졌지만 무료 계정으로 할 수 있는 일이 적거나 지급 여부가 불안정한 곳입니다.</p>${list(limited)}` : ''}
<p><a class="cta" href="${url(`c/${a.category}/`)}">${esc(catName[a.category])} 전체 ${n.total}곳 보기</a></p>`;
    } else {
      const hits = ok.filter(a.test);
      if (!hits.length) continue;
      const groups = categories.map((c) => ({ c, ts: hits.filter((t) => t.category === c.id) })).filter((g) => g.ts.length);
      shown = groups.flatMap((g) => g.ts);
      desc = `${a.lead(hits.length)} ${groups.map((g) => `${g.c.name} ${g.ts.length}곳`).join(', ')}. 무료 한도와 조건을 함께 정리했습니다.`;
      body = `<p>${lastUpdate} 업데이트 기준, ${a.lead(hits.length)} ${a.note}</p>
${groups.map((g) => `<h2>${esc(g.c.name)}</h2>${list(g.ts, a.field, a.fieldName)}`).join('')}`;
    }
    const path = `articles/${a.slug}/`;
    const modified = maxDate(PUBLISHED, scope.map((t) => t.updated));
    const trail = [['홈', ''], ['안내 글', 'articles/'], [a.title, path]];
    pages[path + 'index.html'] = {
      title: a.title, desc, path, modified, css: true,
      jsonLd: [ld.article({ path, name: a.title, desc, published: PUBLISHED, modified }), ld.crumbs(trail), ld.list(a.title, shown)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${esc(a.title)}</h1>
<p class="muted">마지막 변경 <time datetime="${modified}">${modified}</time></p>
${body}
<p class="verify">이 글은 사이트 데이터로 자동으로 만들어지며 데이터가 바뀌면 함께 바뀝니다. 신뢰도가 낮거나 한국 사용 여부가 확인되지 않은 곳은 추천과 조건별 목록에서 뺐습니다. 무료 조건은 예고 없이 바뀌니 쓰기 전에 공식 페이지를 확인하세요.</p>
</article>`,
    };
    made.push({ ...a, path, desc });
  }

  if (made.length) {
    const trail = [['홈', ''], ['안내 글', 'articles/']];
    const desc = '무료 AI로 영상·이미지·노래·음성을 만드는 방법과 로그인, 워터마크, 상업적 이용 조건별 정리';
    const modified = maxDate(made.map((m) => pages[m.path + 'index.html'].modified));
    pages['articles/index.html'] = {
      title: '무료 AI 안내 글', desc, path: 'articles/', modified, css: true,
      jsonLd: [ld.page('CollectionPage', { path: 'articles/', name: '무료 AI 안내 글', desc, modified }), ld.crumbs(trail)],
      body: `<section class="intro intro-sm">${crumbs(trail)}<h1>무료 AI 안내 글</h1><p class="muted">하고 싶은 일과 조건에 맞춰 골라 보세요.</p></section>
<ul class="link-list">${made.map((m) => `<li><a href="${url(m.path)}"><b>${esc(m.title)}</b><span>${esc(m.desc)}</span></a></li>`).join('')}</ul>`,
    };
  }
  return { pages, made };
}
