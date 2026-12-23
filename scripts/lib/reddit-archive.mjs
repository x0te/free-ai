// Reddit 공식 API 키가 없을 때 쓰는 대체 출처: 공개 아카이브 Arctic Shift (https://github.com/ArthurHeitmann/arctic_shift).
// Reddit 이 승인한 서비스가 아닌 제3자 아카이브라 언제든 끊길 수 있고, 글이 며칠 늦게 들어온다.
// 끄기: .github/workflows/community.yml 의 REDDIT_ARCHIVE 를 'off' 로 바꾼다.
import { politeGet, sleep } from './http.mjs';
import { isFreeAiPost } from './feeds.mjs';

const API = 'https://arctic-shift.photon-reddit.com/api/posts/search';
const DAY = 86400e3;
export const ARCHIVE_DAYS = 14;
export const MAX_PER_DAY = 20; // 재시도까지 합친 하루 요청 수
const MAX_PER_RUN = 10;
const WORD = { id: 'gratis', 'pt-BR': 'grátis' };

// state: { day, used, next, hits } — 하루 요청 수와 다음에 볼 게시판 순서를 이어 간다
export async function collectArchive(sources, prev = {}, { env = process.env, get = politeGet, gap = 3000, now = Date.now() } = {}) {
  const fresh = (h) => now - h.date <= ARCHIVE_DAYS * DAY;
  const hits = new Map((prev.hits || []).filter(fresh).map((h) => [h.link, h]));
  const day = new Date(now).toISOString().slice(0, 10);
  const state = { day, used: prev.day === day ? prev.used || 0 : 0, next: prev.next || 0 };
  const done = (status, extra = {}) => ({ status, ok: 0, tried: 0, requests: 0, errors: [], ...extra, state: { ...state, hits: [...hits.values()].sort((a, b) => b.date - a.date) } });
  if (env.REDDIT_ARCHIVE !== 'on' || !sources.length) return done('off');

  let requests = 0;
  let ok = 0;
  let tried = 0;
  let streak = 0;
  const errors = [];
  const room = () => requests < MAX_PER_RUN && state.used < MAX_PER_DAY;
  while (room() && tried < sources.length && streak < 3) {
    const s = sources[state.next % sources.length];
    state.next = (state.next + 1) % sources.length;
    tried++;
    // 본문·댓글·작성자는 요청하지도 저장하지도 않는다
    const q = new URLSearchParams({ subreddit: s.sub, title: WORD[s.lang] || 'free', after: `${ARCHIVE_DAYS}d`, limit: '50', sort: 'desc', fields: 'id,title,created_utc,subreddit,over_18' });
    let posts = null;
    let error = '';
    for (let attempt = 0; attempt < 2 && !posts && room(); attempt++) {
      if (requests) await sleep(gap * (attempt + 1));
      requests++;
      state.used++;
      const r = await get(`${API}?${q}`, { timeout: 25000 });
      if (r.status === 200) {
        try { posts = JSON.parse(r.body).data; } catch {}
        if (Array.isArray(posts)) break;
        posts = null;
        error = '응답 형식이 다름';
      } else error = r.error || `HTTP ${r.status}`;
      if (r.status === 429 || r.error === 'robots') { streak = 3; break; }
    }
    if (!posts) { errors.push(`${s.name} ${error}`); streak++; continue; }
    ok++;
    streak = 0;
    for (const p of posts) {
      const date = p.created_utc * 1000;
      if (p.over_18 || !/^[a-z0-9]+$/i.test(p.id || '') || !p.title || !(now - date <= ARCHIVE_DAYS * DAY)) continue;
      // AI 전문 게시판은 제목에 AI 가 없어도 된다
      if (!isFreeAiPost({ title: p.title, text: s.topic === 'ai' ? 'AI' : '' })) continue;
      const link = `https://www.reddit.com/r/${s.sub}/comments/${p.id}/`;
      hits.set(link, { title: p.title.slice(0, 200), link, date, country: s.country, source: s.name });
    }
  }
  return done(ok ? 'ok' : 'failed', { ok, tried, requests, errors });
}
