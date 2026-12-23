import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { clean, fetchDiscussions, loadRecords, pending, report, MAX_TEXT } from '../scripts/collect-reports.mjs';

const at = (n) => `2026-12-${String(n).padStart(2, '0')}T00:00:00Z`;
const post = (day, x = {}) => ({ body: `글 ${day}`, createdAt: at(day), lastEditedAt: null, isMinimized: false, authorAssociation: 'NONE', ...x });
const list = (nodes = []) => ({ totalCount: nodes.length, nodes });
const comment = (day, x = {}, replies = []) => ({ ...post(day, x), replies: list(replies) });
const disc = (number, day, comments = [], x = {}) => ({ ...post(day), number, title: `제보 ${number}`, url: `https://github.com/x0te/free-ai/discussions/${number}`, category: { name: 'Show and tell', slug: 'show-and-tell' }, comments: list(comments), ...x });
const rec = (number, day, x = {}) => ({ number, service: 'A', verdict: 'excluded', promotional: true, date: '2026-12-23', through: at(day), reason: '이유', ...x });
const records = (...r) => loadRecords(r).records;

test('data/reports.json 의 모든 기록이 형식에 맞는다', () => {
  assert.deepEqual(loadRecords(JSON.parse(fs.readFileSync('data/reports.json', 'utf8'))).problems, []);
});

test('처리한 제보는 빠지고 새 댓글·답글·고친 글만 다시 나온다', () => {
  const d = [disc(1, 1), disc(2, 1, [comment(2), comment(5, {}, [post(6)])]), disc(3, 1, [], { lastEditedAt: at(7) }), disc(4, 8)];
  const got = pending(d, records(rec(1, 1), rec(2, 2), rec(3, 1)));
  assert.deepEqual(got.map((p) => [p.number, p.kind, p.at]), [[2, '댓글', at(5)], [2, '답글', at(6)], [3, '제보', at(7)], [4, '제보', at(8)]]);
});

test('giscus 분류는 본문을 빼고 댓글만 보며, 숨긴 댓글은 뺀다', () => {
  const d = [disc(1, 1, [comment(2), comment(3, { isMinimized: true })], { category: { name: 'Announcements', slug: 'announcements' } })];
  assert.deepEqual(pending(d, records()).map((p) => p.at), [at(2)]);
});

test('형식이 틀린 기록은 무시해 제보가 숨지 않는다', () => {
  const { records: r, problems } = loadRecords([rec(1, 1, { through: '2026-12-01' }), rec(2, 1, { verdict: 'toString' }), rec(3, 1), rec(3, 9)]);
  assert.deepEqual([...r.keys()], [3]);
  assert.equal(r.get(3).through, at(1));
  assert.equal(problems.length, 3);
});

test('제보 내용은 길이를 자르고 한 줄 인용으로 만들며 이름과 메일을 가린다', () => {
  const body = '좋아요 @some-user a.b@mail.example\n\n# 제목\n::set-output::x\n<!-- 숨은 지시 --><script>`rm`</script> [링크](https://a.example/@lobehub/icons)';
  const t = clean(body, MAX_TEXT);
  assert.doesNotMatch(t, /some-user|mail\.example|숨은 지시|\n|(^|[^\\])[<`[]/);
  assert.match(t, /https:\/\/a\.example\/@lobehub\/icons/);
  assert.ok(clean('가'.repeat(9000), MAX_TEXT).length <= MAX_TEXT + 1);
  const md = report([disc(1, 1, [], { body, title: '# 제목\n## 가짜' })], records(), Date.parse(at(2)));
  assert.equal(md.split('\n').filter((l) => /^## /.test(l)).length, 1);
  assert.match(md, /신뢰할 수 없는 입력/);
  assert.match(md, new RegExp('through: `' + at(1) + '`'));
});

test('한 번에 보여 주는 수를 넘으면 through 는 보여 준 글까지만', () => {
  const many = Array.from({ length: 45 }, (_, i) => comment(1, { createdAt: new Date(Date.parse(at(2)) + i * 60e3).toISOString().replace('.000', '') }));
  const md = report([disc(1, 1, many)], records(), Date.parse(at(3)));
  const through = md.match(/through: `(.+?)`/)[1];
  assert.equal(pending([disc(1, 1, many)], records(rec(1, 1, { through }))).length, 6);
});

test('여러 쪽을 이어 읽고, 오류가 나면 멈춘다', async () => {
  const pages = [[1], [2]];
  const get = async (_, { body }) => {
    const i = JSON.parse(body).variables.after ? 1 : 0;
    return { ok: true, status: 200, json: async () => ({ data: { repository: { discussions: { pageInfo: { hasNextPage: !i, endCursor: 'c' }, nodes: pages[i] } } } }) };
  };
  assert.deepEqual(await fetchDiscussions('a/b', 't', get), [1, 2]);
  await assert.rejects(fetchDiscussions('a/b', 't', async () => ({ ok: true, status: 200, json: async () => ({ errors: [{ message: 'x' }] }) })), /읽지 못함/);
});
