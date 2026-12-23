// 화제성(🔥) 점수: 최근 30일 커뮤니티 언급량 → data/hot.json
// 소스: 디시인사이드 통합검색, Hacker News(Algolia API), 해외·국내 커뮤니티 공개 RSS/API(scripts/lib/feeds.mjs)
// 디시는 검색 결과 첫 페이지가 며칠치를 덮는지로 30일 언급량을 추정한다 (많이 언급될수록 첫 페이지가 짧은 기간에 꽉 참).
// 피드는 지금 올라와 있는 글 중 이름이 나온 글 수를 그대로 센다.
// 클리앙은 robots.txt 가 검색(/service/search)을 금지해 2026-12-23 에 뺐다.
// 사용: node scripts/hot.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { politeGet, sleep } from './lib/http.mjs';
import { FEEDS, collectFeeds, mentions } from './lib/feeds.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data/hot.json');
const DAY = 86400e3;
const WINDOW = 30;
const WEIGHT = { dc: 0.45, hn: 0.3, intl: 0.25 };
const SRC = Object.keys(WEIGHT);

const terms = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hot-terms.json'), 'utf8'));
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { items: {} };

// 항목 → 화제성 키 (항목 id에 검색어가 있으면 id, 아니면 logo)
const keys = new Map();
for (const f of fs.readdirSync(path.join(ROOT, 'data/tools')).filter((f) => f.endsWith('.json'))) {
  for (const t of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tools', f), 'utf8'))) {
    if (t.status === 'ended') continue;
    const key = terms[t.id] ? t.id : t.logo;
    if (!keys.has(key)) keys.set(key, terms[key] || { ko: [], en: [t.platform.replace(/\s*[\(（].*?[\)）]/g, '').trim()] });
  }
}

async function get(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await politeGet(url, { timeout: 15000, headers: { 'accept-language': 'ko-KR,ko;q=0.9' } });
    if (r.status === 200) return r.body;
    if (r.error === 'robots') return null;
    await sleep(1500);
  }
  return null;
}

// 첫 페이지 결과들 → 30일 언급량 추정.
// 검색이 단어를 느슨하게 매칭하므로(예: "메타 뮤즈" → "던파 뮤즈") 제목·미리보기에 검색어가 그대로 있는 결과만 센다.
const norm = (s) => s.replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, '').toLowerCase();
function estimate(items, q, fullPage) {
  const now = Date.now();
  const needle = norm(q);
  const within = items.filter((i) => now - i.date <= WINDOW * DAY);
  if (!within.length) return 0;
  const relevant = within.filter((i) => norm(i.text).includes(needle)).length;
  if (within.length === items.length && items.length >= fullPage) {
    const span = Math.max((now - Math.min(...within.map((i) => i.date))) / DAY, 0.25);
    return Math.round((relevant * WINDOW) / span);
  }
  return relevant;
}

const SOURCES = {
  dc: {
    url: (q) => `https://search.dcinside.com/post/p/1/q/${encodeURIComponent(q)}`,
    parse: (html, q) => {
      const list = html.split('class="sch_result_list"')[1]?.split('</ul>')[0] ?? '';
      const items = list.split('<li>').slice(1).map((li) => {
        const m = li.match(/<span class="date_time">(\d{4})\.(\d{2})\.(\d{2}) (\d{2}):(\d{2})/);
        return m && { date: Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+09:00`), text: li.split('dsc_sub')[0] };
      }).filter(Boolean);
      return estimate(items, q, 20);
    },
  },
  hn: {
    url: (q) => `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(`"${q}"`)}&typoTolerance=false&hitsPerPage=0&numericFilters=created_at_i>${Math.floor((Date.now() - WINDOW * DAY) / 1000)}`,
    parse: (body) => JSON.parse(body).nbHits ?? null,
  },
};

// 소스별로 순차 + 간격 (사이트 부담 최소화), 소스끼리는 병렬
const feedsJob = collectFeeds(FEEDS.filter((f) => f.hot));
const jobs = { dc: [], hn: [] };
const results = {};
for (const [key, t] of keys) {
  results[key] = { dc: 0, hn: 0, intl: 0, failed: new Set() };
  for (const q of [...(t.ko || []), ...(t.en || [])]) jobs.dc.push([key, q]);
  for (const q of t.en || []) jobs.hn.push([key, q]);
}
let done = 0;
const okCount = { dc: 0, hn: 0, intl: 0 };
const total = jobs.dc.length + jobs.hn.length;
await Promise.all(
  Object.entries(jobs).map(async ([src, list]) => {
    let streak = 0; // 연속 실패. 막힌 소스를 끝까지 두드리지 않는다
    for (const [key, q] of list) {
      let n = null;
      if (streak < 8) {
        const body = await get(SOURCES[src].url(q));
        try { n = body == null ? null : SOURCES[src].parse(body, q); } catch {}
        streak = n == null ? streak + 1 : 0;
        await sleep(src === 'hn' ? 120 : 400);
      }
      if (n == null) results[key].failed.add(src);
      else results[key][src] += n, okCount[src]++;
      if (++done % 50 === 0) console.log(`  ${done}/${total}`);
    }
  })
);

const feeds = await feedsJob;
const posts = [...new Map(feeds.flatMap((f) => f.posts).map((p) => [p.link, p])).values()];
okCount.intl = posts.length;
for (const [key, t] of keys) {
  if (!posts.length) results[key].failed.add('intl');
  else for (const q of new Set([...(t.ko || []), ...(t.en || [])])) results[key].intl += mentions(posts, q);
}

const status = [
  `디시인사이드 검색 ${okCount.dc}/${jobs.dc.length}`,
  `Hacker News 검색 ${okCount.hn}/${jobs.hn.length}`,
  ...feeds.map((f) => `${f.region} ${f.name}: ${f.posts.length ? `글 ${f.posts.length}개` : '실패'}${f.errors.length ? ` (${f.errors.join(', ')})` : ''}`),
];
console.log(status.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### 화제성 수집\n\n${status.map((x) => `- ${x}`).join('\n')}\n`);

// 전부 막힌 환경(예: 외부 접속이 제한된 클라우드)에서는 옛 값에 오늘 날짜를 찍지 않는다
if (!SRC.some((x) => okCount[x])) {
  console.log('수집된 소스가 없어 data/hot.json 을 그대로 둡니다');
  process.exit(0);
}

// 실패한 소스는 이전 값 유지
const items = {};
for (const [key, r] of Object.entries(results)) {
  const old = prev.items?.[key] || {};
  items[key] = Object.fromEntries(SRC.map((x) => [x, r.failed.has(x) ? old[x] ?? 0 : r[x]]));
}
const max = Object.fromEntries(SRC.map((x) => [x, Math.max(1, ...Object.values(items).map((i) => i[x]))]));
for (const i of Object.values(items)) {
  i.score = +Object.entries(WEIGHT).reduce((sum, [x, w]) => sum + (w * Math.log1p(i[x])) / Math.log1p(max[x]), 0).toFixed(3);
}

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const failedCount = Object.values(results).filter((r) => r.failed.size).length;
fs.writeFileSync(
  OUT,
  JSON.stringify({ updated: today, windowDays: WINDOW, sources: ['디시인사이드', 'Hacker News', `해외 등 커뮤니티 ${feeds.filter((f) => f.posts.length).length}곳`], items: Object.fromEntries(Object.entries(items).sort((a, b) => b[1].score - a[1].score)) }, null, 1) + '\n'
);
const top = Object.entries(items).sort((a, b) => b[1].score - a[1].score).slice(0, 25);
console.log(`화제성 갱신: ${keys.size}개 (일부 소스 실패 ${failedCount}개 → 이전 값 사용)`);
for (const [k, v] of top) console.log(`${k.padEnd(24)} ${String(v.score).padEnd(6)} dc=${v.dc} hn=${v.hn} intl=${v.intl}`);
