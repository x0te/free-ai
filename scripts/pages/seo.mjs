// 제목·설명·구조화 데이터(JSON-LD). 화면에 실제로 보이는 내용만 마크업한다.
// 별점·가격(offers)·FAQ·HowTo 처럼 페이지에 없는 값은 넣지 않는다.
const CAT_TITLE = {
  image: '무료 AI 이미지 생성 사이트',
  video: '무료 AI 영상 생성 사이트',
  music: '무료 AI 음악·작곡 사이트',
  voice: '무료 AI 음성·TTS 사이트',
  chat: '무료 AI 챗봇',
  code: '무료 AI 코딩 도구',
  '3d': '무료 AI 3D·기타 도구',
};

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
export const countText = (n) =>
  [n.daily && `매일 충전·무제한 ${n.daily}곳`, n.noLogin && `로그인 불필요 ${n.noLogin}곳`, n.noWatermark && `워터마크 없음 ${n.noWatermark}곳`].filter(Boolean).join(', ');

export function categoryMeta(c, list, lastUpdate) {
  const n = countFlags(list);
  const [y, m] = lastUpdate.split('-');
  const name = CAT_TITLE[c.id] || `무료 AI ${c.name}`;
  const detail = countText(n);
  return {
    heading: name,
    title: `${name} ${n.total}곳 (${y}년 ${Number(m)}월)`,
    desc: `${c.desc} 중 무료로 쓸 수 있는 ${n.total}곳의 한도와 조건을 정리했습니다.${detail ? ` ${detail}.` : ''} ${lastUpdate} 업데이트.`,
  };
}

export function toolMeta(t, c) {
  // '3D·기타'에는 배경 제거·발표 자료 도구도 있어 카테고리 이름을 붙이지 않는다
  const what = c.id === '3d' || t.platform.includes(c.name) ? t.platform : `${t.platform} ${c.name}`;
  const label = t.status === 'ended' ? '무료 종료 안내' : '무료 사용법';
  const models = [];
  for (const m of t.models) {
    if (models.length === 2 || [...`${what} ${label}: ${[...models, m].join(', ')}`].length > 46) break;
    models.push(m);
  }
  const tail = t.status === 'ended' ? '' : ` 가입: ${t.freeTier.signup || '불명'}. 워터마크: ${t.freeTier.watermark || '불명'}.`;
  return {
    title: `${what} ${label}${models.length && t.status !== 'ended' ? `: ${models.join(', ')}` : ''}`,
    desc: clip(`${t.headline.replace(/[.。]$/, '')}.${tail}`, 155),
  };
}

export const jsonLdTag = (graph) =>
  graph?.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>` : '';

export function createLd({ config, abs }) {
  const org = { '@type': 'Organization', '@id': abs('#org'), name: config.title, url: abs(), logo: abs('icon-512.png') };
  const site = { '@type': 'WebSite', '@id': abs('#site'), name: config.title, url: abs(), description: config.tagline, inLanguage: 'ko', publisher: { '@id': org['@id'] } };
  return {
    site: () => [org, site],
    page: (type, { path, name, desc, modified, ...rest }) => ({
      '@type': type, '@id': abs(path) + '#page', url: abs(path), name, description: desc, inLanguage: 'ko',
      isPartOf: { '@id': site['@id'] }, ...(modified ? { dateModified: modified } : {}), ...rest,
    }),
    article: ({ path, name, desc, published, modified }) => ({
      '@type': 'Article', '@id': abs(path) + '#article', mainEntityOfPage: abs(path), headline: name, description: desc, inLanguage: 'ko',
      image: abs('og.png'), datePublished: published, dateModified: modified,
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
