// Reddit 기본 경로: 공개 아카이브 Arctic Shift (https://github.com/ArthurHeitmann/arctic_shift).
// Reddit 이 승인한 서비스가 아닌 제3자 아카이브라 언제든 끊길 수 있고, 글이 며칠 늦게 들어온다.
// 끄기: .github/workflows/community.yml 의 REDDIT_ARCHIVE 를 'off' 로 바꾼다.
import { politeGet, sleep } from './http.mjs';
import { isFreeAiPost } from './feeds.mjs';

const API = 'https://arctic-shift.photon-reddit.com/api/posts/search';
const DAY = 86400e3;
export const ARCHIVE_DAYS = 14;
export const MAX_PER_DAY = 150; // 재시도까지 합친 하루(KST) 요청 수
const MAX_PER_RUN = 75; // 하루 두 번 실행
const MAX_STREAK = 5; // 요청이 연속으로 이만큼 실패하면 그날은 멈춘다
const WORD = { id: 'gratis', 'pt-BR': 'grátis' };

// state: { day, used, stopped, next, latest, hits } — 하루 요청 수, 그날 멈춤, 다음에 볼 게시판 순서, 받은 글 중 마지막 날짜
export async function collectArchive(sources, prev = {}, { env = process.env, get = politeGet, gap = 2000, now = Date.now(), budget = 8 * 60e3 } = {}) {
  const deadline = Date.now() + budget;
  const recent = (date) => now - date <= ARCHIVE_DAYS * DAY && date <= now + DAY;
  const hits = new Map((prev.hits || []).filter((h) => recent(h.date)).map((h) => [h.link, h]));
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const same = prev.day === day;
  const state = { day, used: same ? prev.used || 0 : 0, stopped: same ? prev.stopped || '' : '', next: prev.next || 0, latest: prev.latest || null };
  const run = { ok: 0, tried: 0, requests: 0, failures: 0, errors: [] };
  const done = (status) => ({ status, ...run, state: { ...state, hits: [...hits.values()].sort((a, b) => b.date - a.date) } });
  if (env.REDDIT_ARCHIVE !== 'on' || !sources.length) return done('off');

  let streak = 0;
  const room = () => !state.stopped && run.requests < MAX_PER_RUN && state.used < MAX_PER_DAY && Date.now() < deadline;
  while (room() && run.tried < sources.length) {
    const s = sources[state.next % sources.length];
    state.next = (state.next + 1) % sources.length;
    run.tried++;
    // 본문·댓글·작성자는 요청하지도 저장하지도 않는다
    const q = new URLSearchParams({ subreddit: s.sub, title: WORD[s.lang] || 'free', after: `${ARCHIVE_DAYS}d`, limit: '50', sort: 'desc', fields: 'id,title,created_utc,subreddit,over_18' });
    let posts = null;
    let error = '';
    for (let attempt = 0; attempt < 2 && !posts && room(); attempt++) {
      if (run.requests) await sleep(gap);
      run.requests++;
      state.used++;
      const r = await get(`${API}?${q}`, { timeout: 25000 });
      if (r.status === 200) {
        try { posts = JSON.parse(r.body).data; } catch {}
        if (!Array.isArray(posts)) { posts = null; error = '응답 형식이 다름'; }
      } else error = r.error ? `연결 실패 (${r.error})` : `HTTP ${r.status}`;
      if (posts) { streak = 0; break; }
      run.failures++;
      if (r.status === 429 || r.error === 'robots') state.stopped = `${error} 로 중단`;
      else if (++streak >= MAX_STREAK) state.stopped = `연속 ${MAX_STREAK}번 실패로 중단 (${error})`;
    }
    if (!posts) { run.errors.push(`${s.name} ${error}`); continue; }
    run.ok++;
    for (const p of posts) {
      const date = p.created_utc * 1000;
      if (!(date <= now + DAY)) continue;
      state.latest = Math.max(state.latest || 0, date);
      if (p.over_18 || !/^[a-z0-9]+$/i.test(p.id || '') || !p.title || !recent(date)) continue;
      // AI 전문 게시판은 제목에 AI 가 없어도 된다
      if (!isFreeAiPost({ title: p.title, text: s.topic === 'ai' ? 'AI' : '' })) continue;
      const link = `https://www.reddit.com/r/${s.sub}/comments/${p.id}/`;
      hits.set(link, { title: p.title.slice(0, 200), link, date, country: s.country, source: s.name });
    }
  }
  return done(run.ok ? 'ok' : 'failed');
}
