// Reddit 앱(reddit-app/)이 하루 두 번 올리는 글 목록. 있고 새것이면 Reddit 자료로 쓰고, 아니면 null 을 돌려준다.
const URL_ = 'https://raw.githubusercontent.com/x0te/free-ai-reddit-feed/feed/reddit.json';
const FRESH = 30 * 3600e3; // 한 차례를 걸러도 쓸 수 있게
const LINK = /^https:\/\/www\.reddit\.com\/r\/(\w+)\/comments\/[a-z0-9]+\/$/i;

export async function readRedditFeed(sources, { fetcher = fetch, now = Date.now() } = {}) {
  let feed;
  try {
    const res = await fetcher(URL_, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    feed = await res.json();
  } catch { return null; }
  const age = now - Date.parse(feed?.updated);
  if (!(age > -3600e3 && age <= FRESH) || !Array.isArray(feed.posts)) return null;

  const results = sources.map((s) => ({ ...s, posts: [], errors: [] }));
  const bySub = new Map(results.map((r) => [r.sub.toLowerCase(), r]));
  for (const p of feed.posts) {
    const r = bySub.get(String(p?.link).match(LINK)?.[1]?.toLowerCase());
    const date = Date.parse(p?.date);
    if (!r || typeof p.title !== 'string' || !p.title || Number.isNaN(date)) continue;
    // 앱이 고를 때와 같은 기준: AI 전문 게시판은 제목에 AI 가 없어도 된다
    r.posts.push({ title: p.title.replace(/\s+/g, ' ').slice(0, 200), link: p.link, date, text: r.topic === 'ai' ? 'AI' : '' });
  }
  return { status: 'ok', via: 'app', updated: feed.updated, read: feed.read, total: feed.subreddits, results };
}
