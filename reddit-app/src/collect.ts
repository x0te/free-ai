// 하루 두 번, 공개 게시판의 새 글 가운데 "무료 AI" 글의 제목·링크·날짜·게시판만 모아 GitHub 에 파일 하나로 쓴다.
// 요청 하나는 30초까지라 1분 간격의 짧은 단계로 나눠 돈다: read(새 글) → check(지워진 글 확인) → export(내보내기).
import { isFreeAiPost } from './generated/free-ai.mjs';

export const REPO = 'x0te/free-ai-reddit-feed';
export const BRANCH = 'feed';
export const FILE = 'reddit.json';
export const KEEP_DAYS = 14;

const DAY = 86400e3;
const FIRST_LOOKBACK = 3 * DAY; // 처음 실행하거나 오래 쉬었을 때 거슬러 올라갈 범위
const MAX_PER_SUB = 300;
const MAX_POSTS = 1500;
const STEP_BUDGET = 17e3; // 이 시간이 지나면 새 요청을 시작하지 않고 다음 단계로 넘긴다
const CALL_TIMEOUT = 7e3;
const EXPORT_TIMEOUT = 5e3; // 요청 최대 4번
const READ_GAP = 400;
const CHECK_BATCH = 4;
const MAX_STEPS = 150;
const STALLED = 5 * 60e3;

export type RedditPost = {
  id: string; title: string; createdAt: Date; nsfw: boolean; quarantined: boolean;
  removed: boolean; spam: boolean; removedByCategory: string | undefined; authorName: string;
};
export type Deps = {
  subreddits: { name: string; ai: boolean }[];
  store: { get(key: string): Promise<string | undefined>; set(key: string, value: string): Promise<unknown>; count(key: string): Promise<number> };
  listNew(subreddit: string, limit: number): AsyncIterable<RedditPost>;
  getPost(id: string): Promise<RedditPost>;
  schedule(data: { cycle: string; n: number }, runAt: Date): Promise<unknown>;
  token(): Promise<string | undefined>;
  fetch: typeof fetch;
  now(): number;
  sleep(ms: number): Promise<void>;
  log(line: string): void;
};

type Saved = { title: string; date: number; sub: string; seen: string; miss?: number };
type Posts = Record<string, Saved>;
type Cycle = {
  id: string; start: number; since: number; at: number; phase: 'read' | 'check' | 'export' | 'done';
  next: number; read: number; failed: string[]; removed: number; ids: string[];
};

const load = async <T>(d: Deps, key: string): Promise<T | undefined> => {
  const raw = await d.store.get(key);
  return raw ? (JSON.parse(raw) as T) : undefined;
};
const save = (d: Deps, key: string, value: unknown) => d.store.set(key, JSON.stringify(value));

async function withTimeout<T>(work: Promise<T>, ms = CALL_TIMEOUT): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('시간 초과')), ms); });
  try { return await Promise.race([work, limit]); } finally { clearTimeout(timer); }
}

// 작성자 이름은 "[deleted]" 인지 보는 데만 쓰고 저장하지 않는다
const unusable = (p: RedditPost) =>
  p.nsfw || p.quarantined || p.removed || p.spam || !!p.removedByCategory || p.authorName === '[deleted]' || p.title === '[deleted by user]';

// force: 앱이 새로 설치·업그레이드되면 이전 버전이 돌던 것을 버리고 새로 시작한다
export async function start(d: Deps, { force = false } = {}): Promise<boolean> {
  const now = d.now();
  const prev = await load<Cycle>(d, 'cycle');
  if (!force && prev && prev.phase !== 'done' && now - prev.at < STALLED) return false;
  const last = await load<number>(d, 'lastDone');
  // 중간에 멈춘 적이 있어도 빠지는 글이 없게 마지막으로 끝까지 돈 때부터 본다
  const since = Math.max(last ? last - 3600e3 : 0, now - FIRST_LOOKBACK);
  const cycle: Cycle = { id: `${now}-${Math.random().toString(36).slice(2, 8)}`, start: now, since, at: now, phase: 'read', next: 0, read: 0, failed: [], removed: 0, ids: [] };
  await save(d, 'cycle', cycle);
  await d.schedule({ cycle: cycle.id, n: 0 }, new Date(now + 1000));
  d.log(`수집 시작: 게시판 ${d.subreddits.length}곳`);
  return true;
}

export async function step(d: Deps, { cycle: id, n }: { cycle: string; n: number }): Promise<void> {
  const c = await load<Cycle>(d, 'cycle');
  if (!c || c.id !== id || c.phase === 'done' || n >= MAX_STEPS) return;
  // 같은 작업이 두 번 전달될 수 있다
  if ((await d.store.count(`step:${id}:${n}`)) !== 1) return;
  const began = d.now();
  // 이 단계가 도중에 끊겨도 이어지도록 다음 단계를 먼저 예약한다
  await d.schedule({ cycle: id, n: n + 1 }, new Date(began + 60e3));
  const posts = prune((await load<Posts>(d, 'posts')) ?? {}, began);
  const inTime = () => d.now() - began < STEP_BUDGET;
  c.at = began;
  const exporting = c.phase === 'export'; // 내보내기는 30초를 넘기지 않게 따로 한 단계를 쓴다

  if (c.phase === 'read') await readStep(d, c, posts, inTime);
  if (c.phase === 'check' && inTime()) await checkStep(d, c, posts, inTime);
  await save(d, 'posts', posts);
  if (exporting) {
    if (c.read) await exportFeed(d, c, posts);
    else d.log('읽은 게시판이 없어 내보내지 않음. 다음 차례에 다시 시도');
    if (c.read) await save(d, 'lastDone', c.start);
    c.phase = 'done';
    d.log(`수집 끝: 게시판 ${c.read}/${d.subreddits.length}곳, 보관 중인 글 ${Object.keys(posts).length}개, 지워져서 뺀 글 ${c.removed}개${c.failed.length ? `, 실패 ${c.failed.slice(0, 20).join(' ')}` : ''}`);
  }
  await save(d, 'cycle', c);
}

export function prune(posts: Posts, now: number): Posts {
  const list = Object.entries(posts).filter(([, p]) => now - p.date <= KEEP_DAYS * DAY).sort((a, b) => b[1].date - a[1].date);
  return Object.fromEntries(list.slice(0, MAX_POSTS));
}

async function readStep(d: Deps, c: Cycle, posts: Posts, inTime: () => boolean) {
  while (c.next < d.subreddits.length && inTime()) {
    const sub = d.subreddits[c.next++]!;
    // 멈춘 게시판에 다시 걸리지 않게 읽기 전에 순서를 넘겨 둔다
    await save(d, 'cycle', c);
    try {
      await withTimeout(readSub(d, c, posts, sub));
      c.read++;
    } catch {
      c.failed.push(sub.name);
    }
    await d.sleep(READ_GAP);
  }
  if (c.next < d.subreddits.length) return;
  c.phase = 'check';
  c.next = 0;
  // 이번 목록에서 본 글은 살아 있는 것이 확인됐다
  c.ids = Object.keys(posts).filter((id) => posts[id]!.seen !== c.id);
}

async function readSub(d: Deps, c: Cycle, posts: Posts, sub: { name: string; ai: boolean }) {
  for await (const p of d.listNew(sub.name, MAX_PER_SUB)) {
    const date = p.createdAt.getTime();
    if (date < c.since) break;
    if (unusable(p)) {
      if (posts[p.id]) { delete posts[p.id]; c.removed++; }
      continue;
    }
    // 제목으로만 고른다. 본문은 쓰지 않는다
    if (!isFreeAiPost({ title: p.title, text: sub.ai ? 'AI' : '' })) continue;
    posts[p.id] = { title: p.title.slice(0, 200), date, sub: sub.name, seen: c.id };
  }
}

// 보관 중인 글이 Reddit 에서 지워졌거나 성인 글로 바뀌었으면 뺀다
async function checkStep(d: Deps, c: Cycle, posts: Posts, inTime: () => boolean) {
  while (c.next < c.ids.length && inTime()) {
    const batch = c.ids.slice(c.next, c.next + CHECK_BATCH);
    c.next += batch.length;
    await Promise.all(batch.map(async (id) => {
      const saved = posts[id];
      if (!saved) return;
      let gone = false;
      try {
        gone = unusable(await withTimeout(d.getPost(id)));
        delete saved.miss;
      } catch (e) {
        // 없는 글이면 바로, 일시적인 오류면 두 번 연속일 때 뺀다
        saved.miss = (saved.miss ?? 0) + 1;
        gone = /no post/.test(String(e)) || saved.miss >= 2;
      }
      if (gone) { delete posts[id]; c.removed++; }
    }));
    await d.sleep(READ_GAP);
  }
  if (c.next >= c.ids.length) { c.phase = 'export'; c.ids = []; }
}

export function feedJson(d: Deps, c: { read: number }, posts: Posts): string {
  const list = Object.entries(posts).sort((a, b) => b[1].date - a[1].date).map(([id, p]) => ({
    title: p.title,
    link: `https://www.reddit.com/r/${p.sub}/comments/${id.replace(/^t3_/, '')}/`,
    date: new Date(p.date).toISOString(),
    subreddit: p.sub,
  }));
  return JSON.stringify({ updated: new Date(d.now()).toISOString(), keepDays: KEEP_DAYS, subreddits: d.subreddits.length, read: c.read, posts: list }, null, 1) + '\n';
}

// 부모 없는 커밋으로 브랜치를 갈아 끼워, 지워진 글이 브랜치 이력에 남지 않게 한다.
// 토큰이 없거나 도메인 승인 전이면 한 줄만 남기고 다음 차례에 다시 한다.
async function exportFeed(d: Deps, c: Cycle, posts: Posts): Promise<void> {
  const token = await withTimeout(d.token(), EXPORT_TIMEOUT).then((t) => t?.trim(), () => undefined);
  if (!token) return d.log('내보내기 건너뜀: githubToken 이 아직 없음');
  const api = async (method: string, path: string, body: unknown) => {
    const res = await d.fetch(`https://api.github.com/repos/${REPO}/git/${path}`, {
      method,
      signal: AbortSignal.timeout(EXPORT_TIMEOUT),
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28', 'user-agent': 'free-ai-today' },
      body: JSON.stringify(body),
    });
    return { status: res.status, sha: res.ok ? ((await res.json()) as { sha?: string }).sha : undefined };
  };
  let at = '파일';
  try {
    const tree = await api('POST', 'trees', { tree: [{ path: FILE, mode: '100644', type: 'blob', content: feedJson(d, c, posts) }] });
    if (!tree.sha) return d.log(`내보내기 실패: ${at} HTTP ${tree.status}. 다음 차례에 다시 시도`);
    at = '커밋';
    const commit = await api('POST', 'commits', { message: 'reddit.json', tree: tree.sha, parents: [] });
    if (!commit.sha) return d.log(`내보내기 실패: ${at} HTTP ${commit.status}. 다음 차례에 다시 시도`);
    at = '브랜치';
    let ref = await api('PATCH', `refs/heads/${BRANCH}`, { sha: commit.sha, force: true });
    if (ref.status === 404 || ref.status === 422) ref = await api('POST', 'refs', { ref: `refs/heads/${BRANCH}`, sha: commit.sha });
    d.log(ref.status < 300 ? `내보내기 성공: 글 ${Object.keys(posts).length}개` : `내보내기 실패: ${at} HTTP ${ref.status}. 다음 차례에 다시 시도`);
  } catch (e) {
    // 오류 글에 토큰이 섞이지 않게 종류만 남긴다
    d.log(`내보내기 건너뜀: ${at} 요청이 막힘 (${e instanceof Error ? e.name : '오류'}). api.github.com 승인 전이면 정상`);
  }
}
