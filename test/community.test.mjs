import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadSources, sourceProblems, countryName, flag } from '../scripts/lib/sources.mjs';
import { parseJson, collectFeeds, isFreeAiPost, fillUrl } from '../scripts/lib/feeds.mjs';
import { collectReddit, redditUserAgent } from '../scripts/lib/reddit.mjs';
import { readRedditFeed } from '../scripts/lib/reddit-feed.mjs';
import { collectArchive } from '../scripts/lib/reddit-archive.mjs';
import { decodeBody } from '../scripts/lib/http.mjs';
import { merge, countMentions, canonical, fitSummary, SUMMARY_BYTES } from '../scripts/collect-community.mjs';

const src = (x = {}) => ({ name: 'A', country: 'KR', lang: 'ko', method: 'rss', url: ['https://a.example/rss'], home: 'https://a.example/', query: ['무료'], checked: '2026-12-23', ...x });

test('data/sources 의 모든 출처가 형식에 맞고 중복이 없다', () => {
  assert.deepEqual(loadSources('data/sources').problems, []);
});

test('출처 형식 검사', () => {
  assert.deepEqual(sourceProblems(src()), []);
  assert.deepEqual(sourceProblems(src({ url: 'https://a.example/rss' })), []);
  assert.equal(sourceProblems(src({ country: 'kr' })).length, 1);
  assert.equal(sourceProblems(src({ url: undefined })).length, 1);
  assert.match(sourceProblems(src({ url: 'https://www.reddit.com/r/aivideo/.rss' }))[0], /reddit-api/);
  assert.equal(sourceProblems(src({ method: 'json' })).length, 4);
  assert.equal(sourceProblems(src({ method: 'search-only' })).length, 1);
  assert.deepEqual(sourceProblems(src({ method: 'reddit-api', url: undefined, sub: 'aivideo' })), []);
  assert.equal(countryName('ZZ') + flag('KR'), '여러 나라🇰🇷');
});

test('깨진 파일·잘못된 항목·중복은 건너뛰고 나머지를 읽는다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'src-'));
  fs.writeFileSync(path.join(dir, 'bad.json'), '{');
  fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify([src(), { name: 'x' }]));
  fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify([src({ name: 'B' }), src({ name: 'C', url: ['https://a.example/rss', 'https://c.example/'] })]));
  const { sources, problems } = loadSources(dir);
  assert.deepEqual(sources.map((s) => [s.name, s.url.length]), [['A', 1], ['C', 1]]);
  assert.equal(problems.length, 4);
});

test('json 방식: 경로, 주소 틀, 날짜 형식', () => {
  const body = JSON.stringify({ data: { list: [{ t: 'a &amp; b', id: 'x y', at: 1798000000 }, { t: '링크 없음', at: 1 }] } });
  assert.deepEqual(parseJson(body, { items: 'data.list', title: 't', link: 'https://a.example/{id}', date: 'at' }, 'https://a.example/'), [
    { title: 'a & b', link: 'https://a.example/x%20y', date: 1798000000000, text: '' },
  ]);
  assert.equal(parseJson('[{"t":"a","u":"/p/1","d":"2026-12-23T00:00:00Z"}]', { items: '', title: 't', link: 'u', date: 'd' }, 'https://a.example/x')[0].link, 'https://a.example/p/1');
  assert.throws(() => parseJson('{}', { items: 'x', title: 't', link: 'u', date: 'd' }));
  assert.equal(fillUrl('a{since}b{since_date}', Date.parse('2026-12-23T00:00:00Z')), 'a1797811200b2026-12-21');
});

test('실패·지연하는 출처가 있어도 나머지는 수집되고 제한 시간 안에 끝난다', async () => {
  const get = async (u) => {
    if (u.includes('hang')) return new Promise(() => {});
    if (u.includes('down')) return { error: 'network', detail: '시간 초과' };
    if (u.includes('deny')) return { error: 'robots' };
    if (u.includes('html')) return { status: 200, body: '<html></html>' };
    return { status: 200, body: '<rss><item><title>a</title><link>https://a.example/1</link></item></rss>' };
  };
  const list = ['hang', 'down', 'deny', 'html', 'good'].map((n) => src({ name: n, url: [`https://${n}.example/`] }));
  const keep = setTimeout(() => {}, 5000);
  const r = await collectFeeds(list, { get, urlLimit: 100, retryWait: 1 });
  clearTimeout(keep);
  assert.deepEqual(r.map((x) => [x.posts.length, x.errors[0]]), [
    [0, '응답 제한 시간 초과'], [0, '연결 실패 (시간 초과)'], [0, 'robots.txt 금지'], [0, '피드가 아닌 응답'], [1, undefined],
  ]);
  const late = await collectFeeds(list, { get, budget: -1 });
  assert.ok(late.every((x) => x.errors.length === 1));
});

test('무료 AI 글 고르기: 여러 언어, 엉뚱한 글 제외', () => {
  const yes = ['免费 AI 生图网站', 'Бесплатная нейросеть для видео', 'Ücretsiz yapay zeka aracı', 'أداة ذكاء اصطناعي مجانية', 'IA grátis para vídeo', 'Kling 무료 크레딧', '無料で使える生成AI', 'Darmowe AI do wideo', 'इस AI को मुफ्त में इस्तेमाल करें'];
  const no = ['무료 배송 이벤트', 'AI freelancer wanted', 'Claude Opus 5.6 출시', 'Freedom of speech and AI'];
  for (const title of yes) assert.ok(isFreeAiPost({ title, text: '' }), title);
  for (const title of no) assert.ok(!isFreeAiPost({ title, text: '' }), title);
  assert.ok(isFreeAiPost({ title: 'Free video generator', text: 'made with AI' }));
});

test('UTF-8 이 아닌 피드', () => {
  assert.equal(decodeBody(Buffer.from([0xb9, 0xab, 0xb7, 0xe1]), 'text/xml; charset=euc-kr'), '무료');
  assert.equal(decodeBody(Buffer.from('무료'), 'text/xml; charset=nope'), '무료');
});

test('중복 제거, 30일 언급 집계, 사흘 지난 글 정리', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const terms = new Map([['kling', { ko: ['클링'], en: ['Kling'] }]]);
  const p = (title, link, days = 0) => ({ title, link, date: now - days * 86400e3, text: '' });
  const r = [src({ name: 'A', posts: [p('Kling AI free credits today', 'https://www.x.example/1?utm_source=a'), p('Kling AI free old', 'https://x.example/2', 10)] }),
    src({ name: 'B', country: 'US', posts: [p('Kling AI free credits today', 'https://x.example/1'), p('Kling AI: free credits today!', 'https://y.example/9')] }),
    src({ name: '언론', hot: false, posts: [p('Kling AI free news', 'https://n.example/1')] })];
  const a = merge({}, r, terms, now);
  assert.deepEqual(a.hits.map((h) => h.source), ['A', '언론']);
  assert.deepEqual(countMentions(a.mentions), { kling: 3 });
  // 다음 날: 피드에서 밀려난 글도 남고, 언급은 두 번 세지 않는다
  const b = merge(a, [r[0]], terms, now + 86400e3);
  assert.equal(b.hits.length, 2);
  assert.ok(b.hits.every((h) => h.first === now));
  assert.deepEqual(countMentions(b.mentions), { kling: 3 });
  const c = merge(b, [], terms, now + 40 * 86400e3);
  assert.deepEqual([c.hits, c.mentions], [[], {}]);
  assert.equal(canonical('https://www.a.example/x/?utm_medium=1&id=2#c'), 'a.example/x/?id=2');
});

test('Reddit: 키가 없으면 요청하지 않고, 있으면 공식 API 만 쓴다', async () => {
  const subs = ['aivideo', 'gone'].map((sub) => src({ name: `r/${sub}`, method: 'reddit-api', sub, url: undefined }));
  const calls = [];
  const fetcher = async (url, o) => {
    calls.push([url, o.headers['user-agent']]);
    if (url.includes('access_token')) return Response.json({ access_token: 't' });
    if (url.includes('gone')) return new Response('', { status: 404 });
    return Response.json({ data: { children: [{ data: { title: 'Free AI', permalink: '/r/aivideo/1', created_utc: 1798000000 } }, { data: { title: 'x', over_18: true } }] } });
  };
  assert.equal((await collectReddit(subs, { env: {}, fetcher })).status, 'skipped');
  assert.equal(calls.length, 0);
  const env = { REDDIT_CLIENT_ID: 'i', REDDIT_CLIENT_SECRET: 's', REDDIT_USERNAME: 'u' };
  const r = await collectReddit(subs, { env, fetcher, gap: 0 });
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.results.map((x) => [x.posts.length, x.errors]), [[1, []], [0, ['HTTP 404']]]);
  assert.ok(calls.slice(1).every(([u, ua]) => u.startsWith('https://oauth.reddit.com/') && ua === redditUserAgent('u')));
  const bad = await collectReddit(subs, { env, gap: 0, fetcher: async () => new Response('', { status: 401 }) });
  assert.deepEqual([bad.status, bad.results[0].errors], ['failed', ['로그인 실패 HTTP 401']]);
});

test('Reddit 아카이브: 하루 150번 한도, 돌아가며 읽기, 14일 지난 글 버림, 제목·링크·날짜만', async () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const sec = now / 1000;
  const subs = Array.from({ length: 100 }, (_, i) => src({ name: `r/s${i}`, method: 'reddit-api', sub: `s${i}`, topic: 'ai', url: undefined }));
  const on = { env: { REDDIT_ARCHIVE: 'on' }, gap: 0, now };
  const calls = [];
  const good = async (u) => { calls.push(u); return { status: 200, body: JSON.stringify({ data: [
    { id: 'a1', title: 'Free credits this week', created_utc: sec - 6 * 86400, author: 'x', selftext: 'y' },
    { id: 'a2', title: 'Free old', created_utc: sec - 20 * 86400 }, { id: 'a3', title: 'Free nsfw', created_utc: sec - 7 * 86400, over_18: true }] }) }; };
  const off = await collectArchive(subs, {}, { ...on, env: {}, get: good });
  assert.deepEqual([off.status, calls.length], ['off', 0]);
  const a = await collectArchive(subs, {}, { ...on, get: good });
  assert.deepEqual([a.status, a.requests, a.state.next, a.state.hits.length, a.state.latest], ['ok', 75, 75, 75, now - 6 * 86400e3]);
  assert.deepEqual(Object.keys(a.state.hits[0]).sort(), ['country', 'date', 'link', 'source', 'title']);
  assert.ok(calls.every((u) => !/selftext|author/.test(u)));
  const b = await collectArchive(subs, a.state, { ...on, get: good });
  const c = await collectArchive(subs, b.state, { ...on, get: good });
  assert.deepEqual([b.state.used, b.state.next, b.state.hits.length, c.requests], [150, 50, 100, 0]);
  const later = await collectArchive([], b.state, { ...on, now: now + 9 * 86400e3 });
  assert.deepEqual([later.state.hits.length, later.state.latest], [0, now - 6 * 86400e3]);
});

test('Reddit 아카이브: 서버 장애·429 면 그날 멈추고 다음 날 다시 시도한다', async () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const subs = Array.from({ length: 10 }, (_, i) => src({ name: `r/s${i}`, method: 'reddit-api', sub: `s${i}`, url: undefined }));
  const on = { env: { REDDIT_ARCHIVE: 'on' }, gap: 0, now };
  const down = async () => ({ status: 500, body: '{"data": null, "error": "Technical difficulties"}' });
  const d = await collectArchive(subs, {}, { ...on, get: down });
  assert.deepEqual([d.status, d.requests, d.failures, d.tried], ['failed', 5, 5, 3]);
  assert.match(d.state.stopped, /연속 5번/);
  assert.equal((await collectArchive(subs, d.state, { ...on, get: down })).requests, 0);
  assert.equal((await collectArchive(subs, d.state, { ...on, get: down, now: now + 86400e3 })).requests, 5);
  const r = await collectArchive(subs, {}, { ...on, get: async () => ({ status: 429, body: '' }) });
  assert.deepEqual([r.requests, r.state.stopped], [1, 'HTTP 429 로 중단']);
  assert.equal((await collectArchive(subs, {}, { ...on, get: async () => ({ status: 200, body: '{"data": null}' }) })).requests, 5);
});

test('summary.md: 글이 많아도 크기 제한을 지키고 나라마다 고르게 담는다', () => {
  const lines = (c, n) => Array.from({ length: n }, (_, i) => `- 12-23 ${c} ${i} ${'가'.repeat(100)} <https://example.com/${c}/${i}>`);
  const many = (n) => Array.from({ length: 30 }, (_, i) => ({ title: `나라${i}`, lines: lines(`c${i}`, n), step: i ? 1 : 3, max: i ? 5 : 15 }));
  const signalHead = ['', '## Reddit', ''];
  const out = fitSummary({ head: ['# 제목'], groups: many(100), signalHead, signals: lines('r', 50) });
  const size = Buffer.byteLength(out.join('\n') + '\n');
  assert.ok(size <= SUMMARY_BYTES && size > SUMMARY_BYTES * 0.9, String(size));
  assert.equal(out.filter((l) => l.startsWith('### ')).length, 30);
  assert.ok(out.includes('## Reddit'));
  assert.ok(out.filter((l) => l.includes(' c0 ')).length > out.filter((l) => l.includes(' c1 ')).length);
  // 글이 적으면 전부 담고, 신호가 없으면 그 제목도 없다
  const small = fitSummary({ head: ['# 제목'], groups: many(2).slice(0, 3), signalHead });
  assert.equal(small.filter((l) => l.startsWith('- ')).length, 6);
  assert.ok(small.includes('### 나라1 (2개 중 2개)') && !small.includes('## Reddit'));
});

test('Reddit 앱 파일: 새것이면 쓰고, 없거나 오래됐거나 이상하면 쓰지 않는다', async () => {
  const now = Date.parse('2026-12-23T06:00:00Z');
  const subs = [src({ name: 'r/LocalLLaMA', method: 'reddit-api', sub: 'LocalLLaMA', topic: 'ai', url: undefined }), src({ name: 'r/freebies', method: 'reddit-api', sub: 'freebies', url: undefined })];
  const good = { title: 'New free model', link: 'https://www.reddit.com/r/LocalLLaMA/comments/a1/', date: '2026-12-23T03:00:00Z', subreddit: 'LocalLLaMA' };
  const read = (body, ok = true) => readRedditFeed(subs, { now, fetcher: async () => ({ ok, json: async () => body }) });
  const feed = { updated: '2026-12-23T04:30:00Z', subreddits: 221, read: 220, posts: [good, { ...good, link: 'https://evil.example/r/LocalLLaMA/comments/a1/' }, { ...good, link: 'https://www.reddit.com/r/unknown/comments/a2/' }, { ...good, title: null }, null] };
  const r = await read(feed);
  assert.deepEqual([r.status, r.results.map((x) => x.posts.length)], ['ok', [1, 0]]);
  // 앱이 고른 글은 수집기의 판정도 통과하고, 다음 실행으로 넘기지 않는 Reddit 글로 표시된다
  const { hits } = merge({}, r.results, new Map(), now);
  assert.deepEqual(hits.map((h) => [h.title, h.reddit]), [['New free model', true]]);
  assert.equal(await read({ ...feed, updated: '2026-12-21T04:30:00Z' }), null);
  assert.equal(await read({ ...feed, updated: undefined }), null);
  assert.equal(await read({ ...feed, posts: {} }), null);
  assert.equal(await read({}, false), null);
  assert.equal(await readRedditFeed(subs, { now, fetcher: async () => { throw new Error('x'); } }), null);
});
