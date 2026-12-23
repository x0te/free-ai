import test from 'node:test';
import assert from 'node:assert/strict';
import { lastDueDate, hasUpdate } from '../scripts/check-daily-update.mjs';
import { parseRobots, robotsAllows, mdText } from '../scripts/lib/http.mjs';
import { parseFeed, isFreeAiPost, mentions, collectFeeds } from '../scripts/lib/feeds.mjs';
import { classify, nextState, relevantLines, pageLines } from '../scripts/check-sources.mjs';

const kst = (s) => Date.parse(s + '+09:00');

test('마감이 지난 마지막 날짜: 예약이 늦어도 같은 날을 본다', () => {
  assert.equal(lastDueDate(kst('2026-12-17T22:59:00')), '2026-12-16');
  assert.equal(lastDueDate(kst('2026-12-17T23:00:00')), '2026-12-17');
  assert.equal(lastDueDate(kst('2026-12-17T23:37:00')), '2026-12-17');
  assert.equal(lastDueDate(kst('2026-12-18T04:30:00')), '2026-12-17');
  assert.equal(lastDueDate(kst('2026-12-18T22:10:00')), '2026-12-17');
});

test('갱신 여부: 변경 기록이나 update 커밋 중 하나면 된다', () => {
  assert.ok(hasUpdate('2026-12-18', [{ date: '2026-12-18' }], []));
  assert.ok(hasUpdate('2026-12-18', [], ['update: 2026-12-18 신규 없음']));
  assert.ok(!hasUpdate('2026-12-17', [{ date: '2026-12-18' }], ['update: 2026-12-18 신규 없음', 'fix: 배포']));
});

test('robots.txt: 가장 긴 규칙, 와일드카드, 전용 묶음', () => {
  const r = parseRobots('User-agent: GPTBot\nDisallow: /\n\nUser-agent: a\nUser-agent: *\nCrawl-delay: 5\nDisallow: /service/search\nDisallow: /*?*\nAllow: /board/\nDisallow: /x$');
  assert.equal(r.delay, 5);
  assert.ok(robotsAllows(r, '/board/news'));
  assert.ok(!robotsAllows(r, '/service/search?q=a'));
  assert.ok(!robotsAllows(r, '/other?q=a'));
  assert.ok(!robotsAllows(r, '/x'));
  assert.ok(robotsAllows(r, '/xy'));
  assert.ok(robotsAllows(parseRobots('User-agent: *\nDisallow:'), '/a'));
  assert.ok(!robotsAllows(parseRobots('User-agent: *\nAllow: /\nUser-agent: free-ai-bot\nDisallow: /'), '/a'));
});

test('피드: RSS·Atom·작은따옴표 속성', () => {
  const rss = parseFeed('<rss><item><title><![CDATA[Free AI &amp; video]]></title><link>https://a.b/1</link><pubDate>Wed, 23 Dec 2026 01:00:00 GMT</pubDate><description>&lt;b&gt;x&lt;/b&gt;</description></item></rss>');
  assert.deepEqual(rss, [{ title: 'Free AI & video', link: 'https://a.b/1', date: Date.parse('2026-12-23T01:00:00Z'), text: 'x' }]);
  const atom = parseFeed("<feed><entry><title>무료 AI</title><link rel='alternate' href='https://a.b/2'/><updated>2026-12-23T10:00:00+09:00</updated></entry></feed>");
  assert.equal(atom[0].link, 'https://a.b/2');
  assert.ok(isFreeAiPost(rss[0]) && isFreeAiPost(atom[0]));
  assert.ok(!isFreeAiPost({ title: '무료 배송', text: '' }));
});

test('언급 수는 단어 경계를 지킨다', () => {
  const p = (title) => ({ title, text: '' });
  assert.equal(mentions([p('Kreativ'), p('Krea 2 출시'), p('用Krea生成'), p('v0.dev')], 'Krea'), 2);
});

test('한 커뮤니티가 실패해도 나머지는 수집된다', async () => {
  const get = async (u) => (u.includes('bad') ? { status: 403, body: '' } : { status: 200, body: '<item><title>a</title><link>https://a.b/1</link></item>' });
  const [bad, good] = await collectFeeds([{ urls: ['https://bad'] }, { urls: ['https://ok'] }], get);
  assert.deepEqual([bad.posts.length, bad.errors, good.posts.length], [0, ['HTTP 403'], 1]);
});

test('출처 분류: 막힌 곳은 확인 불가로 남긴다', () => {
  const page = (body, status = 200) => ({ status, type: 'text/html', body });
  assert.equal(classify({ error: 'robots' }).state, 'unverifiable');
  assert.equal(classify(page('', 403)).state, 'unverifiable');
  assert.equal(classify(page('', 404)).state, 'gone');
  assert.equal(classify(page('<title>Just a moment...</title><p>wait</p>')).reason, '봇 확인 화면');
  assert.match(classify(page('<div id="root"></div><script>captcha</script>')).reason, /스크립트/);
  const ok = classify(page(`<p>Free plan: 50 credits per day</p><p>${'본문 '.repeat(100)}</p>`));
  assert.deepEqual(ok, { state: 'ok', reason: '', lines: ['Free plan: 50 credits per day'] });
});

test('변화 기록: 못 연 날은 이전 내용을 지키고 다시 열리면 비교한다', () => {
  const a = nextState(undefined, { state: 'ok', lines: ['Free: 50 credits'] }, '2026-12-01');
  assert.deepEqual(a.changes, []);
  const b = nextState(a, { state: 'unverifiable', reason: 'HTTP 403' }, '2026-12-02');
  assert.deepEqual([b.lines, b.lastOk], [['Free: 50 credits'], '2026-12-01']);
  const c = nextState(b, { state: 'ok', lines: ['Free: 20 credits'] }, '2026-12-03');
  assert.deepEqual(c.changes, [{ date: '2026-12-03', since: '2026-12-01', added: ['Free: 20 credits'], removed: ['Free: 50 credits'] }]);
  assert.deepEqual(nextState(c, { state: 'ok', lines: ['Free: 20 credits'] }, '2026-12-30').changes, []);
});

test('무료 조건 문구만 뽑고, 보고서에서 마크다운이 살아나지 않는다', () => {
  assert.deepEqual(relevantLines(pageLines('<h3>Free</h3><p>50 songs</p><p>About us</p><script>free</script>')), ['Free — 50 songs']);
  assert.equal(mdText('[x](y) <img> `a`\u202e'), '\\[x\\](y) \\<img\\> \\`a\\`');
});
