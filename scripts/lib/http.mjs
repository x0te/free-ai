// 수집 스크립트 공용: 신분을 밝힌 User-Agent, robots.txt 준수, 시간 제한.
// 로그인·봇 차단은 우회하지 않는다. 막히면 막혔다고 돌려준다.
export const BOT = 'free-ai-bot';
export const UA = `${BOT}/1.0 (+https://github.com/x0te/free-ai)`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// robots.txt → 이 봇에 적용되는 규칙 (전용 묶음이 있으면 그것, 없으면 *)
export function parseRobots(txt, bot = BOT) {
  const groups = [];
  let cur = null;
  let inAgents = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'user-agent') {
      if (!inAgents) groups.push((cur = { agents: [], rules: [], delay: 0 }));
      cur.agents.push(m[2].toLowerCase());
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (!cur) continue;
    if ((key === 'allow' || key === 'disallow') && m[2]) cur.rules.push({ allow: key === 'allow', path: m[2] });
    if (key === 'crawl-delay') cur.delay = Number(m[2]) || 0;
  }
  const own = groups.filter((g) => g.agents.includes(bot));
  const use = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  return { rules: use.flatMap((g) => g.rules), delay: Math.max(0, ...use.map((g) => g.delay)) };
}

// 가장 긴 규칙이 이기고, 길이가 같으면 Allow (RFC 9309)
export function robotsAllows({ rules }, pathAndQuery) {
  let best = null;
  for (const r of rules) {
    const end = r.path.endsWith('$');
    const body = (end ? r.path.slice(0, -1) : r.path).split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    if (!new RegExp('^' + body + (end ? '$' : '')).test(pathAndQuery)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

async function request(url, { timeout, maxBytes, headers }) {
  const signal = AbortSignal.timeout(timeout);
  const res = await fetch(url, { redirect: 'manual', signal, headers: { 'user-agent': UA, 'accept-language': 'en,ko;q=0.8', ...headers } });
  const chunks = [];
  let size = 0;
  if (res.body) {
    for await (const c of res.body) {
      chunks.push(c);
      if ((size += c.length) >= maxBytes) break;
    }
  }
  return { status: res.status, headers: res.headers, body: decodeBody(Buffer.concat(chunks), res.headers.get('content-type') || '') };
}

// UTF-8 이 아닌 사이트(EUC-KR, GBK, Shift_JIS, windows-1251 …)도 읽는다
export function decodeBody(buf, type) {
  const head = buf.subarray(0, 1024).toString('latin1');
  const name = type.match(/charset=["']?([\w-]+)/i)?.[1] || head.match(/<\?xml[^>]*encoding=["']([\w-]+)/i)?.[1] || head.match(/<meta[^>]*charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
  try { return new TextDecoder(name).decode(buf); } catch { return buf.toString('utf8'); }
}

const robotsCache = new Map();
export function robotsFor(origin) {
  if (!robotsCache.has(origin)) {
    robotsCache.set(origin, (async () => {
      try {
        let url = origin + '/robots.txt';
        for (let hop = 0; hop < 5; hop++) {
          const r = await request(url, { timeout: 15000, maxBytes: 500e3 });
          const loc = r.status >= 300 && r.status < 400 && r.headers.get('location');
          if (loc) { url = new URL(loc, url).href; continue; }
          if (r.status >= 500 || r.status === 429) return { unreachable: true };
          // 4xx 는 "규칙 없음". HTML 이 오면(주소를 앱 화면으로 돌리는 사이트) 규칙이 없는 것으로 본다
          return r.status >= 400 || /^\s*</.test(r.body) ? { rules: [], delay: 0 } : parseRobots(r.body);
        }
      } catch {}
      return { unreachable: true };
    })());
  }
  return robotsCache.get(origin);
}

// 결과: { status, body, type, url } 또는 { error: 'robots' | 'robots-unreachable' | 'network' | 'redirects' }
export async function politeGet(url, { timeout = 20000, maxBytes = 3e6, headers = {} } = {}) {
  let cur = url;
  for (let hop = 0; hop < 6; hop++) {
    const u = new URL(cur);
    if (!/^https?:$/.test(u.protocol)) return { error: 'network', detail: u.protocol, url: cur };
    const robots = await robotsFor(u.origin);
    if (robots.unreachable) return { error: 'robots-unreachable', url: cur };
    if (!robotsAllows(robots, u.pathname + u.search)) return { error: 'robots', url: cur };
    let r;
    try {
      r = await request(cur, { timeout, maxBytes, headers });
    } catch (e) {
      return { error: 'network', detail: e.name === 'TimeoutError' ? '시간 초과' : e.cause?.code || e.name, url: cur };
    }
    const loc = r.status >= 300 && r.status < 400 && r.headers.get('location');
    if (!loc) return { status: r.status, body: r.body, type: r.headers.get('content-type') || '', url: cur };
    cur = new URL(loc, cur).href;
  }
  return { error: 'redirects', url: cur };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
  });
// 외부 글을 마크다운 보고서에 안전하게 넣는다 (링크·태그·코드가 살아나지 않게)
export const mdText = (s, max = 220) => {
  const t = s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  return (t.length > max ? t.slice(0, max) + '…' : t).replace(/[\\`<>[\]|]/g, (c) => '\\' + c);
};
