// 공개 RSS·Atom·JSON 읽기와 "무료 AI" 글 고르기. 출처 목록은 data/sources/*.json
import { politeGet, robotsFor, decode, sleep } from './http.mjs';
import { urlsOf } from './sources.mjs';

const unwrap = (s) => decode(decode((s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const toDate = (v) => {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' || /^\d{9,13}$/.test(v) ? Number(v) * (Number(v) < 1e11 ? 1000 : 1) : Date.parse(v);
  return Number.isNaN(n) ? null : n;
};
const absolute = (link, base) => {
  const u = URL.parse(link, base);
  return u && /^https?:$/.test(u.protocol) ? u.href.replace(/#reply\d*$/, '') : '';
};

export function parseFeed(xml, base) {
  return xml.split(/<(?:item|entry)(?=[\s>])/).slice(1).map((b) => {
    const tag = (names) => b.match(new RegExp(`<(?:${names})(?:\\s[^>]*)?>([\\s\\S]*?)</(?:${names})>`))?.[1];
    const href = decode((b.match(/<link[^>]*rel=["']alternate["'][^>]*>/) || b.match(/<link[^>]*>/) || [''])[0].match(/href=["']([^"']+)["']/)?.[1] || '');
    return {
      title: unwrap(tag('title')),
      link: absolute(unwrap(tag('link')) || href, base),
      date: toDate(unwrap(tag('pubDate')) || unwrap(tag('published')) || unwrap(tag('dc:date')) || unwrap(tag('updated'))),
      text: unwrap(tag('description|summary|content:encoded|content')).slice(0, 2000),
    };
  }).filter((p) => p.title && p.link);
}

const at = (o, p) => (p === '' ? o : p.split('.').reduce((v, k) => v?.[k], o));
export function parseJson(body, map, base) {
  const items = at(JSON.parse(body), map.items);
  if (!Array.isArray(items)) throw new Error(`json.items 경로에 배열이 없음: "${map.items}"`);
  return items.map((it) => {
    let complete = true;
    const raw = map.link.includes('{')
      ? map.link.replace(/\{([^}]+)\}/g, (_, k) => { const v = at(it, k); if (v == null) complete = false; return encodeURIComponent(v ?? ''); })
      : at(it, map.link);
    return {
      title: unwrap(String(at(it, map.title) ?? '')),
      link: complete && raw ? absolute(String(raw), base) : '',
      date: toDate(at(it, map.date)),
      text: map.text ? unwrap(String(at(it, map.text) ?? '')).slice(0, 2000) : '',
    };
  }).filter((p) => p.title && p.link);
}

export const fillUrl = (url, now = Date.now()) => {
  const since = now - 2 * 86400e3;
  return url.replaceAll('{since}', Math.floor(since / 1000)).replaceAll('{since_date}', new Date(since).toISOString().slice(0, 10));
};

const REASON = { robots: 'robots.txt 금지', 'robots-unreachable': 'robots.txt 확인 실패', network: '연결 실패', redirects: '리디렉션 반복' };
const LATE = '작업 제한 시간 초과로 건너뜀';

// 출처마다 { ...source, posts, errors }. 같은 호스트는 한 번에 하나씩 간격을 두고, 호스트끼리는 병렬로 읽는다.
// 한 곳이 실패하거나 늦어도 나머지 결과는 그대로 돌려준다.
export async function collectFeeds(sources, { get = politeGet, concurrency = 24, budget = 10 * 60e3, urlLimit = 45e3, gap = 1500, retryWait = 3000 } = {}) {
  const deadline = Date.now() + budget;
  const results = sources.map((s) => ({ ...s, posts: [], errors: [] }));
  const hosts = new Map();
  for (const r of results) for (const url of urlsOf(r)) {
    const h = new URL(url).host;
    hosts.set(h, [...(hosts.get(h) || []), [r, url]]);
  }

  const readOne = async (r, url) => {
    const target = fillUrl(url);
    let res = await get(target, { timeout: 15000 });
    if (res.error === 'network' || res.status >= 500) { await sleep(retryWait); res = await get(target, { timeout: 15000 }); }
    if (res.error) throw new Error(REASON[res.error] + (res.detail ? ` (${res.detail})` : ''));
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const posts = r.method === 'json' ? parseJson(res.body, r.json, r.home) : parseFeed(res.body, r.home);
    if (!posts.length) {
      // 조건 검색 API 는 0건이 정상일 수 있다. 피드가 비었거나 피드가 아니면 실패로 남긴다
      if (r.method === 'json') return [];
      throw new Error(/<(rss|feed|rdf:RDF)[\s>]/i.test(res.body) ? '글 없음' : '피드가 아닌 응답');
    }
    return posts;
  };

  const queue = [...hosts.values()].sort((a, b) => b.length - a.length);
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let list; (list = queue.shift()); ) {
      for (const [i, [r, url]] of list.entries()) {
        if (i && Date.now() < deadline) {
          const delay = get === politeGet ? ((await robotsFor(new URL(url).origin)).delay || 0) * 1000 : 0;
          const wait = Math.max(delay, gap);
          if (Date.now() + wait < deadline) await sleep(wait);
          else { r.errors.push(LATE); continue; }
        }
        if (Date.now() >= deadline) { r.errors.push(LATE); continue; }
        let timer;
        const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error('응답 제한 시간 초과')), urlLimit); });
        try {
          r.posts.push(...(await Promise.race([readOne(r, url), limit])));
        } catch (e) {
          r.errors.push(String(e.message).slice(0, 100));
        } finally { clearTimeout(timer); }
      }
    }
  }));
  for (const r of results) r.posts = [...new Map(r.posts.map((p) => [p.link, p])).values()];
  return results;
}

const FREE = new RegExp([
  '\\bfree(?![- ]?(?:lanc|dom|bsd|style|ze|zing|range))\\b', '\\bfreebies?\\b', 'no credit card', '무료', '공짜', '免费', '免費', '白嫖', '薅羊毛', '无料', '無料', 'タダで',
  'бесплатн', 'безкоштовн', 'безплатн', 'besplatn', 'kostenlos', 'kostenfrei', 'gratuit', '\\bgratis\\b', 'grátis', 'miễn phí', 'ücretsiz', 'bedava', 'مجان', 'رایگان', 'مفت', 'חינם', 'בחינם',
  'ฟรี', 'darmow', '\\bzdarma\\b', '\\bzadarmo\\b', 'ingyen', '\\bilmai', 'δωρεάν', 'मुफ्त', 'मुफ़्त', 'फ्री', 'বিনামূল্যে', 'ফ্রি', 'இலவச', 'ఉచిత', '\\bpercuma\\b', '\\blibreng\\b', '\\bpulsuz\\b', '\\btegin\\b', 'тегін',
].join('|'), 'i');
const AI = new RegExp([
  '\\b(?:gen)?AI\\b', '\\bA\\.I\\.', '\\bIA\\b', '\\bKI\\b', '\\bLLMs?\\b', '(?<![а-яё])(?:ИИ|ШІ)(?![а-яёі])', 'нейросет', 'нейромереж', 'искусственн\\S* интеллект', 'штучн\\S* інтелект',
  'GPT', 'Claude', 'Gemini', 'Copilot', 'DeepSeek', 'Qwen', '\\bGrok\\b', '\\bKimi\\b', 'Midjourney', 'Stable Diffusion', '\\bSuno\\b', '\\bUdio\\b', '\\bKling\\b', '\\bVeo\\b', '\\bSora\\b', 'Seedance', 'Seedream', 'Dreamina', 'Hailuo', 'ElevenLabs', 'Perplexity', 'NotebookLM', 'Nano Banana', 'OpenRouter', 'Hugging ?Face', '\\bOllama\\b', '\\bCursor\\b',
  '人工智能', '人工智慧', '人工知能', '大模型', '生成式', '生图', '生圖', 'AIGC', '豆包', '可灵', '即梦', '通义', '인공지능', '생성형', '챗봇', '제미나이', '클로드', '챗지피티',
  'inteligencia artificial', 'inteligência artificial', 'intelligence artificielle', 'intelligenza artificiale', 'künstliche\\S* intelligenz', 'kunstmatige intelligentie', 'sztuczn\\S* inteligencj', 'umělá inteligence', 'mesterséges intelligencia', 'inteligență artificială', 'τεχνητή νοημοσύνη',
  'yapay zek[aâ]', 'süni intellekt', 'trí tuệ nhân tạo', 'kecerdasan buatan', 'ذكاء (?:ال)?اصطناعي', 'الذكاء الاصطناعي', 'هوش مصنوعی', 'בינה מלאכותית', 'ปัญญาประดิษฐ์', 'एआई', 'कृत्रिम बुद्धि', 'কৃত্রিম বুদ্ধি', 'এআই',
].join('|'), 'i');
export const isFreeAiPost = (p) => {
  const lead = p.text.slice(0, 300);
  return (AI.test(p.title) && FREE.test(p.title + ' ' + lead)) || (FREE.test(p.title) && AI.test(lead));
};
// 단어 경계를 지켜 센다 ("Krea" 가 "Kreativ" 에 걸리지 않게). 한중일 글자는 띄어쓰기 없이 붙으므로 경계로 본다 ("Geminiの")
const W = '[\\p{Script=Latin}\\p{Script=Cyrillic}\\p{N}]';
export const termRegex = (term) => new RegExp(`(?<!${W})${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!${W})`, 'iu');
export const mentions = (posts, term) => {
  const re = termRegex(term);
  return posts.filter((p) => re.test(p.title + ' ' + p.text)).length;
};
