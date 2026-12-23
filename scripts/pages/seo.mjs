// 제목·설명·구조화 데이터(JSON-LD). 화면에 실제로 보이는 내용만 마크업한다.
// 별점·가격(offers)·FAQ·HowTo 처럼 페이지에 없는 값은 넣지 않는다.
// 글자 단위(이모지 안전)로 자르고, 잘렸으면 말줄임표
export const clip = (s, n) => {
  const a = [...String(s ?? '').replace(/\s+/g, ' ').trim()];
  return a.length <= n ? a.join('') : a.slice(0, n - 1).join('').trimEnd() + '…';
};
export const maxDate = (...ds) => ds.flat().filter(Boolean).sort().at(-1);
export const toolModified = (t) => maxDate(t.updated, t.lastVerified);

export const countFlags = (list) => {
  const open = list.filter((t) => t.status !== 'ended');
  return {
    total: open.length,
    daily: open.filter((t) => ['daily', 'unlimited'].includes(t.flags.reset)).length,
    noLogin: open.filter((t) => !t.flags.login).length,
    // 챗봇·코딩은 워터마크가 의미 없는 항목이라 세지 않는다
    noWatermark: open.filter((t) => !['chat', 'code'].includes(t.category) && t.flags.watermark === 'none').length,
  };
};
export const countText = (n, { t }) =>
  [n.daily && t('count.daily', { n: n.daily }), n.noLogin && t('count.noLogin', { n: n.noLogin }), n.noWatermark && t('count.noWatermark', { n: n.noWatermark })].filter(Boolean).join(t('list.sep'));

export function categoryMeta(c, list, lastUpdate, L) {
  const { t } = L;
  const n = countFlags(list);
  const name = L.has(`cat.title.${c.id}`) ? t(`cat.title.${c.id}`) : t('cat.title.other', { cat: c.name });
  const detail = countText(n, L);
  return {
    heading: name,
    title: t('cat.title', { name, n: n.total, month: L.month(lastUpdate) }),
    desc: [t('cat.desc', { desc: c.desc, n: n.total }), detail && `${detail}.`, t('cat.descDate', { date: lastUpdate })].filter(Boolean).join(' '),
  };
}

export function toolMeta(tool, c, L) {
  const { t } = L;
  // '3D·기타'에는 배경 제거·발표 자료 도구도 있어 카테고리 이름을 붙이지 않는다
  const what = c.id === '3d' || tool.platform.toLowerCase().includes(c.name.toLowerCase()) ? tool.platform : t('tool.what', { platform: tool.platform, cat: c.name });
  const ended = tool.status === 'ended';
  const label = t(ended ? 'tool.titleEnded' : 'tool.title', { what });
  const models = [];
  for (const m of tool.models) {
    if (models.length === 2 || [...`${label}: ${[...models, m].join(', ')}`].length > L.titleMax) break;
    models.push(m);
  }
  const headline = tool.headline.replace(/[.。]$/, '');
  const { signup = t('v.unknown'), watermark = t('v.unknown') } = tool.freeTier;
  return {
    title: `${label}${models.length && !ended ? `: ${models.join(', ')}` : ''}`,
    desc: clip(ended ? t('tool.descEnded', { headline }) : t('tool.desc', { headline, signup, watermark }), 155),
  };
}

export const jsonLdTag = (graph) =>
  graph?.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>` : '';

export function createLd({ config, abs, lang, ogImage }) {
  const org = { '@type': 'Organization', '@id': abs('#org'), name: config.title, url: abs(), logo: abs('icon-512.png') };
  const site = { '@type': 'WebSite', '@id': abs('#site'), name: config.title, url: abs(), description: config.tagline, inLanguage: lang, publisher: { '@id': org['@id'] } };
  return {
    site: () => [org, site],
    page: (type, { path, name, desc, modified, ...rest }) => ({
      '@type': type, '@id': abs(path) + '#page', url: abs(path), name, description: desc, inLanguage: lang,
      isPartOf: { '@id': site['@id'] }, ...(modified ? { dateModified: modified } : {}), ...rest,
    }),
    article: ({ path, name, desc, published, modified }) => ({
      '@type': 'Article', '@id': abs(path) + '#article', mainEntityOfPage: abs(path), headline: name, description: desc, inLanguage: lang,
      image: abs(ogImage), datePublished: published, dateModified: modified,
      author: { '@type': 'Organization', name: config.title, url: abs() },
      publisher: { '@type': 'Organization', name: config.title, url: abs(), logo: { '@type': 'ImageObject', url: abs('icon-512.png') } },
    }),
    // trail: [이름, 경로] 배열. 화면의 crumbs() 와 같은 값을 넘긴다
    crumbs: (trail) => ({
      '@type': 'BreadcrumbList',
      itemListElement: trail.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })),
    }),
    list: (name, tools) => ({
      '@type': 'ItemList', name, numberOfItems: tools.length,
      itemListElement: tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.platform, url: abs(`t/${t.id}/`) })),
    }),
  };
}
