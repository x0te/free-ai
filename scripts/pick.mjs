// 하려는 일로 고르기(/pick/). 데이터의 flags 만 보고 고르고, 근거로 freeTier 원문을 보여 준다.
// 값을 모르는 곳은 "맞는 곳"에 넣지 않고 "확인되지 않은 곳"으로 따로 묶는다. 화면 동작은 src/pick.js

// 조건 → 맞음 'y' · 아님 'n' · 모름 'u'
export const NEEDS = [
  { id: 'wm', label: '보이는 워터마크 없음', field: 'watermark', fieldLabel: '워터마크', test: ({ watermark: w }) => (w === 'none' || w === 'invisible' ? 'y' : w === 'visible' ? 'n' : 'u') },
  { id: 'login', label: '로그인 없이', field: 'signup', fieldLabel: '가입', test: ({ login: l }) => (l === false ? 'y' : l === true ? 'n' : 'u') },
  { id: 'com', label: '상업 이용 가능', field: 'commercialUse', fieldLabel: '상업적 이용', test: ({ commercial: c }) => (c === true ? 'y' : c === false ? 'n' : 'u') },
  { id: 'daily', label: '매일 충전·무제한', field: 'reset', fieldLabel: '충전 주기', test: ({ reset: r }) => (r === 'daily' || r === 'unlimited' ? 'y' : !r || r === 'unknown' ? 'u' : 'n') },
];
const needById = Object.fromEntries(NEEDS.map((n) => [n.id, n]));

// 결과물이 글·코드라 워터마크 조건이 뜻이 없는 카테고리
export const NO_WATERMARK = ['chat', 'code'];

const PRESETS = [
  ['video', 'wm', '워터마크 없이 영상 만들기'],
  ['image', 'login', '로그인 없이 이미지 만들기'],
  ['music', 'com', '상업 이용 가능한 음악 만들기'],
  ['voice', 'com', '상업 이용 가능한 음성 만들기'],
  ['image', 'wm', '워터마크 없이 이미지 만들기'],
  ['video', 'daily', '매일 무료로 영상 만들기'],
  ['chat', 'login', '로그인 없이 AI와 대화하기'],
  ['music', 'login', '로그인 없이 음악 만들기'],
  ['voice', 'login', '로그인 없이 글을 음성으로'],
  ['code', 'daily', '매일 무료로 코딩 도움 받기'],
  ['3d', 'com', '상업 이용 가능한 3D·디자인'],
  ['image', 'com', '상업 이용 가능한 이미지 만들기'],
];

export const matches = (t, cat, need) => t.status !== 'ended' && t.category === cat && needById[need].test(t.flags) === 'y';

// 맞는 곳이 하나도 없는 일은 보여 주지 않는다
export const activePresets = (tools) =>
  PRESETS.map(([cat, need, label]) => ({ cat, need, label, count: tools.filter((t) => matches(t, cat, need)).length })).filter((p) => p.count);

const presetLinks = (list, { esc, url }) =>
  `<ul class="pick-presets">${list
    .map((p) => `<li><a href="${url('pick/')}?make=${p.cat}&amp;need=${p.need}" data-make="${p.cat}" data-need="${p.need}"><span>${esc(p.label)}</span><b>${p.count}곳</b></a></li>`)
    .join('')}</ul>`;

// 홈에 넣는 짧은 입구
export const pickPanel = (tools, h) =>
  `<section class="panel pick-panel" data-browse><link rel="stylesheet" href="${h.url('pick.css')}"><h2>하려는 일로 고르기 <a class="panel-more" href="${h.url('pick/')}">조건 직접 고르기</a></h2>${presetLinks(activePresets(tools).slice(0, 6), h)}</section>`;

function item(t, { esc, url, logo, catById }) {
  const data = NEEDS.map((n) => `data-${n.id}="${n.test(t.flags)}"`).join(' ');
  const korea = t.freeTier.korea || '';
  const warn = [
    t.status === 'limited' ? '<span class="badge">제한적</span>' : '',
    /^불가/.test(korea) ? '<span class="badge badge-end">한국 사용 불가</span>' : /^불명/.test(korea) ? '<span class="badge">한국 사용 불명</span>' : '',
    t.confidence === 'low' ? '<span class="badge">확인 필요</span>' : '',
  ].join('');
  return `<li class="pick-item" data-cat="${esc(t.category)}" ${data}><a href="${url(`t/${t.id}/`)}">${logo(t)}<div>
<div class="row-title"><strong>${esc(t.platform)}</strong><span class="tag pick-cat">${esc(catById[t.category].name)}</span>${warn}</div>
<p>${esc(t.headline)}</p>
<dl>${NEEDS.map((n) => `<div data-ev="${n.id}"><dt>${n.fieldLabel}</dt><dd>${esc(t.freeTier[n.field] || '불명')}</dd></div>`).join('')}</dl>
</div></a></li>`;
}

export function pickPage(sorted, categories, h) {
  const { esc, url } = h;
  const list = sorted.filter((t) => t.status !== 'ended');
  // 한국에서 못 쓰는 곳은 뒤로
  const blocked = (t) => /^불가/.test(t.freeTier.korea || '');
  const items = [...list.filter((t) => !blocked(t)), ...list.filter(blocked)];
  return `<link rel="stylesheet" href="${url('pick.css')}">
<section class="intro intro-sm"><h1>하려는 일로 고르기</h1><p class="muted">조건에 맞는 무료 서비스만 보여 주고, 확인되지 않은 곳은 따로 묶습니다.</p></section>
<section aria-labelledby="pick-h1"><h2 class="pick-h" id="pick-h1">자주 찾는 일</h2>${presetLinks(activePresets(list), h)}</section>
<section class="pick-form" aria-labelledby="pick-h2"><h2 class="pick-h" id="pick-h2">직접 고르기</h2>
<div class="pick-line" role="group" aria-label="만들 것"><span>만들 것</span><div>${categories
    .map((c) => `<button type="button" class="chip" data-pick-cat="${esc(c.id)}"${NO_WATERMARK.includes(c.id) ? ' data-nowm' : ''} aria-pressed="false">${esc(c.name)}</button>`)
    .join('')}</div></div>
<div class="pick-line" role="group" aria-label="꼭 필요한 조건"><span>조건</span><div>${NEEDS.map((n) => `<button type="button" class="chip" data-pick-need="${n.id}" aria-pressed="false">${n.label}</button>`).join('')}</div></div>
</section>
<section class="pick-out" id="pick-out">
<h2 id="pick-title" aria-live="polite" tabindex="-1">무료 서비스 ${items.length}곳</h2>
<p class="empty" id="pick-empty" hidden>모든 조건에 맞는다고 확인된 곳이 없습니다. 조건을 하나 빼 보세요.</p>
<ol class="pick-list" id="pick-yes">${items.map((t) => item(t, h)).join('')}</ol>
<details class="pick-unknown" id="pick-unknown" hidden><summary></summary><p class="muted">맞지 않는 조건은 없지만, 고른 조건 중 확인하지 못한 것이 있는 곳입니다. 쓰기 전에 공식 안내를 확인하세요.</p><ol class="pick-list" id="pick-maybe"></ol></details>
</section>
<script src="${url('pick.js')}" defer></script>`;
}
