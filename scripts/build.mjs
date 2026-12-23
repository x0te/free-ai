// 데이터(data/*.json) → 정적 사이트(dist/) 빌드. 외부 의존성 없음.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGuides, guideHtml } from './guides.mjs';
import { categoryMeta, toolMeta, toolModified, maxDate, jsonLdTag, createLd } from './pages/seo.mjs';
import { articlePages, eligible } from './pages/articles.mjs';
import { redditAppPages } from './pages/reddit-app.mjs';
import { weeklyPages } from './pages/weekly.mjs';
import { endingPage, endNoticeError, endNoticeHtml } from './pages/ending.mjs';
import { modelKey, modelAnchors, modelsPage } from './models.mjs';
import { pickPage, pickPanel } from './pick.mjs';
import { collectSources, listLangs, loadLang, original, publishState } from './lib/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(ROOT, process.env.DIST_DIR || 'dist'); // 테스트는 임시 폴더에 빌드한다
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const config = readJSON('site.config.json');
const baseCategories = readJSON('data/categories.json');
const baseChangelog = readJSON('data/changelog.json').sort((a, b) => b.date.localeCompare(a.date));
const baseCatById = Object.fromEntries(baseCategories.map((c) => [c.id, c]));
// BASE_PATH 환경변수로 덮어쓸 수 있음: free-ai.today 용은 '', x0te.github.io/free-ai 용은 '/free-ai'
const BASE = (process.env.BASE_PATH ?? config.basePath).replace(/\/$/, '');
const SITE = config.baseUrl.replace(/\/$/, '') + '/';

// ── 날짜 (KST 기준) ──────────────────────────────────────────────
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const lastUpdate = baseChangelog[0]?.date || today;
const lastmod = {}; // 경로 → 내용이 바뀐 날 (sitemap)
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400e3);

// ── 데이터 로드 & 검증 ──────────────────────────────────────────
const errors = [];
const baseTools = [];
for (const file of fs.readdirSync(path.join(ROOT, 'data/tools')).filter((f) => f.endsWith('.json')).sort()) {
  let arr;
  try {
    arr = readJSON(`data/tools/${file}`);
  } catch (e) {
    errors.push(`${file}: JSON 파싱 실패 — ${e.message}`);
    continue;
  }
  for (const t of arr) {
    for (const k of ['id', 'category', 'platform', 'url', 'headline', 'description', 'freeTier']) {
      if (!t[k]) errors.push(`${file} → ${t.id || '(id 없음)'}: '${k}' 누락`);
    }
    if (endNoticeError(t)) errors.push(`${file} → ${t.id}: ${endNoticeError(t)}`);
    if (t.category && !baseCatById[t.category]) errors.push(`${file} → ${t.id}: 알 수 없는 category '${t.category}'`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(t.id || '')) errors.push(`${file} → ${t.id}: id는 소문자 kebab-case`);
    baseTools.push({
      access: 'official',
      status: 'active',
      confidence: 'medium',
      models: [],
      tags: [],
      howTo: [],
      sources: [],
      added: t.lastVerified || today,
      updated: t.lastVerified || today,
      ...t,
      freeTier: t.freeTier || {},
    });
  }
}
const seen = new Set();
for (const t of baseTools) {
  if (seen.has(t.id)) errors.push(`중복 id: ${t.id}`);
  seen.add(t.id);
}
if (errors.length) {
  console.error('데이터 오류:\n  ' + errors.join('\n  '));
  process.exit(1);
}

// ── 로고 ────────────────────────────────────────────────────────
const logoFiles = fs.existsSync(path.join(ROOT, 'public/logos')) ? fs.readdirSync(path.join(ROOT, 'public/logos')) : [];
const logoMap = {};
for (const f of logoFiles) {
  const key = f.replace(/\.[a-z0-9]+$/i, '');
  if (!logoMap[key] || f.endsWith('.svg')) logoMap[key] = f;
}

// ── 파생 플래그 (flags 필드가 있으면 우선) ────────────────────────
function deriveFlags(t) {
  const f = t.freeTier;
  const head = (x) => (x || '').split(/[(（]/)[0]; // 괄호 속 부연("이전의 매일 리셋 폐지" 등)은 무시
  const reset = head(f.reset);
  const wm = head(f.watermark);
  const signup = f.signup || '';
  const com = f.commercialUse || '';
  const out = {};
  out.reset = /무제한|unlimited/i.test(reset) ? 'unlimited'
    : /매일|일일|하루|daily|24시간/i.test(reset) ? 'daily'
    : /매주|주간|weekly/i.test(reset) ? 'weekly'
    : /매월|월간|monthly|매달/i.test(reset) ? 'monthly'
    : /1회|가입 시|일회|한 번/.test(reset) ? 'once' : 'unknown';
  out.watermark = /없음|없이|no watermark/i.test(wm) && !/있음/.test(wm) ? 'none'
    : /SynthID|비가시|C2PA|메타데이터/i.test(wm) && !/(가시|로고|visible)[^,.;]*있음/i.test(wm) ? 'invisible'
    : /있음|visible|로고|워터마크/i.test(wm) ? 'visible' : 'unknown';
  out.login = !/로그인 ?불필요|가입 ?불필요|no (login|sign)/i.test(signup);
  out.commercial = /^\s*(가능|허용|yes)/i.test(com) ? true : /불가|금지|비상업|no/i.test(com) ? false : null;
  return { ...out, ...(t.flags || {}) };
}
for (const t of baseTools) t.flags = deriveFlags(t);

// ── 화제성 (scripts/hot.mjs 가 만든 data/hot.json) ─────────────────
const hotData = fs.existsSync(path.join(ROOT, 'data/hot.json')) ? readJSON('data/hot.json') : { items: {} };
const hotTerms = readJSON('data/hot-terms.json');
for (const t of baseTools) {
  t.hotKey = hotTerms[t.id] ? t.id : t.logo;
  t.hot = { score: 0, dc: 0, hn: 0, intl: 0, ...hotData.items[t.hotKey] };
  // 정렬용 점수: 무료가 제한적인 항목은 조금 뒤로
  t.rank = t.hot.score * (t.status === 'limited' ? 0.5 : 1);
}

const isPromoActive = (t) => t.promo && t.promo.text && (!/^\d{4}-\d{2}-\d{2}$/.test(t.promo.until || '') || t.promo.until >= today);
// 사이트 오픈일에 일괄 등록된 항목에는 NEW를 달지 않는다
const launchDate = baseChangelog.length ? baseChangelog[baseChangelog.length - 1].date : today;
const isNew = (t) => t.added > launchDate && daysBetween(t.added, today) <= 3;
const isUpdated = (t) => !isNew(t) && t.updated > launchDate && daysBetween(t.updated, today) <= 3;

const CONF_RANK = { high: 3, medium: 2, low: 1 };
const sortTools = (list) =>
  [...list].sort(
    (a, b) =>
      (a.status === 'ended') - (b.status === 'ended') ||
      b.rank - a.rank ||
      (CONF_RANK[b.confidence] || 0) - (CONF_RANK[a.confidence] || 0) ||
      (a.access === 'wrapper') - (b.access === 'wrapper') ||
      original(a).platform.localeCompare(original(b).platform)
  );

// 🔥: 전체 화제성 상위 HOT_TOP개 플랫폼 + 카테고리별 상위 3개(점수 0.3 이상)
const HOT_TOP = 12;
const byScore = baseTools.filter((t) => t.status !== 'ended').sort((a, b) => b.rank - a.rank);
const hotKeys = new Set([...new Set(byScore.map((t) => t.hotKey))].slice(0, HOT_TOP));
for (const t of byScore) t.isHot = t.status === 'active' && hotKeys.has(t.hotKey);
for (const c of baseCategories) byScore.filter((t) => t.category === c.id && t.status === 'active' && t.rank >= 0.3).slice(0, 3).forEach((t) => (t.isHot = true));

// ── HTML 헬퍼 ───────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeHref = (u) => (/^https?:\/\//i.test(u || '') ? esc(u) : '#');

// ── 언어 ───────────────────────────────────────────────────────
// 한국어는 '/', 나머지는 '/<lang>/'. 번역이 채워지지 않은 언어는 내보내지 않는다 (lib/i18n.mjs publishState).
// 번역 중인 언어를 미리 보려면 I18N_PREVIEW=ja (여럿이면 쉼표)
const preview = (process.env.I18N_PREVIEW || '').split(',').filter(Boolean);
const i18nUnits = collectSources(ROOT);
const langs = listLangs(ROOT)
  .filter((l) => {
    const { ok, why } = publishState(ROOT, l, i18nUnits);
    if (!ok && why) console.warn(`언어 제외 ${l}: ${why}`);
    return ok || preview.includes(l);
  })
  .map((l) => loadLang(ROOT, l));
// 맞는 언어가 없는 방문자에게 보일 판: 영어가 있으면 영어
const defaultLang = langs.find((l) => l.id === 'en') || langs[0];
// 이미지·CSS·스크립트는 언어와 상관없이 한 벌만 둔다
const isAsset = (p) => /\.(?!(?:xml|json|html)$)[a-z0-9]+$/i.test(p);
const guides = loadGuides(ROOT);
// 무료가 끝난 곳은 따라 해도 쓸 수 없으므로 가이드를 보이지 않는다. 다시 무료가 되면 도로 나온다
for (const t of baseTools) if (t.status === 'ended') delete guides[t.id];

// 한 언어의 페이지 전부
function renderSite(L) {
  const { t: tt, th, shortDate } = L;
  const local = (p, l = L) => (isAsset(p) ? '' : l.prefix) + p.replace(/^\//, '');
  const url = (p = '') => `${BASE}/${local(p)}`.replace(/\/+/g, '/');
  const abs = (p = '', l = L) => SITE + local(p, l);
  const site = { ...config, title: tt('site.title'), tagline: tt('site.tagline') };
  const categories = baseCategories.map((c) => ({ ...c, name: tt(`cat.name.${c.id}`), desc: tt(`cat.about.${c.id}`) }));
  const catById = Object.fromEntries(categories.map((c) => [c.id, c]));
  const tools = baseTools.map((t) => L.tool(t));
  const toolById = Object.fromEntries(tools.map((t) => [t.id, t]));
  const changelog = baseChangelog.map((e) => L.entry(e));
  const label = (group, k) => (L.has(`${group}.${k}`) ? th(`${group}.${k}`) : esc(k));
  const ogImage = L.isSource || !fs.existsSync(path.join(ROOT, `public/og-${L.id}.png`)) ? 'og.png' : `og-${L.id}.png`;

  const hotBadge = (t) => (t.isHot ? `<span class="hot" title="${th('badge.hot')}">🔥</span>` : '');
  const hotSource = (s) => {
    const n = s.match(/^해외 등 커뮤니티 (\d+)곳$/)?.[1];
    return n ? th('hot.intl', { n: Number(n) }) : s === '디시인사이드' ? th('hot.dc') : esc(s);
  };

  function logo(t, size = 28) {
    const f = logoMap[t.logo];
    if (f) return `<img class="logo" src="${url('logos/' + f)}" alt="${th('logo.alt', { name: esc(t.platform) })}" width="${size}" height="${size}" loading="lazy">`;
    return `<span class="logo logo-fallback" style="width:${size}px;height:${size}px" aria-hidden="true">${esc(t.platform.trim()[0] || '?')}</span>`;
  }

  // 화면에 보이는 날짜는 마지막 확인일. '최신순' 정렬은 마지막 변경일(updated)을 그대로 쓴다
  const checkedDate = (t) => t.lastVerified || t.updated;

  // 이벤트 마감 표시: 날짜면 '~MM.DD', '소진 시까지' 같은 조건이면 그 문구, 불명이면 표시하지 않음
  const promoUntil = (t) => {
    const u = t.promo?.until || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(u)) return tt('promo.until', { date: shortDate(u) });
    return !u || /^불명/.test(original(t).promo.until) ? '' : u;
  };

  function flagData(t) {
    const f = t.flags;
    return [
      t.access,
      f.reset === 'daily' || f.reset === 'unlimited' ? 'daily' : '',
      f.watermark === 'none' ? 'nowm' : '',
      f.login ? '' : 'nologin',
      f.commercial === true ? 'commercial' : '',
      isPromoActive(t) ? 'promo' : '',
    ].filter(Boolean).join(' ');
  }

  function row(t, { showCat = true } = {}) {
    const f = t.flags;
    const meta = [
      showCat ? `<span class="tag">${esc(catById[t.category].name)}</span>` : '',
      t.access !== 'official' ? `<span class="tag tag-line">${label('access', t.access)}</span>` : '',
      L.has(`reset.${f.reset}`) ? `<span>${th(`reset.${f.reset}`)}</span>` : '',
      L.has(`wm.${f.watermark}`) ? `<span>${th(`wm.${f.watermark}`)}</span>` : '',
      !f.login ? `<span>${th('row.noLogin')}</span>` : '',
      f.commercial === true ? `<span>${th('row.commercial')}</span>` : '',
      `<span class="row-checked">${th('row.checked', { date: shortDate(checkedDate(t)) })}</span>`, // 좁은 화면용 (넓은 화면은 오른쪽 .row-date)
    ].filter(Boolean).join('');
    const badges = [
      t.status === 'ended' ? `<span class="badge badge-end">${th('badge.ended')}</span>` : '',
      t.status === 'limited' ? `<span class="badge">${th('badge.limited')}</span>` : '',
      isPromoActive(t) ? `<span class="badge badge-promo">${th('badge.promo')}</span>` : '',
      isNew(t) ? `<span class="badge badge-new">${th('badge.new')}</span>` : isUpdated(t) ? `<span class="badge">${th('badge.up')}</span>` : '',
    ].join('');
    const q = [t.platform, t.vendor, ...t.models, t.headline, ...t.tags, catById[t.category].name].join(' ').toLowerCase();
    return `<li class="row${t.status === 'ended' ? ' is-ended' : ''}" data-flags="${flagData(t)}" data-q="${esc(q)}" data-score="${t.status === 'ended' ? -1 : t.rank.toFixed(3)}" data-updated="${t.updated}">
    <a href="${url('t/' + t.id + '/')}">
      ${logo(t)}
      <div class="row-main">
        <div class="row-title">${hotBadge(t)}<strong>${esc(t.platform)}</strong>${t.models.length ? `<span class="row-models">${esc(t.models.slice(0, 4).join(' · '))}${t.models.length > 4 ? th('row.moreModels', { n: t.models.length - 4 }) : ''}</span>` : ''}${badges}</div>
        <div class="row-head">${esc(t.headline)}</div>
        <div class="row-meta">${meta}</div>
      </div>
      <time class="row-date" datetime="${checkedDate(t)}" title="${th('row.dates', { checked: checkedDate(t), updated: t.updated })}">${th('row.checked', { date: shortDate(checkedDate(t)) })}</time>
    </a>
  </li>`;
  }

  const toolbar = () => `<div class="toolbar" role="search">
    <div class="searchbar"><input id="q" type="search" placeholder="${th('search.placeholder')}" autocomplete="off" aria-label="${th('search.label')}"></div>
    <div class="chips" role="group" aria-label="${th('filter.label')}">
      <button type="button" class="chip" data-f="official">${th('filter.official')}</button>
      <button type="button" class="chip" data-f="wrapper">${th('filter.wrapper')}</button>
      <button type="button" class="chip" data-f="daily">${th('filter.daily')}</button>
      <button type="button" class="chip" data-f="nowm">${th('filter.nowm')}</button>
      <button type="button" class="chip" data-f="nologin">${th('filter.nologin')}</button>
      <button type="button" class="chip" data-f="commercial">${th('filter.commercial')}</button>
      <button type="button" class="chip" data-f="promo">${th('filter.promo')}</button>
    </div>
    <div class="sortbar">
      <div class="seg" role="group" aria-label="${th('sort.label')}">
        <button type="button" data-sort="hot" aria-pressed="true">${th('sort.hot')}</button>
        <button type="button" data-sort="new" aria-pressed="false" title="${th('sort.newTitle')}">${th('sort.new')}</button>
      </div>
      <span class="hot-note">${th('hot.note', { sources: (hotData.sources || []).map(hotSource).join('·') })}${hotData.updated ? ` · ${th('hot.asOf', { date: hotData.updated })}` : ''}</span>
    </div>
  </div>
  <p class="empty" id="empty" hidden>${th('sort.empty')}</p>`;

  // 새 페이지들(scripts/pages/)과 함께 쓰는 도구
  const ld = createLd({ config: site, abs, lang: L.html, ogImage });
  const crumbs = (trail) => `<nav class="crumbs" aria-label="${th('nav.crumbs')}">${trail
    .map(([n, p], i) => (i < trail.length - 1 ? `<a href="${url(p)}">${esc(n)}</a><span aria-hidden="true">/</span>` : `<span aria-current="page">${esc(n)}</span>`))
    .join('')}</nav>`;

  // 같은 페이지의 다른 언어. 404 는 한 벌뿐이라 각 언어의 홈으로 보낸다
  const pageUrl = (p, l) => `${BASE}/${l.prefix}${p === '404.html' ? '' : p}`;
  const alternates = (p) =>
    langs.length < 2 || p === '404.html'
      ? ''
      : [...langs.map((l) => [l.hreflang, l]), ['x-default', defaultLang]].map(([code, l]) => `\n<link rel="alternate" hreflang="${code}" href="${abs(p, l)}">`).join('');
  const langMenu = (p) =>
    langs.length < 2
      ? ''
      : `<details class="lang-menu"><summary aria-label="${th('nav.language')}" title="${th('nav.language')}"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9S14.600 18.500 12 21c-2.600-2.500-3.900-5.500-3.900-9S9.400 5.500 12 3z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>${L.id.toUpperCase()}</span></summary><ul>${langs
          .map((l) => `<li><a href="${pageUrl(p, l)}" lang="${l.html}" hreflang="${l.hreflang}"${l === L ? ' aria-current="true"' : ''}>${esc(l.name)}</a></li>`)
          .join('')}</ul></details>`;

  function layout({ title, desc, path: p, body, active = '', hero = '', modified, jsonLd, css }) {
    lastmod[local(p)] = modified || lastUpdate;
    const fullTitle = title ? `${title} · ${site.title}` : tt('site.fullTitle', { site: site.title });
    const nav = [
      ['', tt('nav.all')],
      ...categories.map((c) => [`c/${c.id}/`, c.name]),
    ];
    return `<!doctype html>
  <html lang="${L.html}">
  <head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(desc || site.tagline)}">
  <link rel="canonical" href="${abs(p)}">${alternates(p)}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(site.title)}">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(desc || site.tagline)}">
  <meta property="og:url" content="${abs(p)}">
  <meta property="og:locale" content="${L.og}">
  <meta property="og:image" content="${abs(ogImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${th('site.ogAlt', { site: esc(site.title) })}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(fullTitle)}">
  <meta name="twitter:description" content="${esc(desc || site.tagline)}">
  <meta name="twitter:image" content="${abs(ogImage)}">
  <script>try{var m=localStorage.getItem('theme');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}document.documentElement.classList.add('js')</script>
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e0e0e" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="${url('favicon.svg')}" type="image/svg+xml">
  <link rel="icon" href="${url('icon-512.png')}" type="image/png" sizes="512x512">
  <link rel="apple-touch-icon" href="${url('apple-touch-icon.png')}">
  <link rel="alternate" type="application/rss+xml" title="${th('rss.daily', { site: esc(site.title) })}" href="${url('feed.xml')}">
  <link rel="alternate" type="application/rss+xml" title="${th('rss.weekly', { site: esc(site.title) })}" href="${url('weekly.xml')}">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="${url('style.css')}">
  ${css ? `<link rel="stylesheet" href="${url('pages.css')}">\n` : ''}${jsonLdTag(jsonLd)}
  </head>
  <body>
  <header class="site-head">
    <div class="wrap head-top">
      <a class="brand" href="${url()}"><span class="brand-dot" aria-hidden="true"></span>${esc(site.title)}</a>
      <nav class="head-links">
        <div class="head-pages">
        <a href="${url('pick/')}"${active === 'pick' ? ' aria-current="page"' : ''}>${th('nav.pick')}</a>
        <a href="${url('models/')}"${active === 'models' ? ' aria-current="page"' : ''}>${th('nav.models')}</a>
        <a href="${url('updates/')}"${active === 'updates' ? ' aria-current="page"' : ''}>${th('nav.updates')}</a>
        <a href="${url('board/')}"${active === 'board' ? ' aria-current="page"' : ''}>${th('nav.board')}<span class="head-wide">${th('nav.boardWide')}</span></a>
        </div>
        ${langMenu(p)}
        <button type="button" class="theme-toggle" id="theme-toggle" aria-label="${th('nav.themeAria')}" title="${th('nav.theme')}">
          <svg class="i-moon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
          <svg class="i-sun" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </nav>
    </div>
    <nav class="wrap cat-nav" aria-label="${th('nav.categories')}">
      ${nav.map(([h, n]) => `<a href="${url(h)}"${active === (h || 'home') ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}
    </nav>
  </header>
  ${hero}
  <main class="wrap">
  ${body}
  </main>
  <footer class="wrap site-foot">
    <p><a href="${url('articles/')}">${th('foot.articles')}</a> · <a href="${url('weekly/')}">${th('foot.weekly')}</a> · <a href="${url('ending/')}">${th('foot.ending')}</a></p>
    <p>${esc(site.title)} · ${th('foot.updated', { date: lastUpdate })} · ${th('foot.disclaimer')}</p>${L.isSource ? '' : `
    <p>${th('foot.translated')} <a href="${pageUrl(p, langs[0])}" lang="ko" hreflang="ko">${th('foot.original')}</a></p>`}
    <p>${th('foot.trademarks')} · <a href="${url('feed.xml')}">RSS</a> · <a href="${url('data.json')}">JSON</a> · <a href="https://github.com/${config.repo}">GitHub</a></p>
  </footer>
  <script src="${url('app.js')}" defer></script>
  </body>
  </html>`;
  }

  function comments(term) {
    const g = config.giscus;
    if (!g.repoId || !g.categoryId) {
      return `<p class="muted">${th('comments.pending', { link: `<a href="https://github.com/${config.repo}/discussions">${th('comments.pendingLink')}</a>` })}</p>`;
    }
    // giscus 스크립트는 app.js가 현재 테마(라이트/다크)에 맞춰 삽입
    return `<div class="giscus-slot"
    data-repo="${esc(config.repo)}" data-repo-id="${esc(g.repoId)}"
    data-category="${esc(g.category)}" data-category-id="${esc(g.categoryId)}"
    data-mapping="specific" data-term="${esc(term)}" data-strict="1"
    data-reactions-enabled="1" data-emit-metadata="0" data-input-position="top"
    data-lang="${L.giscus}" data-loading="lazy"></div>`;
  }

  function changeItems(entry, limit = Infinity) {
    const items = entry.items.slice(0, limit);
    return `<ul class="changes">${items
      .map((it) => {
        const t = toolById[it.id];
        const type = `<span class="ctype ctype-${esc(it.type)}">${label('type', it.type)}</span>`;
        const text = t ? `<a href="${url('t/' + t.id + '/')}">${esc(it.text)}</a>` : esc(it.text);
        return `<li>${type}${text}</li>`;
      })
      .join('')}${entry.items.length > limit ? `<li class="more"><a href="${url('updates/')}">${th('home.changesMore', { n: entry.items.length - limit })}</a></li>` : ''}</ul>`;
  }

  // ── 페이지 ─────────────────────────────────────────────────────
  const pages = {};
  const pageHelpers = { esc, url, abs, logo, crumbs, ld, config: site, L, tt, th };
  const articles = articlePages({ tools, categories, sortTools, isPromoActive, lastUpdate, h: pageHelpers });
  const weekly = weeklyPages({ changelog, tools, today, h: pageHelpers });
  for (const [rel, p] of Object.entries({
    ...articles.pages,
    ...weekly.pages,
    ...redditAppPages(pageHelpers),
    ...endingPage({ tools, categories, changelog, today, sortTools, eligible, h: pageHelpers }),
  })) pages[rel] = layout(p);

  // 홈: 카테고리마다 HOME_LIMIT개, 이벤트는 PROMO_LIMIT개만 펼친다. 나머지도 HTML에는 모두 들어 있다(검색·필터·SEO)
  const HOME_LIMIT = 10; // style.css 의 .rows-limited 규칙과 같은 값
  const PROMO_LIMIT = 3;
  {
    const promoList = (list) =>
      `<ul class="promo-list">${list
        .map((t) => `<li><a href="${url('t/' + t.id + '/')}">${logo(t, 18)}<b>${esc(t.platform)}</b><span>${esc(t.promo.text)}</span>${promoUntil(t) ? `<time>${esc(promoUntil(t))}</time>` : ''}</a></li>`)
        .join('')}</ul>`;
    const promos = sortTools(tools.filter(isPromoActive));
    const latest = changelog[0];
    const active = tools.filter((t) => t.status !== 'ended');
    const sections = categories
      .map((c) => {
        const list = sortTools(tools.filter((t) => t.category === c.id));
        if (!list.length) return '';
        return `<section class="board" data-board>
    <div class="board-head"><h2><a href="${url('c/' + c.id + '/')}">${esc(c.name)}</a></h2><span class="count">${list.length}</span><a class="board-more" href="${url('c/' + c.id + '/')}">${th('home.boardMore')}</a></div>
    <ol class="rows${list.length > HOME_LIMIT ? ' rows-limited' : ''}" id="rows-${c.id}">${list.map((t) => row(t, { showCat: false })).join('')}</ol>
    ${list.length > HOME_LIMIT ? `<button type="button" class="more-btn" aria-expanded="false" aria-controls="rows-${c.id}" data-less="${th('home.less')}" data-more="${th('home.more', { cat: esc(c.name), n: list.length - HOME_LIMIT })}">${th('home.more', { cat: esc(c.name), n: list.length - HOME_LIMIT })}</button>` : ''}
  </section>`;
      })
      .join('');
    // 히어로 배경: 화제성 순 단색 로고 마크(public/marks, data/marks.json)가 위·아래 두 줄로 흐름.
    // 마크는 한 번만 <symbol>로 정의하고 <use>로 재사용. 한 줄의 절반(=한 바퀴)이 넓은 화면보다 길도록
    // 반복해 채운 뒤 통째로 한 번 더 이어 붙여 -50% 이동으로 끊김 없이 순환한다.
    const marks = readJSON('data/marks.json');
    const markTools = [];
    const seenMark = new Set();
    for (const { id } of byScore) {
      const t = toolById[id];
      const m = marks[t.id] || marks[t.logo];
      if (!m || seenMark.has(m) || !fs.existsSync(path.join(ROOT, 'public/marks', m + '.svg'))) continue;
      seenMark.add(m);
      markTools.push({ t, m });
    }
    const sprite = markTools
      .map(({ m }) => {
        const svg = fs.readFileSync(path.join(ROOT, 'public/marks', m + '.svg'), 'utf8');
        const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1] || '0 0 24 24';
        const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '');
        return `<symbol id="mk-${m}" viewBox="${viewBox}">${inner}</symbol>`;
      })
      .join('');
    const ITEM_W = 84; // CSS .mq-item 폭(마크 30 + 좌우 여백 27×2)
    const MIN_HALF = 2600; // 한 바퀴 최소 폭(px) — 초광폭 화면에서도 빈 곳이 보이지 않게
    const rowsOf = [markTools.filter((_, i) => i % 2 === 0), markTools.filter((_, i) => i % 2 === 1)].filter((r) => r.length);
    const item = ({ t, m }, hidden) =>
      `<a class="mq-item" href="${url('t/' + t.id + '/')}" title="${esc(t.platform)}"${hidden ? ' tabindex="-1" aria-hidden="true"' : ''}><svg aria-hidden="true"><use href="#mk-${m}"/></svg>${hidden ? '' : `<span class="sr-only">${esc(t.platform)}</span>`}</a>`;
    const rowHtml = (list, i) => {
      let half = [...list];
      while (half.length * ITEM_W < MIN_HALF) half = half.concat(list);
      const seconds = Math.round((half.length * ITEM_W) / 38); // 약 38px/s
      return `<div class="mq-row mq-row-${i}"><div class="mq-track" style="--dur:${seconds}s">${half.map((x, j) => item(x, j >= list.length)).join('')}${half.map((x) => item(x, true)).join('')}</div></div>`;
    };
    const hero = `<section class="hero">
    <svg class="mq-sprite" aria-hidden="true">${sprite}</svg>
    <div class="hero-bg">${rowsOf.map(rowHtml).join('')}</div>
    <div class="hero-fg wrap">
      <p class="hero-kicker">${th('site.kicker')}</p>
      <h1>${esc(site.tagline)}</h1>
      <p class="muted">${th('site.intro')}</p>
      <p class="stats"><span>${th('stats.tools', { n: active.length })}</span><span>${th('stats.models', { n: new Set(baseTools.flatMap((t) => t.models.map(modelKey))).size })}</span><span>${th('stats.updated', { date: lastUpdate })}</span></p>
    </div>
  </section>`;
    pages['index.html'] = layout({
      path: '',
      active: 'home',
      jsonLd: ld.site(),
      hero,
      body: `
  ${toolbar()}
  ${pickPanel(tools, pageHelpers)}
  ${promos.length ? `<section class="panel panel-promo" data-browse><h2>${th('home.promos')} <span class="count">${promos.length}</span></h2>${promoList(promos.slice(0, PROMO_LIMIT))}${promos.length > PROMO_LIMIT ? `<details class="promo-rest"><summary>${th('home.promosMore', { n: promos.length - PROMO_LIMIT })}</summary>${promoList(promos.slice(PROMO_LIMIT))}</details>` : ''}</section>` : ''}
  ${latest ? `<section class="panel" data-browse><h2>${th('home.changes', { date: latest.date })} <a class="panel-more" href="${url('updates/')}">${th('home.changesAll')}</a></h2>${latest.summary ? `<p class="muted">${esc(latest.summary)}</p>` : ''}${changeItems(latest, 8)}</section>` : ''}
  ${articles.made.length ? `<section class="panel" data-browse><h2>${th('home.articles')} <a class="panel-more" href="${url('articles/')}">${th('home.articlesAll')}</a></h2><ul class="model-chips" style="margin-top:0">${articles.made.map((a) => `<li><a href="${url(a.path)}">${esc(a.title)}</a></li>`).join('')}</ul></section>` : ''}
  ${sections}`,
    });
  }

  // 카테고리
  for (const c of categories) {
    const list = sortTools(tools.filter((t) => t.category === c.id));
    const meta = categoryMeta(c, list, lastUpdate, L);
    const path = `c/${c.id}/`;
    const modified = maxDate(list.map(toolModified));
    const trail = [[tt('nav.home'), ''], [c.name, path]];
    const article = articles.made.find((a) => a.category === c.id);
    pages[`c/${c.id}/index.html`] = layout({
      title: meta.title,
      desc: meta.desc,
      path,
      modified,
      jsonLd: [ld.page('CollectionPage', { path, name: meta.heading, desc: meta.desc, modified }), ld.crumbs(trail), ld.list(meta.heading, list)],
      active: `c/${c.id}/`,
      body: `<section class="intro intro-sm">${crumbs(trail)}<h1>${esc(meta.heading)} <span class="count">${list.length}</span></h1><p class="muted">${esc(c.desc)}${article ? ` · <a href="${url(article.path)}">${th('cat.article', { title: esc(article.title) })}</a>` : ''}</p></section>
  ${toolbar()}
  <section class="board" data-board><ol class="rows">${list.map((t) => row(t, { showCat: false })).join('')}</ol></section>`,
    });
  }

  // 글 상세
  // 모델 → 무료 사용처 (같은 카테고리, 무료 불가 항목 제외)
  const byModel = {};
  const modelLabel = (m) => m.replace(/\s*[\(（].*?[\)）]/g, '').trim();
  for (const t of tools) {
    if (t.status === 'ended') continue;
    original(t).models.forEach((m, i) => {
      const { list } = (byModel[t.category + ':' + modelKey(m)] ||= { label: modelLabel(t.models[i]), koLabel: modelLabel(m), cat: t.category, list: [] });
      if (!list.includes(t)) list.push(t);
    });
  }
  const anchors = modelAnchors(byModel);
  const modelChip = (t, m, i) => {
    const a = t.status !== 'ended' && anchors[t.category + ':' + modelKey(original(t).models[i])];
    return `<li>${a ? `<a href="${url('models/')}#${a}" title="${th('tool.compare')}">${esc(m)}</a>` : esc(m)}</li>`;
  };

  for (const t of tools) {
    const c = catById[t.category];
    const f = t.freeTier;
    const facts = [
      [th('tool.quota'), f.quota],
      [th('tool.reset'), f.reset],
      [th('tool.watermark'), f.watermark],
      [th('tool.commercialUse'), f.commercialUse],
      [th('tool.signup'), f.signup],
      [th('tool.korea'), f.korea],
      [th('tool.notes'), f.notes],
    ].filter(([, v]) => v);
    const siblings = tools.filter((x) => x.logo === t.logo && x.id !== t.id);
    const alsoFree = [];
    for (const m of original(t).models) {
      for (const x of byModel[t.category + ':' + modelKey(m)]?.list || []) if (x.id !== t.id && !alsoFree.includes(x)) alsoFree.push(x);
    }
    const meta = toolMeta(t, c, L);
    const path = `t/${t.id}/`;
    const modified = toolModified(t);
    const trail = [[tt('nav.home'), ''], [c.name, `c/${c.id}/`], [t.platform, path]];
    pages[`t/${t.id}/index.html`] = layout({
      title: meta.title,
      desc: meta.desc,
      path,
      modified,
      jsonLd: [
        ld.page('WebPage', { path, name: meta.title, desc: meta.desc, modified, lastReviewed: checkedDate(t), about: { '@type': 'Thing', name: t.platform, url: t.url } }),
        ld.crumbs(trail),
      ],
      active: `c/${t.category}/`,
      body: `<article class="post">
    ${crumbs(trail)}
    <header class="post-head">
      ${logo(t, 44)}
      <div>
        <h1>${hotBadge(t)}${esc(t.platform)}</h1>
        <p class="muted">${esc(t.vendor || '')}${t.vendor ? ' · ' : ''}<span class="tag tag-line">${label('access', t.access)}</span>${t.status === 'ended' ? ` <span class="badge badge-end">${th('badge.ended')}</span>` : t.status === 'limited' ? ` <span class="badge">${th('badge.limited')}</span>` : ''} · <time datetime="${checkedDate(t)}" title="${th('row.dates', { checked: checkedDate(t), updated: t.updated })}">${th('row.checked', { date: shortDate(checkedDate(t)) })}</time></p>
      </div>
    </header>
    ${t.models.length ? `<ul class="model-chips">${t.models.map((m, i) => modelChip(t, m, i)).join('')}</ul>` : ''}
    <p class="headline">${esc(t.headline)}</p>
    ${isPromoActive(t) ? `<div class="promo-box"><b>${th('tool.promo')}</b> ${esc(t.promo.text)}${promoUntil(t) ? ` <span class="muted">(${esc(promoUntil(t))})</span>` : ''}</div>` : ''}
    ${endNoticeHtml(t, today, pageHelpers)}
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p><a class="cta" href="${safeHref(t.url)}" target="_blank" rel="noopener">${th('tool.go', { name: esc(t.platform) })}</a></p>
    <h2>${th('tool.about')}</h2>
    <p>${esc(t.description)}</p>
    ${t.howTo.length ? `<h2>${th('tool.howTo')}</h2><ol class="steps">${t.howTo.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${guideHtml(guides[t.id], pageHelpers)}
    ${alsoFree.length ? `<h2>${th('tool.alsoFree')}</h2><ol class="rows rows-compact">${sortTools(alsoFree).map((x) => row(x)).join('')}</ol>` : ''}
    ${siblings.length ? `<h2>${th('tool.siblings', { name: esc(t.platform) })}</h2><ol class="rows rows-compact">${siblings.map((x) => row(x)).join('')}</ol>` : ''}
    ${t.sources.length ? `<h2>${th('tool.sources')}</h2><ul class="sources">${t.sources
        .map((s) => `<li><span class="stype">${th(`tool.src.${['official', 'community'].includes(s.type) ? s.type : 'news'}`)}</span><a href="${safeHref(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.title || s.url)}</a>${s.date ? `<span class="muted"> · ${esc(s.date)}</span>` : ''}</li>`)
        .join('')}</ul>` : ''}
    <p class="verify">${t.status !== 'ended' ? `${t.isHot ? '🔥 ' : ''}${th('tool.hot', { total: t.hot.dc + t.hot.hn + t.hot.intl, dc: t.hot.dc, hn: t.hot.hn, intl: t.hot.intl })}<br>` : ''}${th('row.dates', { checked: esc(checkedDate(t)), updated: esc(t.updated) })} · ${th('tool.confidence')} <span class="conf conf-${esc(t.confidence)}">${label('conf', t.confidence)}</span> · ${th('tool.added', { date: esc(t.added) })}<br>${t.missing ? `${th('tool.partial')} ` : ''}${th('tool.report')}</p>
    <section class="comments"><h2>${th('tool.comments')}</h2>${comments('tool:' + t.id)}</section>
  </article>`,
    });
  }

  // 모델별 비교표 · 하려는 일로 고르기
  pages['models/index.html'] = layout({
    title: tt('models.title'),
    desc: tt('models.desc'),
    path: 'models/',
    active: 'models',
    body: modelsPage({ tools, byModel, anchors, categories, sortTools, h: pageHelpers }),
  });
  pages['pick/index.html'] = layout({
    title: tt('pick.metaTitle'),
    desc: tt('pick.metaDesc'),
    path: 'pick/',
    active: 'pick',
    body: pickPage(sortTools(tools), categories, { ...pageHelpers, catById }),
  });

  // 업데이트 로그
  pages['updates/index.html'] = layout({
    title: tt('updates.title'),
    desc: tt('updates.desc'),
    path: 'updates/',
    active: 'updates',
    body: `<section class="intro intro-sm"><h1>${th('updates.title')}</h1><p class="muted">${th('updates.intro')} <a href="${url('weekly/')}">${th('foot.weekly')}</a> · <a href="${url('ending/')}">${th('foot.ending')}</a> · <a href="${url('feed.xml')}">${th('updates.rss')}</a></p></section>
  ${changelog.map((e) => `<section class="log" id="d${e.date}"><h2><a href="#d${e.date}">${e.date}</a></h2>${e.summary ? `<p class="muted">${esc(e.summary)}</p>` : ''}${changeItems(e)}</section>`).join('')}`,
  });

  // 제보·질문 게시판
  pages['board/index.html'] = layout({
    title: tt('board.metaTitle'),
    desc: tt('board.desc'),
    path: 'board/',
    active: 'board',
    body: `<section class="intro intro-sm"><h1>${th('board.title')}</h1><p class="muted">${th('board.intro')}</p></section>
  <section class="comments">${comments('board:general')}</section>
  <p class="muted">${th('board.more', { link: `<a href="https://github.com/${config.repo}/discussions">${th('board.moreLink')}</a>` })}</p>`,
  });

  // 없는 주소는 어느 언어에서 왔든 이 한 장이 나온다 (GitHub Pages 는 최상위 404.html 만 쓴다)
  if (L.isSource)
    pages['404.html'] = layout({
      title: tt('404.title'),
      path: '404.html',
      body: `<section class="intro"><h1>${th('404.heading')}</h1><p><a href="${url()}">${th('404.home')}</a></p>${langs
        .filter((l) => l !== L)
        .map((l) => `<p lang="${l.html}">${l.th('404.heading')} <a href="${pageUrl('', l)}">${l.th('404.home')}</a></p>`)
        .join('')}</section>`,
    });

  // RSS
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(site.title)}</title><link>${abs()}</link><description>${esc(site.tagline)}</description><language>${L.html}</language>
${changelog
  .slice(0, 30)
  .map(
    (e) => `<item><title>${th('rss.item', { date: e.date })}${e.summary ? ' — ' + esc(e.summary) : ''}</title><link>${abs('updates/#d' + e.date)}</link><guid isPermaLink="false">update-${L.prefix}${e.date}</guid><pubDate>${new Date(e.date + 'T09:00:00+09:00').toUTCString()}</pubDate><description>${esc(
      e.items.map((i) => `[${L.has(`type.${i.type}`) ? tt(`type.${i.type}`) : i.type}] ${i.text}`).join('\n')
    )}</description></item>`
  )
  .join('\n')}
</channel></rss>`;

  const files = Object.fromEntries(Object.entries(pages).map(([rel, html]) => [L.prefix + rel, html]));
  files[`${L.prefix}feed.xml`] = feed;
  files[`${L.prefix}weekly.xml`] = weekly.feed;
  // ko·missing 은 화면을 만들 때만 쓰는 값이라 뺀다
  files[`${L.prefix}data.json`] = JSON.stringify({ updated: lastUpdate, categories, tools: sortTools(tools).map(({ ko, missing, ...t }) => t) }, null, 1);
  return files;
}

// ── 출력 ───────────────────────────────────────────────────────
fs.rmSync(DIST, { recursive: true, force: true });
const write = (rel, content) => {
  const p = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
};
const pages = Object.assign({}, ...langs.map(renderSite));
for (const [rel, content] of Object.entries(pages)) write(rel, content);

// 정적 파일
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'src'))) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(DIST, f));

// sitemap / robots
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(pages)
  .filter((p) => p.endsWith('index.html'))
  .map((p) => p.replace(/index\.html$/, ''))
  .map((p) => `<url><loc>${SITE}${p}</loc><lastmod>${lastmod[p]}</lastmod></url>`)
  .join('\n')}
</urlset>`
);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
write('.nojekyll', '');

console.log(`클릭 가이드: ${baseTools.filter((t) => guides[t.id]).length}/${baseTools.length}개`);
const missingLogos = [...new Set(baseTools.filter((t) => !logoMap[t.logo]).map((t) => t.logo))];
console.log(`빌드 완료: 서비스 ${baseTools.length}개, 언어 ${langs.map((l) => l.id).join('·')}, 페이지 ${Object.keys(lastmod).length}개 → dist/`);
if (missingLogos.length) console.log(`로고 없음(${missingLogos.length}): ${missingLogos.join(', ')}  → npm run logos`);
