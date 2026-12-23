import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generated } from '../scripts/sync-reddit-app.mjs';
import { start, step, KEEP_DAYS } from '../reddit-app/src/collect.ts';

const DAY = 86400e3;
const NOW = Date.parse('2026-12-23T04:00:00Z');

test('Reddit 앱의 게시판 목록과 판정 기준이 원본과 같다', () => {
  for (const [f, text] of Object.entries(generated())) {
    assert.equal(fs.readFileSync(`reddit-app/src/generated/${f}`, 'utf8').replaceAll('\r\n', '\n'), text, `${f}: node scripts/sync-reddit-app.mjs 를 실행하세요`);
  }
});

const post = (id, title, x = {}) => ({ id: `t3_${id}`, title, createdAt: new Date(NOW - 3600e3), nsfw: false, quarantined: false, removed: false, spam: false, removedByCategory: undefined, authorName: 'someone', body: 'SECRET BODY', ...x });

// 가짜 Reddit·저장소·GitHub. 시계는 sleep 과 느린 게시판만큼 흐른다
function world({ boards, token = 'tkn', slow = 0, github = () => 200 } = {}) {
  const w = { t: NOW, kv: new Map(), jobs: [], logs: [], calls: [], checked: [], file: null, boards, longest: 0 };
  w.deps = {
    subreddits: Object.keys(boards).map((name) => ({ name, ai: name !== 'freebies' })),
    store: { get: async (k) => w.kv.get(k), set: async (k, v) => w.kv.set(k, v), count: async (k) => { const n = (w.kv.get(k) || 0) + 1; w.kv.set(k, n); return n; } },
    async *listNew(name) { w.t += slow; if (w.boards[name] === 'down') throw new Error('403'); yield* w.boards[name]; },
    getPost: async (id) => { w.checked.push(id); const p = Object.values(w.boards).filter(Array.isArray).flat().find((x) => x.id === id); if (!p) throw new Error(`no post ${id}`); return p; },
    schedule: async (data, runAt) => w.jobs.push({ data, runAt }),
    token: async () => token,
    fetch: async (url, o) => {
      const body = JSON.parse(o.body);
      w.calls.push(`${o.method} ${url.split('/git/')[1]}`);
      assert.equal(o.headers.authorization, `Bearer ${token}`);
      const status = github(o.method, url);
      if (status < 300 && body.tree?.[0]?.content) w.file = JSON.parse(body.tree[0].content);
      if (body.parents) assert.deepEqual(body.parents, []);
      return { status, ok: status < 300, json: async () => ({ sha: 'abc' }) };
    },
    now: () => w.t, sleep: async (ms) => { w.t += ms; }, log: (l) => w.logs.push(l),
  };
  w.drain = async () => {
    let n = 0;
    while (w.jobs.length) {
      const j = w.jobs.shift();
      w.t = Math.max(w.t, j.runAt.getTime());
      const before = w.t;
      await step(w.deps, j.data);
      w.longest = Math.max(w.longest, w.t - before);
      n++;
    }
    return n;
  };
  return w;
}

test('무료 AI 글의 제목·링크·날짜·게시판만 내보낸다', async () => {
  const w = world({ boards: {
    LocalLLaMA: [post('a1', 'New free model'), post('a2', 'My GPU setup'), post('a3', 'free nsfw model', { nsfw: true }), post('a4', 'free old', { createdAt: new Date(NOW - 4 * DAY) })],
    freebies: [post('b1', 'Free socks'), post('b2', 'Free AI video credits'), post('b3', 'Free AI', { removedByCategory: 'moderator' })],
    Closed: 'down',
  } });
  assert.equal(await start(w.deps), true);
  assert.equal(await start(w.deps), false, '도는 중에는 겹쳐 시작하지 않는다');
  await w.drain();
  assert.deepEqual(w.file.posts.map((p) => p.link).sort(), ['https://www.reddit.com/r/LocalLLaMA/comments/a1/', 'https://www.reddit.com/r/freebies/comments/b2/']);
  for (const p of w.file.posts) assert.deepEqual(Object.keys(p), ['title', 'link', 'date', 'subreddit']);
  assert.doesNotMatch(JSON.stringify([w.file, ...w.kv.values()]), /someone|SECRET/);
  assert.deepEqual([w.file.read, w.file.subreddits], [2, 3]);
  assert.deepEqual(w.calls, ['POST trees', 'POST commits', 'PATCH refs/heads/feed']);
});

test('다음 차례: 지워진 글과 14일 지난 글을 빼고, 일시적인 오류는 한 번 봐준다', async () => {
  const w = world({ boards: { LocalLLaMA: [post('a1', 'free one'), post('a2', 'free two'), post('a3', 'free three')] } });
  await start(w.deps); await w.drain();
  assert.equal(w.file.posts.length, 3);
  w.t += 12 * 3600e3;
  // a1 삭제, a2 는 목록에서 밀려났지만 살아 있음, a3 은 조회 오류
  const a2 = post('a2', 'free two');
  w.boards = { LocalLLaMA: [], old: [a2] };
  const get = w.deps.getPost;
  w.deps.getPost = async (id) => { if (id === 't3_a3') throw new Error('timeout'); return get(id); };
  await start(w.deps); await w.drain();
  assert.deepEqual(w.file.posts.map((p) => p.title).sort(), ['free three', 'free two']);
  w.t += 12 * 3600e3;
  await start(w.deps); await w.drain();
  assert.deepEqual(w.file.posts.map((p) => p.title), ['free two']);
  w.t = NOW + (KEEP_DAYS + 1) * DAY;
  await start(w.deps); await w.drain();
  assert.deepEqual(w.file.posts, []);
});

test('느린 게시판이 많아도 한 단계가 30초를 넘지 않고, 같은 작업이 두 번 와도 한 번만 돈다', async () => {
  const boards = Object.fromEntries(Array.from({ length: 221 }, (_, i) => [`s${i}`, [post(`p${i}`, 'free thing')]]));
  const w = world({ boards, slow: 1500 });
  await start(w.deps);
  w.jobs.push({ ...w.jobs[0] });
  const n = await w.drain();
  assert.equal(w.file.posts.length, 221);
  assert.ok(w.longest < 25e3, `가장 긴 단계 ${w.longest}ms`);
  assert.ok(n < 40 && w.t - NOW < 105 * 60e3, `단계 ${n}개`);
});

test('새 버전이 설치되면 이전 작업은 멈춘다', async () => {
  const w = world({ boards: { LocalLLaMA: [post('a1', 'free')] } });
  await start(w.deps);
  assert.equal(await start(w.deps, { force: true }), true);
  await w.drain();
  assert.equal(w.calls.filter((c) => c === 'POST trees').length, 1);
});

test('토큰이 없거나 승인 전이면 한 줄만 남기고, 글은 보관했다가 다음에 내보낸다', async () => {
  const boards = { LocalLLaMA: [post('a1', 'free')] };
  const w = world({ boards, token: null });
  await start(w.deps); await w.drain();
  assert.equal(w.calls.length, 0);
  assert.equal(w.logs.filter((l) => l.includes('내보내기')).length, 1);

  const b = world({ boards, token: 'SECRET-TOKEN' });
  const ok = b.deps.fetch;
  b.deps.fetch = async () => { throw new TypeError('blocked SECRET-TOKEN'); };
  await start(b.deps); await b.drain();
  assert.equal(b.logs.filter((l) => l.includes('내보내기')).length, 1);
  assert.doesNotMatch(b.logs.join(), /SECRET-TOKEN/);
  b.deps.fetch = ok; b.boards = { LocalLLaMA: [], old: boards.LocalLLaMA }; b.t += 12 * 3600e3;
  await start(b.deps); await b.drain();
  assert.equal(b.file.posts.length, 1);
});

test('feed 브랜치가 아직 없으면 만든다', async () => {
  const w = world({ boards: { LocalLLaMA: [post('a1', 'free')] }, github: (m) => (m === 'PATCH' ? 422 : 201) });
  await start(w.deps); await w.drain();
  assert.equal(w.calls.at(-1), 'POST refs');
  assert.match(w.logs.join(), /내보내기 성공/);
});
