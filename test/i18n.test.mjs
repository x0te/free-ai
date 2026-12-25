import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSources, coverage, format, keyOf, listLangs, loadLang, original, publishState } from '../scripts/lib/i18n.mjs';
import { communityLabel, hotSourceText } from '../scripts/lib/hot-label.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 작은 저장소를 만들어 원문 변경·공개 조건을 확인한다
function fixture(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'free-ai-i18n-'));
  const put = (p, v) => {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), JSON.stringify(v));
  };
  try {
    put('site.config.json', { title: '사이트', tagline: '소개' });
    put('data/categories.json', []);
    put('data/changelog.json', []);
    put('data/i18n/ko/ui.json', { hello: '안녕 {n}' });
    put('data/i18n/ko/lang.json', { html: 'ko', locale: 'ko-KR' });
    put('data/i18n/en/lang.json', { html: 'en', locale: 'en-US', publish: true });
    return fn(root, put);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}
const TOOL = { id: 'a-chat', platform: 'A', headline: '하루 10회', description: '설명', freeTier: { quota: '하루 10회', commercialUse: '불가' } };

test('원문이 바뀌면 옛 번역 대신 원문을 보여 준다', () =>
  fixture((root, put) => {
    put('data/tools/chat.json', [TOOL]);
    put('data/i18n/en/tools/a-chat.json', { [keyOf('headline', '하루 10회')]: '10 a day', [keyOf('commercialUse', '불가')]: 'Not allowed' });
    const L = loadLang(root, 'en');
    const same = L.tool(TOOL);
    assert.deepEqual([same.headline, same.freeTier.commercialUse, same.description, same.platform], ['10 a day', 'Not allowed', '설명', 'A']);
    const changed = { ...TOOL, headline: '하루 5회' };
    assert.equal(L.tool(changed).headline, '하루 5회');
    assert.equal(original(L.tool(changed)), changed);
  }));

test('publish 를 켜도 번역이 모자라면 공개하지 않는다', () =>
  fixture((root, put) => {
    put('data/tools/chat.json', []);
    assert.equal(publishState(root, 'en').ok, false);
    const ui = Object.fromEntries(collectSources(root).get('ui'));
    put('data/i18n/en/ui.json', Object.fromEntries(Object.keys(ui).map((k) => [k, 'x'])));
    assert.equal(publishState(root, 'en').ok, true);
    put('data/i18n/en/lang.json', { html: 'en', locale: 'en-US', publish: false });
    assert.equal(publishState(root, 'en').ok, false);
  }));

test('단수·복수와 숫자 표기', () => {
  assert.equal(format('{n} {n|site|sites}', { n: 1 }, 'en-US'), '1 site');
  assert.equal(format('{n} {n|site|sites}', { n: 1200 }, 'en-US'), '1,200 sites');
});

test('공개한 언어는 화면 문구가 모두 최신이다', () => {
  const units = collectSources(ROOT);
  for (const l of listLangs(ROOT).filter((x) => x !== 'ko' && publishState(ROOT, x, units).ok)) {
    const { done, total } = coverage(ROOT, l, units).groups.ui;
    assert.equal(done, total, `${l}: 화면 문구 ${total - done}개 (node scripts/i18n.mjs todo ${l} ui)`);
  }
});

test('화제성 출처 이름은 모두 번역 문구로 바뀐다', () => {
  assert.deepEqual(hotSourceText(communityLabel(47, 229)), ['hot.countries', { c: 47, n: 229 }]);
  assert.deepEqual(hotSourceText('해외 등 커뮤니티 16곳'), ['hot.intl', { n: 16 }]);
  assert.equal(hotSourceText('Hacker News'), null);
  // 저장된 hot.json 에 모르는 형식의 한국어 이름이 있으면 다른 언어 페이지에 그대로 나온다
  const { sources } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hot.json'), 'utf8'));
  for (const s of sources) assert.ok(hotSourceText(s) || !/[가-힣]/.test(s), s);
});
