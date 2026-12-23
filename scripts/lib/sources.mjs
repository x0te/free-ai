// data/sources/*.json 읽기와 검사. 형식 설명은 data/sources/README.md
import fs from 'node:fs';
import path from 'node:path';

export const FEED_METHODS = ['rss', 'atom', 'json'];
const METHODS = [...FEED_METHODS, 'search-only', 'reddit-api'];
const isUrl = (u) => typeof u === 'string' && /^https?:\/\//.test(u) && URL.canParse(u);
export const urlsOf = (s) => (s.url == null ? [] : [s.url].flat());

const countryNames = new Intl.DisplayNames(['ko'], { type: 'region', fallback: 'none' });
export const countryName = (c) => (c === 'ZZ' ? '여러 나라' : countryNames.of(c) || c);
export const flag = (c) => (c === 'ZZ' ? '🌐' : String.fromCodePoint(...[...c].map((x) => 0x1f1a5 + x.charCodeAt(0))));

// 문제 목록 (빈 배열이면 정상)
export function sourceProblems(s) {
  const p = [];
  if (!s || typeof s !== 'object') return ['객체가 아님'];
  for (const k of ['name', 'lang']) if (typeof s[k] !== 'string' || !s[k].trim()) p.push(`${k} 누락`);
  if (!/^[A-Z]{2}$/.test(s.country || '') || (s.country !== 'ZZ' && !countryNames.of(s.country))) p.push(`country 가 ISO 두 글자가 아님: ${s.country}`);
  if (!METHODS.includes(s.method)) p.push(`method 가 잘못됨: ${s.method}`);
  if (!isUrl(s.home)) p.push('home 주소가 잘못됨');
  if (!Array.isArray(s.query) || !s.query.length || s.query.some((q) => typeof q !== 'string' || !q.trim())) p.push('query 는 검색어 배열');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.checked || '')) p.push('checked 는 YYYY-MM-DD');
  if (FEED_METHODS.includes(s.method)) {
    const u = urlsOf(s);
    if (!u.length || u.length > 10 || !u.every(isUrl)) p.push('url 이 없거나 잘못됨 (1~10개)');
    if (u.some((x) => /(^|\.)(reddit\.com|redd\.it)$/i.test(URL.parse(x)?.hostname || ''))) p.push('Reddit 은 reddit-api 로 적는다');
  } else if (s.url != null) p.push(`${s.method} 에는 url 을 적지 않는다`);
  if (s.method === 'json') for (const k of ['items', 'title', 'link', 'date']) if (typeof s.json?.[k] !== 'string') p.push(`json.${k} 누락`);
  if (s.method === 'reddit-api' && !/^[A-Za-z0-9_]{2,21}$/.test(s.sub || '')) p.push('sub 가 잘못됨');
  return p;
}

const keysOf = (s) => (s.method === 'reddit-api' ? [`r/${String(s.sub).toLowerCase()}`] : urlsOf(s));

// 잘못된 파일이나 항목은 건너뛰고 problems 에 남긴다. 한 파일의 실수로 수집 전체가 멈추지 않게 한다.
export function loadSources(dir, only) {
  const sources = [];
  const problems = [];
  const seen = new Map();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort((a, b) => (b === 'base.json') - (a === 'base.json') || a.localeCompare(b))) {
    const region = file.replace(/\.json$/, '');
    if (only && !only.includes(region)) continue;
    let list;
    try {
      list = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
      if (!Array.isArray(list)) throw new Error('배열이 아님');
    } catch (e) {
      problems.push(`${file}: ${e.message}`);
      continue;
    }
    for (const s of list) {
      const bad = sourceProblems(s);
      if (bad.length) { problems.push(`${file} → ${s?.name || '(이름 없음)'}: ${bad.join(', ')}`); continue; }
      const dup = keysOf(s).filter((k) => seen.has(k));
      if (dup.length) problems.push(`${file} → ${s.name}: ${seen.get(dup[0])} 와 중복 (${dup[0]})`);
      const fresh = keysOf(s).filter((k) => !seen.has(k));
      if (dup.length && !fresh.length) continue;
      for (const k of fresh) seen.set(k, `${file} ${s.name}`);
      sources.push({ ...s, region, ...(FEED_METHODS.includes(s.method) ? { url: fresh } : {}) });
    }
  }
  return { sources, problems };
}
