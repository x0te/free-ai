// Reddit 앱(reddit-app/)의 이용약관과 개인정보처리방침. Reddit 의 외부 전송 심사에 이 주소를 낸다.
// 앱이 실제로 하는 일만 적는다. 앱의 동작이 바뀌면 문구(data/i18n/ko/ui.json 의 app.*)와 UPDATED 를 함께 고친다.
const UPDATED = '2026-12-23';
const FEED = 'x0te/free-ai-reddit-feed';
const PAGES = { terms: ['what', 'does', 'use', 'rules', 'contact'], privacy: ['read', 'keep', 'share', 'delete', 'never', 'contact'] };

export function redditAppPages({ esc, url, crumbs, ld, config, tt, th }) {
  const links = {
    feed: `<a href="https://github.com/${FEED}/tree/feed">${FEED}</a>`,
    list: `<a href="https://github.com/${config.repo}/tree/community-feed">${esc(config.repo)}</a>`,
    issues: `<a href="https://github.com/${config.repo}/issues">GitHub Issues</a>`,
    reddit: '<a href="https://redditinc.com/policies/user-agreement">Reddit User Agreement</a>',
  };
  return Object.fromEntries(Object.entries(PAGES).map(([id, parts]) => {
    const path = `reddit-app/${id}/`;
    const other = id === 'terms' ? 'privacy' : 'terms';
    const name = tt(`app.${id}.title`);
    const desc = tt(`app.${id}.desc`);
    const trail = [[tt('nav.home'), ''], [name, path]];
    return [`${path}index.html`, {
      title: name, desc, path, modified: UPDATED, css: true,
      jsonLd: [ld.page('WebPage', { path, name, desc, modified: UPDATED }), ld.crumbs(trail)],
      body: `<article class="post article">${crumbs(trail)}
<h1>${esc(name)}</h1>
<p class="muted">${th('app.effective', { date: `<time datetime="${UPDATED}">${UPDATED}</time>` })} · <a href="${url(`reddit-app/${other}/`)}">${th(`app.${other}.title`)}</a></p>
${parts.map((k) => `<h2>${th(`app.${id}.${k}.h`)}</h2>\n<p>${th(`app.${id}.${k}`, links)}</p>`).join('\n')}
</article>`,
    }];
  }));
}
