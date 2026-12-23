// 서비스별 클릭 가이드 캡처. 단계 정의(data/guides/<id>.json)대로 실제 사이트를 눌러 가며 찍는다.
//   결과: public/guides/<id>/{d,m}<n>.webp + guide.json (d=데스크톱, m=휴대폰, 누를 위치는 % 좌표)
// 사용: npm ci && node scripts/capture-guides.mjs [id …]     (id를 안 쓰면 전체)
//   --check    찍지 않고 단계가 아직 통하는지만 확인
//   --only=d   데스크톱만 (m: 휴대폰만). 다른 쪽 결과는 그대로 둔다
//   --jobs=4   동시에 여는 사이트 수
// 원칙: 매번 로그인 없는 새 프로필. 가입·개인정보 입력·결제·CAPTCHA 통과는 하지 않는다. 사람 확인이 뜨면 blocked로 기록하고 멈춘다.
// 실패하면 기존 이미지는 건드리지 않고 .guide-debug/ 에 그때 화면과 누를 수 있는 요소 목록을 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFS = path.join(ROOT, 'data/guides');
const OUT = path.join(ROOT, 'public/guides');
const DEBUG = path.join(ROOT, '.guide-debug');
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const CHECK = args.includes('--check');
const only = opt('only', 'dm');
const jobs = Number(opt('jobs', 4));
const ids = args.filter((a) => !a.startsWith('--'));
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

const common = { locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: 'light' };
const VARIANTS = {
  d: { ...common, viewport: { width: 1200, height: 750 }, deviceScaleFactor: 1.5 },
  m: { ...devices['Pixel 7'], ...common, viewport: { width: 390, height: 700 }, screen: { width: 390, height: 700 }, deviceScaleFactor: 2 },
};
const QUALITY = 60;
const HUMAN_CHECK = /confirm you are human|verify you are human|just a moment|사람인지 확인|잠시만 기다리십시오|unusual traffic/i;

class Blocked extends Error {}

async function assertNotBlocked(page) {
  const text = `${await page.title()} ${await page.evaluate(() => (document.body?.innerText || '').slice(0, 600))}`;
  if (HUMAN_CHECK.test(text)) throw new Blocked('사람 확인(CAPTCHA) 화면');
}

// 보이는 것 중 첫 번째. 같은 버튼이 여러 개면 'last:' 를 붙여 마지막 것을 고른다
const find = (page, sel) => {
  const els = page.locator(sel.replace(/^last:/, '')).filter({ visible: true });
  return sel.startsWith('last:') ? els.last() : els.first();
};

// 쿠키 안내·앱 설치 팝업 닫기. 있을 때만 누른다
async function dismiss(page, list = []) {
  for (const sel of list) {
    const el = find(page, sel);
    if (await el.isVisible().catch(() => false)) {
      await el.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(700);
    }
  }
}

// 표시할 테두리 위치 [x, y, 너비, 높이] (%). 선택자가 여러 개면 모두 감싼다
async function boxOf(page, sel, { width: W, height: H }) {
  if (!sel) return null;
  const els = [sel].flat().map((s) => find(page, s));
  for (const el of els) {
    await el.waitFor({ timeout: 15000 });
    await el.scrollIntoViewIfNeeded();
  }
  // 목록이 다시 그려지는 순간에는 위치가 비어 나오므로 잠깐 기다렸다 다시 잰다
  let r;
  for (let i = 0; i < 10; i++) {
    r = await Promise.all(els.map((el) => el.boundingBox()));
    if (r.every(Boolean)) break;
    await page.waitForTimeout(300);
  }
  if (!r.every(Boolean)) throw new Error(`위치를 알 수 없음: ${sel}`);
  const x1 = Math.max(2, Math.min(...r.map((b) => b.x)) - 5);
  const y1 = Math.max(2, Math.min(...r.map((b) => b.y)) - 5);
  const x2 = Math.min(W - 2, Math.max(...r.map((b) => b.x + b.width)) + 5);
  const y2 = Math.min(H - 2, Math.max(...r.map((b) => b.y + b.height)) + 5);
  if (x2 <= x1 || y2 <= y1) throw new Error(`대상이 화면 밖: ${sel}`);
  const pc = (n, d) => Math.round((n / d) * 1000) / 10;
  return [pc(x1, W), pc(y1, H), pc(x2 - x1, W), pc(y2 - y1, H)];
}

async function runVariant(browser, id, def, v) {
  const ctx = await browser.newContext(VARIANTS[v]);
  const page = await ctx.newPage();
  const shots = [];
  for (const x of ['png', 'txt']) fs.rmSync(path.join(DEBUG, `${id}-${v}.${x}`), { force: true });
  try {
    await page.goto(def.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(def.settle ?? 7000);
    await assertNotBlocked(page);
    await dismiss(page, def.dismiss);
    for (const shot of def.shots) {
      if (shot.on && shot.on !== v) continue;
      await assertNotBlocked(page);
      // 입력을 먼저 채운 뒤, 이 화면에서 할 일을 전부 표시해 한 장으로 찍고, 마지막에 누른다
      for (const act of shot.acts.filter((x) => x.fill)) {
        // 화면이 뒤늦게 다시 그려지며 입력이 지워지는 사이트가 있어 들어갔는지 확인한다
        for (let i = 0; ; i++) {
          const el = find(page, act.fill);
          await el.click({ timeout: 15000 });
          await page.keyboard.insertText(act.value);
          await page.waitForTimeout(1500);
          const now = await find(page, act.fill).evaluate((n) => n.value ?? n.innerText).catch(() => '');
          if (now.includes(act.value)) break;
          if (i === 2) throw new Error(`입력이 들어가지 않음: ${act.fill}`);
        }
      }
      const acts = [];
      for (const act of shot.acts) acts.push({ text: act.text, box: await boxOf(page, act.fill ?? act.click ?? act.mark, VARIANTS[v].viewport) });
      const cdp = await ctx.newCDPSession(page);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: QUALITY });
      await cdp.detach();
      shots.push({ acts, buf: Buffer.from(data, 'base64') });
      for (const act of shot.acts.filter((x) => x.click)) {
        // press: 자동완성 층 같은 것이 버튼을 덮을 때 먼저 누를 키
        if (act.press) await page.keyboard.press(act.press);
        await find(page, act.click).click({ timeout: 10000 });
      }
      if (shot.wait) await find(page, shot.wait).waitFor({ timeout: 45000 });
      await page.waitForTimeout(shot.settle ?? 3000);
    }
    return { shots };
  } catch (e) {
    fs.mkdirSync(DEBUG, { recursive: true });
    await page.screenshot({ path: path.join(DEBUG, `${id}-${v}.png`) }).catch(() => {});
    const els = await page
      .evaluate(() =>
        [...document.querySelectorAll('a,button,input,textarea,[contenteditable=true],[role=button]')]
          .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width)
          .map((el) => [el.tagName, (el.innerText || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 60), el.getAttribute('aria-label'), el.id, el.dataset.testid].join(' | '))
          .join('\n'))
      .catch(() => '');
    fs.writeFileSync(path.join(DEBUG, `${id}-${v}.txt`), `${page.url()}\n${e.message.replace(/\x1b\[\d+m/g, "").split("\n").slice(0, 12).join("\n")}\n\n${els}`);
    if (e instanceof Blocked) return { blocked: e.message };
    return { error: `${shots.length + 1}번째 화면: ${e.message.split('\n')[0]}` };
  } finally {
    await ctx.close();
  }
}

function save(id, results) {
  const dir = path.join(OUT, id);
  const metaPath = path.join(dir, 'guide.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  for (const [v, r] of Object.entries(results)) {
    if (r.error) continue;
    // 한 번 찍어 둔 화면이 있으면 이번에만 막힌 것으로 덮지 않는다
    if (r.blocked) {
      if (!meta[v]?.shots) meta[v] = { captured: today, blocked: r.blocked };
      continue;
    }
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (new RegExp(`^${v}\\d+\\.webp$`).test(f)) fs.rmSync(path.join(dir, f));
    const { width, height } = VARIANTS[v].viewport;
    meta[v] = { captured: today, width, height, shots: r.shots.map(({ buf, ...s }, i) => {
      fs.writeFileSync(path.join(dir, `${v}${i + 1}.webp`), buf);
      return { ...s, img: `${v}${i + 1}.webp` };
    }) };
  }
  if (!Object.keys(meta).length) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 1) + '\n');
}

const all = fs.readdirSync(DEFS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const id of ids) if (!all.includes(id)) throw new Error(`data/guides/${id}.json 이 없습니다`);
const queue = (ids.length ? ids : all)
  .map((id) => [id, JSON.parse(fs.readFileSync(path.join(DEFS, `${id}.json`), 'utf8'))])
  .filter(([, def]) => !def.use); // use: 다른 가이드의 화면을 같이 씀

const started = Date.now();
let failed = 0;
// 창을 화면 밖에 띄워 작업을 방해하지 않는다. 자동화 표시는 숨기지 않는다
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME, headless: false, args: ['--window-position=-3000,0'] });
await Promise.all(Array.from({ length: jobs }, async () => {
  for (let item; (item = queue.shift()); ) {
    const [id, def] = item;
    const vs = ['d', 'm'].filter((v) => only.includes(v));
    const rs = await Promise.all(vs.map((v) => runVariant(browser, id, def, v)));
    const results = Object.fromEntries(vs.map((v, i) => [v, rs[i]]));
    if (!CHECK) save(id, results);
    for (const [v, r] of Object.entries(results)) {
      if (r.error) failed++;
      const kb = r.shots ? Math.round(r.shots.reduce((n, s) => n + s.buf.length, 0) / 1024) : 0;
      console.log(`${r.error ? '실패' : r.blocked ? '막힘' : '완료'}  ${id} [${v}] ${r.error || r.blocked || `${r.shots.length}장 ${kb}KB`}`);
    }
  }
}));
await browser.close();
console.log(`${Math.round((Date.now() - started) / 1000)}초, 실패 ${failed}`);
process.exitCode = failed ? 1 : 0;
