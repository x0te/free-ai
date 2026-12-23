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
const HUMAN_CHECK = /complete security verification|confirm you are human|verify you are human|quick security check|one more step before you proceed|봇도 DuckDuckGo|just a moment\.\.\.|사람인지 확인하십시오|사람인지 확인하는 중|보안 확인 수행 중|잠시만 기다리십시오|unusual traffic|you have been blocked|브라우저를 확인하지 못했습니다|액세스가 일시적으로 제한|곧 다시 디자인을 시작하실 수/i;

class Blocked extends Error {}

async function assertNotBlocked(page) {
  const read = (f) => f.evaluate(() => document.body?.innerText || '').catch(() => '');
  const t = await read(page.mainFrame());
  // 글이 긴 페이지에서는 화면 가운데에 뜬 창의 글자를 따로 읽는다
  const modal = await page.evaluate(() => {
    let el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (let i = 0; i < 6 && el?.parentElement && el.parentElement !== document.body; i++) el = el.parentElement;
    return (el?.innerText || '').slice(0, 1500);
  }).catch(() => '');
  const hit = HUMAN_CHECK.exec(`${await page.title()} ${t.slice(0, 3000)} ${modal}`);
  if (hit) throw new Blocked(`사람 확인(CAPTCHA)이나 접속 차단 화면: ${hit[0]}`);
  // 구글 확인 창처럼 iframe 안에 뜨는 것도 본다. 로그인 창에 붙은 확인 위젯은 화면이 가려지지 않으므로 막힘으로 보지 않는다
  const inner = (await Promise.all(page.frames().filter((f) => f !== page.mainFrame()).map(read))).join(' ');
  if (/비정상적인 트래픽|unusual traffic|로봇이 아니라 실제 사용자/i.test(inner)) throw new Blocked('사람 확인(CAPTCHA) 창');
  // 차단 화면에는 접속한 사람의 IP 가 나온다. 어떤 화면이든 IP 가 보이면 저장하지 않는다
  if (/(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/.test(`${t} ${inner}`)) throw new Error('화면에 IP 주소가 보여 저장하지 않음');
}

// ── 요소 찾기 ──
// '@로그인|Log in' : 보이는 글자가 정확히 같은 버튼·링크 (앞에 적은 것부터). 그 밖에는 Playwright 선택자.
// 'last:' 를 앞에 붙이면 여러 개 중 마지막. iframe 안(Hugging Face Space 등)도 찾는다.
const CLICKABLE = 'a,button,[role=button],[role=tab],[role=link],[role=menuitem],[role=option],[role=radio],label,summary,input[type=submit]';
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function lookup(page, sel) {
  const last = sel.startsWith('last:');
  const q = sel.replace(/^last:/, '');
  for (const frame of page.frames()) {
    const tries = q.startsWith('@')
      ? q.slice(1).split('|').flatMap((x) => {
          const re = new RegExp(`^\\s*${escRe(x.trim())}\\s*$`, 'i');
          return [frame.locator(CLICKABLE).filter({ hasText: re }), frame.getByRole('button', { name: re }), frame.getByRole('link', { name: re }), frame.getByText(re)];
        })
      : [frame.locator(q)];
    for (const t of tries) {
      const els = t.filter({ visible: true });
      const n = await els.count().catch(() => 0);
      if (!n) continue;
      if (last) return els.last();
      // 화면 안에 있고, 다른 것에 덮이거나 꺼져 있지 않은 것을 먼저 고른다
      const { width, height } = page.viewportSize();
      let inView = null;
      for (let i = 0; i < Math.min(n, 8); i++) {
        const el = els.nth(i);
        const b = await el.boundingBox().catch(() => null);
        if (!b || b.width <= 3 || b.x < -5 || b.y < -5 || b.x >= width - 5 || b.y >= height - 5) continue;
        inView ??= el;
        const free = await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          const top = e.getRootNode().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !e.closest('[inert],[aria-disabled=true]') && (!top || e.contains(top) || top.contains(e));
        }).catch(() => false);
        if (free) return el;
      }
      return inView ?? els.first();
    }
  }
  return null;
}
async function find(page, sel, timeout = 15000) {
  const until = Date.now() + timeout;
  for (;;) {
    const el = await lookup(page, sel).catch(() => null);
    if (el) return el;
    if (Date.now() > until) throw new Error(`찾지 못함: ${sel}`);
    await page.waitForTimeout(400);
  }
}

// ── 가리는 것 치우기 ── 쿠키는 거부만 누른다. 거부 버튼이 없으면 그대로 둔다
const REJECT = '@모두 거부|모든 쿠키 거부|거부|거절|비필수사항 거부|선택적 쿠키 거부|필수 항목만|필수 쿠키만 사용|아니요, 고마워요|괜찮아요 / No thanks|Reject|Reject all|Reject all cookies|Decline|Decline all|Deny|Deny all|Only necessary|Necessary only|Essential only|Reject non-essential|Only essential|Use necessary cookies only|Keep English';
const CLOSE = ":is(button,[role=button],a,div,span)[aria-label='닫기'],:is(button,[role=button])[aria-label='Close' i],:is(button,[role=button])[aria-label='close dialog' i],:is(button,[role=button])[aria-label='Close modal' i],:is(button,[role=button])[aria-label='Dismiss' i],:is(button,[role=button])[aria-label='배너 닫기']";
async function dismiss(page, list = [], first = false) {
  const press = async (sel) => {
    const el = await lookup(page, sel).catch(() => null);
    if (!el) return;
    await el.click({ timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(700);
  };
  if (page.url().startsWith('https://accounts.google.com')) return;
  if (first) for (const sel of list) await press(sel);
  await press(REJECT);
  if (first) {
    // 구글 사이트의 쿠키 안내는 '나중에'가 거부다
    if (/google|withgoogle|flowmusic/.test(page.url())) await press('@나중에');
    if (await page.locator('[role=dialog],[aria-modal=true]').filter({ visible: true }).count()) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
    await press(CLOSE);
    await press(CLOSE);
    await press('.grippy-host'); // 아래에 붙는 구글 광고 접기
  }
}

// ── 표시할 테두리 ── [x, y, 너비, 높이] (%)
function toBox(r, { width: W, height: H }) {
  const x1 = Math.max(2, Math.min(...r.map((b) => b.x)) - 5);
  const y1 = Math.max(2, Math.min(...r.map((b) => b.y)) - 5);
  const x2 = Math.min(W - 2, Math.max(...r.map((b) => b.x + b.width)) + 5);
  const y2 = Math.min(H - 2, Math.max(...r.map((b) => b.y + b.height)) + 5);
  if (x2 <= x1 || y2 <= y1) throw new Error('대상이 화면 밖');
  const pc = (n, d) => Math.round((n / d) * 1000) / 10;
  return [pc(x1, W), pc(y1, H), pc(x2 - x1, W), pc(y2 - y1, H)];
}
// 선택자가 여러 개면 모두 감싼다. 누를 요소의 실제 글자도 돌려준다
async function boxOf(page, sel, viewport, scroll = true) {
  if (!sel) return { box: null };
  // 목록이 다시 그려지는 순간에는 위치가 비어 나오므로 다시 잰다
  for (let i = 0; ; i++) {
    const els = [];
    for (const x of [sel].flat()) els.push(await find(page, x));
    if (scroll) for (const el of els) await el.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    const r = await Promise.all(els.map((el) => el.boundingBox({ timeout: 3000 }).catch(() => null)));
    if (r.every(Boolean)) {
      const label = await els[0].evaluate((n) => (n.innerText || n.value || n.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).catch(() => '');
      return { box: toBox(r, viewport), label };
    }
    if (i === 8) throw new Error(`위치를 알 수 없음: ${sel}`);
    await page.waitForTimeout(400);
  }
}

// ── 로그인 화면 ── 실제로 보이는 가입 방법을 읽어 설명과 테두리를 만든다
const HOSTS = [[/accounts\.google\.com/, 'Google', '#identifierId'], [/login\.(microsoftonline|live)\.com/, 'Microsoft', 'input[type=email]'], [/nid\.naver\.com/, '네이버', 'input#id']];
async function loginOptions(page, viewport) {
  for (const [re, name, sel] of HOSTS) if (re.test(page.url())) return { text: `${name} 계정으로 로그인하세요.`, box: (await boxOf(page, sel, viewport)).box };
  for (let i = 0; i < 12; i++) {
    let hits = [];
    for (const frame of page.frames()) {
      const off = frame === page.mainFrame() ? { x: 0, y: 0 } : await frame.frameElement().then((e) => e.boundingBox()).catch(() => null);
      if (!off) continue;
      const got = await frame.evaluate(() => {
        const KINDS = [['Google', /google|구글/i], ['Apple', /apple|애플/i], ['카카오', /kakao|카카오/i], ['네이버', /naver|네이버/i], ['GitHub', /github/i], ['Microsoft', /microsoft/i], ['Facebook', /facebook|페이스북/i], ['Instagram', /instagram/i], ['Discord', /discord/i], ['X', /(with|using) (x|twitter)$|^(x|twitter)$|^x(로|으로)|트위터/i], ['전화번호', /phone|휴대폰|휴대 ?전화|전화 ?번호/i], ['이메일', /e-?mail|이메일|전자 메일/i]];
        const out = [];
        // 로그인 창이 웹 컴포넌트(shadow DOM) 안에 있는 사이트도 있다
        const all = (root) => [...root.querySelectorAll('*')].flatMap((e) => (e.shadowRoot ? [e, ...all(e.shadowRoot)] : [e]));
        for (const el of all(document)) {
          if (!el.matches('a,button,[role=button],[role=link],input,div,span,li')) continue;
          // 버튼을 div 로 만든 사이트가 있다. 손 모양 커서일 때만 버튼으로 본다
          if (/^(DIV|SPAN|LI)$/.test(el.tagName) && !el.role && (el.childElementCount > 6 || getComputedStyle(el).cursor !== 'pointer')) continue;
          const r = el.getBoundingClientRect();
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || r.width < 12 || r.height < 12 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
          const input = el.tagName === 'INPUT';
          if (input && !/^(email|text|tel|)$/.test(el.type)) continue;
          // 앞에 다른 것이 덮고 있으면 제외 (로그인 창 뒤의 버튼)
          const top = el.getRootNode().elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
          if (top && !el.contains(top) && !top.contains(el)) continue;
          const alt = [...el.querySelectorAll('img,svg title')].map((n) => n.alt || n.textContent || '').join(' ');
          const label = (input ? `${el.type === 'email' ? 'email' : ''} ${el.name} ${el.placeholder} ${el.autocomplete} ${el.labels?.[0]?.innerText || ''}` : el.innerText?.trim() || el.getAttribute('aria-label') || el.title || alt).trim();
          if (!label || label.length > (input ? 200 : 60) || /약관|정책|terms|privacy|policy|play|app ?store|비밀번호|password|add to|extension|강조|search|검색|download|다운로드/i.test(label)) continue;
          const kind = KINDS.find(([, re]) => re.test(label));
          if (kind) out.push({ kind: kind[0], x: r.left, y: r.top, width: r.width, height: r.height });
        }
        return out;
      }).catch(() => []);
      hits.push(...got.map((g) => ({ ...g, x: g.x + off.x, y: g.y + off.y })));
    }
    if (hits.length) {
      const mid = [...hits].sort((a, b) => a.y - b.y)[Math.floor(hits.length / 2)].y;
      hits = hits.filter((x) => Math.abs(x.y - mid) < 380);
      const kinds = [...new Set(hits.sort((a, b) => a.y - b.y || a.x - b.x).map((x) => x.kind))];
      const text = kinds.length > 1 ? `${kinds.join(', ')} 중 하나로 가입하거나 로그인하세요.` : kinds[0] === '이메일' ? '이메일 주소로 가입하거나 로그인하세요.' : `${kinds[0]} 계정으로 로그인하세요.`;
      return { text, box: toBox(hits, viewport) };
    }
    await page.waitForTimeout(800);
  }
  throw new Error('로그인 방법을 찾지 못함');
}

const MENU = ":is(button,a,[role=button]):is([aria-label*='menu' i],[aria-label*='메뉴'],[aria-label*='navigation' i],[aria-label*='사이드바 열기'],[aria-label*='sidebar' i],[class*='hamburger' i],[class*='menu-toggle' i],[class*='menu-button' i])";

// 이름표가 없는 메뉴 아이콘: 화면 맨 위 줄에서 가장 오른쪽에 있는, 글자 없는 작은 그림 버튼
async function menuSelector(page) {
  if (await lookup(page, MENU)) return MENU;
  const ok = await page.evaluate(() => {
    const hit = [...document.querySelectorAll('button,a,[role=button],label,div,span,img,svg')].filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 14 || r.width > 64 || r.height < 10 || r.height > 64 || r.top < 0 || r.bottom > 110 || r.right > innerWidth + 2 || r.left < innerWidth * 0.7) return false;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.textContent.trim()) return false;
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return (el.contains(top) || top?.contains(el)) && getComputedStyle(el).cursor === 'pointer';
    }).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
    hit?.setAttribute('data-guide-menu', '');
    return !!hit;
  }).catch(() => false);
  return ok ? '[data-guide-menu]' : null;
}

async function runVariant(browser, id, def, v) {
  const ctx = await browser.newContext(VARIANTS[v]);
  const { viewport } = VARIANTS[v];
  let page = await ctx.newPage();
  const shots = [];
  for (const x of ['png', 'txt']) fs.rmSync(path.join(DEBUG, `${id}-${v}.${x}`), { force: true });
  const shoot = async (acts) => {
    await assertNotBlocked(page);
    const cdp = await ctx.newCDPSession(page);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: QUALITY });
    await cdp.detach();
    shots.push({ acts, buf: Buffer.from(data, 'base64') });
  };
  try {
    await page.goto(def.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(def.settle ?? 7000);
    await assertNotBlocked(page);
    await dismiss(page, def.dismiss, true);
    for (const shot of def.shots) {
      if (shot.on && shot.on !== v) continue;
      await assertNotBlocked(page);
      if (shots.length) await dismiss(page, [], shot.close);
      // 휴대폰이나 좁은 창에서는 버튼이 접힌 메뉴 안에 있을 때가 많다. 메뉴를 여는 화면을 한 장 더 찍는다
      const goal = shot.acts.find((x) => x.click)?.click;
      if (goal && !shot.acts.some((x) => x.fill) && !(await find(page, goal, 3000).catch(() => null))) {
        const menu = await menuSelector(page);
        if (menu) {
          await shoot([{ text: '메뉴를 여세요.', box: (await boxOf(page, menu, viewport)).box }]);
          await (await find(page, menu)).click({ timeout: 5000 });
          await page.waitForTimeout(1500);
        }
      }
      // 입력을 먼저 채운 뒤, 이 화면에서 할 일을 전부 표시해 한 장으로 찍고, 마지막에 누른다
      for (const act of shot.acts.filter((x) => x.fill)) {
        // 화면이 뒤늦게 다시 그려지며 입력이 지워지는 사이트가 있어 들어갔는지 확인한다
        for (let i = 0; ; i++) {
          const el = await find(page, act.fill);
          await el.click({ timeout: 15000 });
          if (act.clear) await page.keyboard.press('ControlOrMeta+A');
          await page.keyboard.insertText(act.value);
          await page.waitForTimeout(1500);
          const now = await (await find(page, act.fill)).evaluate((n) => n.value ?? n.innerText).catch(() => '');
          if (now.includes(act.value)) break;
          if (i === 2) throw new Error(`입력이 들어가지 않음: ${act.fill}`);
        }
      }
      const acts = [];
      // 표시할 것이 여럿이면 먼저 모두 화면에 들어오게 맞춘 뒤 위치를 잰다. 재면서 스크롤하면 앞의 테두리가 어긋난다
      const sels = shot.acts.flatMap((x) => x.fill ?? x.click ?? x.mark ?? []);
      const together = sels.length > 1;
      if (together) {
        const els = [];
        for (const x of sels) els.push(await find(page, x));
        const inView = async () => (await Promise.all(els.map((e) => e.boundingBox()))).every((b) => b && b.y >= 0 && b.y + b.height <= viewport.height);
        for (const block of ['nearest', 'center', 'start', 'end']) {
          if (await inView()) break;
          await els[0].evaluate((n, b) => n.scrollIntoView({ block: b }), block);
          await page.waitForTimeout(500);
        }
        if (!(await inView())) throw new Error('할 일이 한 화면에 다 들어오지 않음. shots 를 나누세요');
      }
      for (const act of shot.acts) {
        if (act.login) {
          acts.push(await loginOptions(page, viewport));
          continue;
        }
        const { box, label } = await boxOf(page, act.fill ?? act.click ?? act.mark, viewport, !together);
        // 설명을 안 적으면 화면에 보이는 버튼 이름을 그대로 쓴다
        acts.push({ text: act.text ?? `'${label}' 버튼을 누르세요.`, box });
        if (!act.text && !label) throw new Error(`버튼 이름이 없어 설명(text)이 필요함: ${act.click ?? act.mark}`);
      }
      await shoot(acts);
      const tabs = ctx.pages().length;
      for (const act of shot.acts.filter((x) => x.click)) {
        // press: 자동완성 층 같은 것이 버튼을 덮을 때 먼저 누를 키
        if (act.press) await page.keyboard.press(act.press);
        await (await find(page, act.click)).click({ timeout: 10000 });
      }
      if (shot.wait) await find(page, shot.wait, shot.timeout ?? 45000);
      await page.waitForTimeout(shot.settle ?? 4500);
      if (ctx.pages().length > tabs) {
        page = ctx.pages().at(-1); // 새 탭으로 열리는 사이트
        await page.waitForLoadState('domcontentloaded').catch(() => {});
        await page.waitForTimeout(3000);
      }
    }
    return { shots };
  } catch (e) {
    fs.mkdirSync(DEBUG, { recursive: true });
    await page.screenshot({ path: path.join(DEBUG, `${id}-${v}.png`), timeout: 8000 }).catch(() => {});
    const els = await Promise.race([page
      .evaluate(() =>
        [...document.querySelectorAll('a,button,input,textarea,[contenteditable=true],[role=button]')]
          .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width)
          .map((el) => [el.tagName, (el.innerText || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 60), el.getAttribute('aria-label'), el.id, el.dataset.testid].join(' | '))
          .join('\n'))
      .catch(() => ''), new Promise((r) => setTimeout(r, 5000, ''))]);
    fs.writeFileSync(path.join(DEBUG, `${id}-${v}.txt`), `${page.url()}\n${e.message.replace(/\x1b\[\d+m/g, '').split('\n').slice(0, 12).join('\n')}\n\n${els}`);
    // 몇 단계 간 뒤에 막혔으면 거기까지만 남긴다
    if (e instanceof Blocked) return shots.length ? { shots, end: 'human' } : { blocked: e.message };
    return { error: `${shots.length + 1}번째 화면: ${e.message.split('\n')[0]}` };
  } finally {
    await Promise.race([ctx.close(), new Promise((r) => setTimeout(r, 5000))]).catch(() => {});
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
    // 이번에만 중간에 막혔으면 끝까지 찍어 둔 이전 화면을 지킨다
    if (r.end === 'human' && meta[v]?.shots?.length > r.shots.length) continue;
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (new RegExp(`^${v}\\d+\\.webp$`).test(f)) fs.rmSync(path.join(dir, f));
    const { width, height } = VARIANTS[v].viewport;
    meta[v] = { captured: today, width, height, ...(r.end && { end: r.end }), shots: r.shots.map(({ buf, ...s }, i) => {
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
// 다른 도메인의 iframe(Hugging Face Space, 구글 로그인 버튼)이 배율이 어긋나 잘려 찍히는 것을 막으려고 사이트 격리를 끈다.
// 창을 화면 밖에 띄워 작업을 방해하지 않는다. 자동화 표시는 숨기지 않는다
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME, headless: false, args: ['--window-position=-3000,0', '--mute-audio', '--disable-features=IsolateOrigins,site-per-process', '--disable-site-isolation-trials'] });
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
