import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { weekStart, buildWeeks } from '../scripts/pages/weekly.mjs';
import { collectEnding, endNoticeError } from '../scripts/pages/ending.mjs';
import { jsonLdTag } from '../scripts/pages/seo.mjs';
import { collectSources, listLangs, loadLang, publishState } from '../scripts/lib/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://free-ai.today/';
const units = collectSources(ROOT);
const LANGS = listLangs(ROOT).filter((l) => publishState(ROOT, l, units).ok).map((l) => loadLang(ROOT, l));
const HIDDEN = listLangs(ROOT).filter((l) => !LANGS.some((L) => L.id === l));

test('주간 요약: 월~일로 묶고, 일요일까지는 진행 중', () => {
  assert.equal(weekStart('2026-12-20'), '2026-12-14');
  assert.equal(weekStart('2026-12-21'), '2026-12-21');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
  const log = [
    { date: '2026-12-21', items: [{ type: 'check', text: 'c' }] },
    { date: '2026-12-20', items: [{ type: 'new', text: 'a' }, { type: 'fix', text: 'b' }] },
  ];
  const [now, prev] = buildWeeks(log, '2026-12-27');
  assert.deepEqual([now.done, now.changes, prev.done, prev.changes], [false, 0, true, 2]);
  assert.equal(buildWeeks(log, '2026-12-28')[0].done, true);
});

test('무료 종료: 예정·지남·날짜 미정·종료를 나누고, 다시 무료가 된 곳은 뺀다', () => {
  const tools = [
    { id: 'a-chat', platform: 'A', category: 'chat', status: 'active', endNotice: { date: '2027-01-10', text: 'x' } },
    { id: 'b-chat', platform: 'B', category: 'chat', status: 'active', endNotice: { date: '2026-12-01', text: 'x' } },
    { id: 'c-chat', platform: 'C', category: 'chat', status: 'active', promo: { text: 'p', until: '2026-12-23' } },
    { id: 'd-chat', platform: 'D', category: 'chat', status: 'active', promo: { text: 'p', until: '불명' } },
    { id: 'e-chat', platform: 'E', category: 'chat', status: 'active' },
    { id: 'f-chat', platform: 'F', category: 'chat', status: 'ended', updated: '2026-12-09', headline: 'h' },
  ];
  const changelog = [{ date: '2026-12-01', items: [{ type: 'ended', id: 'e-chat', text: 'E' }, { type: 'ended', id: 'gone-video', text: 'G' }] }];
  const r = collectEnding({ tools, categories: [{ id: 'chat' }, { id: 'video' }], changelog, today: '2026-12-23' });
  assert.deepEqual(r.upcoming.map((x) => x.t.id), ['c-chat', 'a-chat']);
  assert.deepEqual(r.passed.map((x) => x.t.id), ['b-chat']);
  assert.deepEqual(r.undated.map((t) => t.id), ['d-chat']);
  assert.deepEqual(r.ended.map((x) => [x.text[0], x.category]), [['F', 'chat'], ['G', 'video']]);
  assert.ok(endNoticeError({ endNotice: { date: '2026-02-31', text: 'x' } }) && endNoticeError({ endNotice: { date: '2026-12-31' } }));
  assert.ok(!endNoticeError({}) && !endNoticeError(tools[0]));
});

test('JSON-LD 안의 </script> 는 태그를 닫지 못한다', () => {
  assert.equal(jsonLdTag([{ name: '</script><b>' }]).match(/<\/script>/g).length, 1);
});

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// 두 배포 경로를 동시에 빌드해 검사한다 (서로 다른 임시 폴더)
test('빌드 결과: 링크, 제목, 구조화 데이터, 피드', { concurrency: true }, (ctx) => Promise.all(['', '/free-ai'].map((base) =>
  ctx.test(`BASE_PATH='${base}'`, async () => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'free-ai-'));
    try {
      await promisify(execFile)(process.execPath, ['scripts/build.mjs'], { cwd: ROOT, env: { ...process.env, BASE_PATH: base, DIST_DIR: dist } });
      const exists = (p) => fs.existsSync(path.join(dist, decodeURIComponent(p), p === '' || p.endsWith('/') ? 'index.html' : ''));
      const files = fs.readdirSync(dist, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /(^|\/)index\.html$/.test(f));
      const tools = fs.readdirSync(path.join(ROOT, 'data/tools')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tools', f), 'utf8')));
      for (const t of tools.filter((t) => t.status === 'ended')) {
        for (const L of LANGS) assert.ok(!fs.readFileSync(path.join(dist, L.prefix, 't', t.id, 'index.html'), 'utf8').includes('guides/'), `${L.prefix}${t.id}: 무료가 끝났는데 가이드가 보임`);
      }
      for (const l of HIDDEN) assert.ok(!fs.existsSync(path.join(dist, l)), `${l}: 공개 전인데 페이지가 있음`);
      const titles = new Map();
      for (const f of files) {
        const html = fs.readFileSync(path.join(dist, f), 'utf8');
        const page = f.replace(/index\.html$/, '');
        for (const [, u] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
          assert.ok(u.startsWith(base + '/'), `${f}: 기준 경로 밖 링크 ${u}`);
          assert.ok(exists(u.slice(base.length + 1)), `${f}: 깨진 링크 ${u}`);
        }
        const title = html.match(/<title>([^<]*)/)[1];
        assert.ok(!titles.has(title), `${f}: 제목 중복 ${title} (${titles.get(title)})`);
        titles.set(title, f);
        assert.ok(html.includes(`<link rel="canonical" href="${SITE}${page}">`), `${f}: canonical`);
        assert.ok(!/>(undefined|null|NaN)</.test(html) && !/content="[^"]*(undefined|NaN)/.test(html), `${f}: 빈 값`);

        // 언어: html lang, 서로를 가리키는 hreflang, 전환 메뉴. 공개 전 언어는 어디에도 없다
        const L = LANGS.find((x) => !x.isSource && page.startsWith(x.prefix)) || LANGS.find((x) => x.isSource);
        const rest = page.slice(L.prefix.length);
        assert.ok(html.includes(`<html lang="${L.html}"`), `${f}: html lang`);
        const alts = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
        assert.deepEqual(Object.keys(alts).filter((k) => k !== 'x-default').sort(), LANGS.map((x) => x.hreflang).sort(), `${f}: hreflang`);
        for (const x of LANGS) {
          assert.equal(alts[x.hreflang], `${SITE}${x.prefix}${rest}`, `${f}: hreflang 주소`);
          assert.ok(exists(x.prefix + rest), `${f}: ${x.id} 페이지 없음`);
          assert.ok(html.includes(`href="${base}/${x.prefix}${rest}"`), `${f}: 언어 메뉴 ${x.id}`);
        }

        const text = unesc(html.replace(/<script[\s\S]*?<\/script>/g, ''));
        for (const [, raw] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
          for (const node of JSON.parse(raw)['@graph']) {
            if (node['@type'] === 'BreadcrumbList') {
              const shown = [...html.match(/<nav class="crumbs"[\s\S]*?<\/nav>/)[0].matchAll(/<(?:a|span aria-current)[^>]*>([^<]*)</g)].map((m) => unesc(m[1]));
              assert.deepEqual(node.itemListElement.map((x) => x.name), shown, `${f}: 경로 표시가 화면과 다름`);
            }
            for (const x of node.itemListElement || []) {
              const p = (x.item || x.url).slice(SITE.length);
              assert.ok(exists(p), `${f}: 구조화 데이터의 없는 주소 ${p}`);
              assert.ok(text.includes(x.name), `${f}: 화면에 없는 이름 ${x.name}`);
              if (x.url) assert.ok(html.includes(`href="${base}/${p}"`), `${f}: 화면에 없는 목록 항목 ${p}`);
            }
          }
        }
      }
      const locs = [...fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]*)<\/loc><lastmod>([^<]*)</g)];
      assert.equal(locs.length, files.length);
      for (const [, loc, mod] of locs) assert.ok(exists(loc.slice(SITE.length)) && /^\d{4}-\d{2}-\d{2}$/.test(mod), loc);
      for (const [, u] of fs.readFileSync(path.join(dist, 'weekly.xml'), 'utf8').matchAll(/(?:<link>|href=&quot;)https:\/\/free-ai\.today\/([^<&#]*)/g)) assert.ok(exists(u), `weekly.xml: ${u}`);
    } finally {
      fs.rmSync(dist, { recursive: true, force: true });
    }
  })
)));
