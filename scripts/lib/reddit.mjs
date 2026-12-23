// Reddit 공식 Data API (OAuth, 앱 전용 읽기). 키가 없으면 아무 요청도 하지 않는다.
// robots.txt 가 웹 페이지 수집을 금지하므로 www.reddit.com 의 페이지·RSS·.json 은 절대 읽지 않는다.
import { sleep } from './http.mjs';

const REPO = 'https://github.com/x0te/free-ai';
// 한도는 클라이언트당 분당 100회. 여유를 두고 분당 약 50회로 돈다
const GAP = 1200;

export const redditUserAgent = (user) => `web:today.free-ai.collector:v1.0 (${user ? `by /u/${user}` : `contact ${REPO}`})`;

export async function collectReddit(sources, { env = process.env, fetcher = fetch, gap = GAP, budget = 5 * 60e3 } = {}) {
  const id = env.REDDIT_CLIENT_ID;
  const secret = env.REDDIT_CLIENT_SECRET;
  if (!sources.length || !id || !secret) return { status: 'skipped', results: [] };
  const deadline = Date.now() + budget;
  const ua = redditUserAgent(env.REDDIT_USERNAME);
  const results = sources.map((s) => ({ ...s, posts: [], errors: [] }));
  const fail = (reason) => { for (const r of results) if (!r.posts.length && !r.errors.length) r.errors.push(reason); return { status: 'failed', reason, results }; };

  let token;
  try {
    const res = await fetcher('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'user-agent': ua, authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    // 응답 본문은 기록하지 않는다 (키 관련 정보가 로그에 남지 않게)
    if (!res.ok) return fail(`로그인 실패 HTTP ${res.status}`);
    token = (await res.json()).access_token;
    if (!token) return fail('로그인 응답에 토큰이 없음');
  } catch (e) {
    return fail(`로그인 연결 실패 (${e.name})`);
  }

  for (const [i, r] of results.entries()) {
    if (i) await sleep(gap);
    if (Date.now() >= deadline) return fail('작업 제한 시간 초과로 건너뜀');
    try {
      const res = await fetcher(`https://oauth.reddit.com/r/${r.sub}/new?limit=100&raw_json=1`, {
        signal: AbortSignal.timeout(20000),
        redirect: 'error',
        headers: { 'user-agent': ua, authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 429) return fail(`HTTP ${res.status} 로 중단`);
      if (!res.ok) { r.errors.push(`HTTP ${res.status}`); continue; }
      const list = (await res.json())?.data?.children || [];
      r.posts = list.map((c) => c.data).filter((d) => d?.title && !d.over_18 && !d.stickied && !d.removed_by_category).map((d) => ({
        title: d.title, link: `https://www.reddit.com${d.permalink}`, date: d.created_utc * 1000, text: (d.selftext || '').slice(0, 2000),
      }));
      const left = Number(res.headers.get('x-ratelimit-remaining') ?? 100);
      const reset = Number(res.headers.get('x-ratelimit-reset') ?? 0);
      if (left < 5) {
        if (Date.now() + reset * 1000 >= deadline) return fail('호출 한도에 가까워 중단');
        await sleep(reset * 1000);
      }
    } catch (e) {
      r.errors.push(`연결 실패 (${e.name})`);
    }
  }
  return { status: results.some((r) => r.posts.length) ? 'ok' : 'failed', results };
}
