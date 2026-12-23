// 클릭 가이드 읽기·표시. 정의는 data/guides/<id>.json, 화면은 public/guides/<id>/ (scripts/capture-guides.mjs 가 만든다)
// 가이드가 깨져 있어도 매일 도는 데이터 갱신을 막지 않도록, 문제 있는 것은 경고만 하고 뺀다.
import fs from 'node:fs';
import path from 'node:path';

const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

export function loadGuides(root) {
  const dir = path.join(root, 'data/guides');
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const id = f.slice(0, -5);
    try {
      const own = readJSON(path.join(dir, f));
      const src = own.use || id;
      const def = own.use ? readJSON(path.join(dir, `${src}.json`)) : own;
      const shotDir = path.join(root, 'public/guides', src);
      const meta = readJSON(path.join(shotDir, 'guide.json'));
      const views = {};
      for (const v of ['d', 'm']) {
        if (!meta[v]?.shots?.length) continue;
        for (const s of meta[v].shots) if (!fs.existsSync(path.join(shotDir, s.img))) throw new Error(`${s.img} 없음`);
        views[v] = meta[v];
      }
      if (Object.keys(views).length) out[id] = { src, end: def.end, ...views };
    } catch (e) {
      console.warn(`가이드 제외 ${id}: ${e.message}`);
    }
  }
  return out;
}

// 가이드가 끝나는 이유. 확인하지 못한 다음 단계가 있다는 것을 알린다
const END = {
  login: '로그인 이후 단계는 준비 중입니다.',
  human: '다음 화면에서 사람 확인이 나와 여기까지만 담았습니다. 이후 단계는 준비 중입니다.',
  install: '설치한 뒤 단계는 준비 중입니다.',
  upload: '파일을 올린 뒤 단계는 준비 중입니다.',
  terms: '약관에 동의한 뒤 단계는 준비 중입니다.',
};

const pct = ([x, y, w, h]) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;

// 번호는 테두리 왼쪽 바깥이 기본. 자리가 없으면 오른쪽, 그것도 없으면 왼쪽 위 모서리에 걸친다
const pinSide = ([x, , w], width) => {
  const need = (32 / width) * 100;
  return x >= need ? '' : 100 - x - w >= need ? ' pin-right' : ' pin-corner';
};

function view(g, v, cls, { esc, url }) {
  let n = 0;
  const end = END[g[v].end || g.end?.[v] || g.end];
  const shots = g[v].shots.map((s) => {
    const acts = s.acts.map((a) => ({ ...a, n: ++n }));
    return `<li><ol class="guide-acts">${acts.map((a) => `<li value="${a.n}"><b class="guide-n" aria-hidden="true">${a.n}</b><span>${esc(a.text)}</span></li>`).join('')}</ol>
<div class="guide-shot"><img src="${url(`guides/${g.src}/${s.img}`)}" width="${g[v].width}" height="${g[v].height}" loading="lazy" decoding="async" alt="${esc(acts.map((a) => `${a.n}. ${a.text}`).join(' '))}">${acts
      .filter((a) => a.box)
      .map((a) => `<i class="guide-box${pinSide(a.box, g[v].width)}" style="${pct(a.box)}" aria-hidden="true"><b class="guide-n">${a.n}</b></i>`)
      .join('')}</div></li>`;
  });
  return `<div class="guide-view ${cls}"><p class="muted">${v === 'd' ? 'PC' : '휴대폰'} 화면 · ${g[v].captured} 캡처</p>
<ol class="guide-shots guide-shots-${v}">${shots.join('')}</ol>
${end ? `<p class="guide-end">${end}</p>` : ''}</div>`;
}

export function guideHtml(g, h) {
  if (!g) return '';
  const views = g.d && g.m ? view(g, 'd', 'guide-wide', h) + view(g, 'm', 'guide-narrow', h) : view(g, g.d ? 'd' : 'm', '', h);
  return `<section class="guide"><link rel="stylesheet" href="${h.url('guide.css')}">
<h2>화면 보고 따라 하기</h2>
${views}
</section>`;
}
