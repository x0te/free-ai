// 로그인 없이 공개된 커뮤니티 RSS/API. hot: true 는 화제성 점수에도 쓴다 (매체 기사는 새 글 목록에만).
// 넣지 않은 곳: Reddit(robots 전면 금지), Lobsters(robots 금지), 5ch·Linux.do·Dcard·知乎(봇 차단), 클리앙 검색(robots 금지),
// PTT·البوابة التقنية(aitnews)(집 회선에서는 열리지만 GitHub Actions 에서 거부, 2026-12-23).
import { politeGet, decode, sleep } from './http.mjs';

export const FEEDS = [
  { id: 'producthunt', region: '영어권', name: 'Product Hunt', hot: true, urls: ['https://www.producthunt.com/feed'] },
  { id: 'devto', region: '영어권·인도', name: 'DEV', hot: true, urls: ['https://dev.to/feed/tag/ai', 'https://dev.to/feed/tag/generativeai'] },
  { id: 'v2ex', region: '중국', name: 'V2EX', hot: true, urls: ['openai', 'claude', 'create', 'share', 'promotions', 'free'].map((n) => `https://www.v2ex.com/feed/${n}.xml`) },
  { id: 'sspai', region: '중국', name: '少数派', urls: ['https://sspai.com/feed'] },
  { id: 'zenn', region: '일본', name: 'Zenn', hot: true, urls: ['ai', '生成ai', 'llm'].map((n) => `https://zenn.dev/topics/${encodeURIComponent(n)}/feed`) },
  { id: 'qiita', region: '일본', name: 'Qiita', hot: true, urls: ['ai', '生成ai', 'llm'].map((n) => `https://qiita.com/tags/${encodeURIComponent(n)}/feed`) },
  { id: 'hatena', region: '일본', name: 'はてなブックマーク IT', hot: true, urls: ['https://b.hatena.ne.jp/hotentry/it.rss'] },
  { id: 'geeknews', region: '한국', name: 'GeekNews', hot: true, urls: ['https://news.hada.io/rss/news'] },
  { id: 'habr', region: '러시아', name: 'Habr AI', hot: true, urls: ['https://habr.com/ru/rss/hubs/artificial_intelligence/articles/all/'] },
  { id: 'vc', region: '러시아', name: 'VC.ru', hot: true, urls: ['https://vc.ru/rss/all'] },
  { id: 'heise', region: '독일', name: 'heise', urls: ['https://www.heise.de/rss/heise-top-atom.xml'] },
  { id: 'computerbase', region: '독일', name: 'ComputerBase', urls: ['https://www.computerbase.de/rss/news.xml'] },
  { id: 'journalduhacker', region: '프랑스', name: 'Journal du hacker', hot: true, urls: ['https://www.journalduhacker.net/newest.rss'] },
  { id: 'korben', region: '프랑스', name: 'Korben', urls: ['https://korben.info/feed'] },
  { id: 'genbeta', region: '스페인어권', name: 'Genbeta', urls: ['https://www.genbeta.com/index.xml'] },
  { id: 'xataka', region: '스페인어권', name: 'Xataka', urls: ['https://www.xataka.com/feedburner.xml'] },
  { id: 'tabnews', region: '브라질', name: 'TabNews', hot: true, json: true, urls: [1, 2, 3].map((p) => `https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=100&page=${p}`) },
  { id: 'tecnoblog', region: '브라질', name: 'Tecnoblog', urls: ['https://tecnoblog.net/feed/'] },
  { id: 'viblo', region: '베트남', name: 'Viblo', hot: true, urls: ['https://viblo.asia/rss'] },
  { id: 'tinhte', region: '베트남', name: 'Tinh tế', hot: true, urls: ['https://tinhte.vn/rss'] },
  { id: 'devto-id', region: '인도네시아', name: 'DEV #indonesia', hot: true, urls: ['https://dev.to/feed/tag/indonesia'] },
  { id: 'webtekno', region: '터키', name: 'Webtekno', urls: ['https://www.webtekno.com/rss.xml'] },
  { id: 'arabhardware', region: '아랍권', name: 'عرب هاردوير', urls: ['https://arabhardware.net/feed'] },
  { id: 'blognone', region: '태국', name: 'Blognone', urls: ['https://www.blognone.com/atom.xml'] },
  { id: 'wykop', region: '폴란드', name: 'Wykop', hot: true, urls: ['https://wykop.pl/rss'] },
];

const unwrap = (s) => decode(decode((s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

export function parseFeed(xml) {
  return xml.split(/<(?:item|entry)(?=[\s>])/).slice(1).map((b) => {
    const tag = (names) => b.match(new RegExp(`<(?:${names})(?:\\s[^>]*)?>([\\s\\S]*?)</(?:${names})>`))?.[1];
    const link = unwrap(tag('link')) || decode((b.match(/<link[^>]*rel=["']alternate["'][^>]*>/) || b.match(/<link[^>]*>/) || [''])[0].match(/href=["']([^"']+)["']/)?.[1] || '');
    const date = Date.parse(unwrap(tag('pubDate|published|dc:date|updated')));
    return { title: unwrap(tag('title')), link: link.replace(/#reply\d*$/, ''), date: Number.isNaN(date) ? null : date, text: unwrap(tag('description|summary|content:encoded|content')) };
  }).filter((p) => p.title && /^https?:\/\//.test(p.link));
}

const parseTabnews = (body) =>
  JSON.parse(body).filter((p) => p.title).map((p) => ({ title: p.title, link: `https://www.tabnews.com.br/${p.owner_username}/${p.slug}`, date: Date.parse(p.published_at), text: '' }));

// 커뮤니티끼리는 병렬, 한 커뮤니티 안에서는 순차. 하나가 실패해도 나머지는 그대로 돌려준다.
export async function collectFeeds(list = FEEDS, get = politeGet) {
  return Promise.all(list.map(async (f) => {
    const posts = new Map();
    const errors = [];
    for (const [i, url] of f.urls.entries()) {
      if (i) await sleep(1500);
      try {
        const r = await get(url);
        if (r.error || r.status !== 200) { errors.push(r.error ? `${r.error}${r.detail ? ` ${r.detail}` : ''}` : `HTTP ${r.status}`); continue; }
        const parsed = f.json ? parseTabnews(r.body) : parseFeed(r.body);
        if (!parsed.length) errors.push('글 없음');
        for (const p of parsed) posts.set(p.link, p);
      } catch (e) {
        errors.push(e.message.slice(0, 80));
      }
    }
    return { ...f, posts: [...posts.values()], errors };
  }));
}

const FREE = /\bfree\b|\bfreebies?\b|no credit card|무료|공짜|免费|免費|白嫖|无料|無料|бесплатн|kostenlos|gratuit|\bgratis\b|\bgrátis\b|\bgratuito|miễn phí|ücretsiz|bedava|مجان|ฟรี|darmow/i;
const AI = /\bAI\b|\bIA\b|\bKI\b|(?<![а-яё])ИИ(?![а-яё])|нейросет|\bLLM|GPT|Claude|Gemini|人工智能|生成|模型|モデル|yapay zeka|ذكاء|trí tuệ|인공지능|생성/i;
export const isFreeAiPost = (p) => AI.test(p.title) && FREE.test(p.title + ' ' + p.text.slice(0, 300));
// 단어 경계를 지켜 센다 ("Krea" 가 "Kreativ" 에 걸리지 않게). 한중일 글자는 띄어쓰기 없이 붙으므로 경계로 본다 ("Geminiの")
const W = '[\\p{Script=Latin}\\p{Script=Cyrillic}\\p{N}]';
export const mentions = (posts, term) => {
  const re = new RegExp(`(?<!${W})${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!${W})`, 'iu');
  return posts.filter((p) => re.test(p.title + ' ' + p.text)).length;
};
