// 하려는 일로 고르기(/pick/). 데이터의 flags 만 보고 고르고, 근거로 freeTier 원문을 보여 준다.
// 화면 문구는 data/i18n/<lang>/ui.json 의 pick.*, 근거 이름은 상세 페이지와 같은 tool.* 를 쓴다.
// 값을 모르는 곳은 "맞는 곳"에 넣지 않고 "확인되지 않은 곳"으로 따로 묶는다. 화면 동작은 src/pick.js
import { original } from './lib/i18n.mjs';

// 조건 → 맞음 'y' · 아님 'n' · 모름 'u'
export const NEEDS = [
  { id: 'wm', field: 'watermark', test: ({ watermark: w }) => (w === 'none' || w === 'invisible' ? 'y' : w === 'visible' ? 'n' : 'u') },
  { id: 'login', field: 'signup', test: ({ login: l }) => (l === false ? 'y' : l === true ? 'n' : 'u') },
  { id: 'com', field: 'commercialUse', test: ({ commercial: c }) => (c === true ? 'y' : c === false ? 'n' : 'u') },
  { id: 'daily', field: 'reset', test: ({ reset: r }) => (r === 'daily' || r === 'unlimited' ? 'y' : !r || r === 'unknown' ? 'u' : 'n') },
];
const needById = Object.fromEntries(NEEDS.map((n) => [n.id, n]));

// 결과물이 글·코드라 워터마크 조건이 뜻이 없는 카테고리
export const NO_WATERMARK = ['chat', 'code'];

const PRESETS = [
  ['video', 'wm'],
  ['image', 'login'],
  ['music', 'com'],
  ['voice', 'com'],
  ['image', 'wm'],
  ['video', 'daily'],
  ['chat', 'login'],
  ['music', 'login'],
  ['voice', 'login'],
  ['code', 'daily'],
  ['3d', 'com'],
  ['image', 'com'],
];

export const matches = (t, cat, need) => t.status !== 'ended' && t.category === cat && needById[need].test(t.flags) === 'y';

// 맞는 곳이 하나도 없는 일은 보여 주지 않는다
export const activePresets = (tools) =>
  PRESETS.map(([cat, need]) => ({ cat, need, count: tools.filter((t) => matches(t, cat, need)).length })).filter((p) => p.count);

const presetLinks = (list, { url, th }) =>
  `<ul class="pick-presets">${list
    .map((p) => `<li><a href="${url('pick/')}?make=${p.cat}&amp;need=${p.need}" data-make="${p.cat}" data-need="${p.need}"><span>${th(`pick.preset.${p.cat}.${p.need}`)}</span><b>${th('pick.sites', { n: p.count })}</b></a></li>`)
    .join('')}</ul>`;

// 홈에 넣는 짧은 입구
export const pickPanel = (tools, h) =>
  `<section class="panel pick-panel" data-browse><link rel="stylesheet" href="${h.url('pick.css')}"><h2>${h.th('pick.title')} <a class="panel-more" href="${h.url('pick/')}">${h.th('pick.panelMore')}</a></h2>${presetLinks(activePresets(tools).slice(0, 6), h)}</section>`;

function item(t, { esc, url, logo, catById, th }) {
  const data = NEEDS.map((n) => `data-${n.id}="${n.test(t.flags)}"`).join(' ');
  const korea = original(t).freeTier.korea || '';
  const warn = [
    t.status === 'limited' ? `<span class="badge">${th('badge.limited')}</span>` : '',
    /^불가/.test(korea) ? `<span class="badge badge-end">${th('badge.koreaNo')}</span>` : /^불명/.test(korea) ? `<span class="badge">${th('badge.koreaUnknown')}</span>` : '',
    t.confidence === 'low' ? `<span class="badge">${th('badge.check')}</span>` : '',
  ].join('');
  return `<li class="pick-item" data-cat="${esc(t.category)}" ${data}><a href="${url(`t/${t.id}/`)}">${logo(t)}<div>
<div class="row-title"><strong>${esc(t.platform)}</strong><span class="tag pick-cat">${esc(catById[t.category].name)}</span>${warn}</div>
<p>${esc(t.headline)}</p>
<dl>${NEEDS.map((n) => `<div data-ev="${n.id}"><dt>${th(`tool.${n.field}`)}</dt><dd>${t.freeTier[n.field] ? esc(t.freeTier[n.field]) : th('v.unknown')}</dd></div>`).join('')}</dl>
</div></a></li>`;
}

export function pickPage(sorted, categories, h) {
  const { esc, url, th } = h;
  const list = sorted.filter((t) => t.status !== 'ended');
  // 한국에서 못 쓰는 곳은 뒤로
  const blocked = (t) => /^불가/.test(original(t).freeTier.korea || '');
  const items = [...list.filter((t) => !blocked(t)), ...list.filter(blocked)];
  return `<link rel="stylesheet" href="${url('pick.css')}">
<section class="intro intro-sm"><h1>${th('pick.title')}</h1><p class="muted">${th('pick.intro')}</p></section>
<section aria-labelledby="pick-h1"><h2 class="pick-h" id="pick-h1">${th('pick.presets')}</h2>${presetLinks(activePresets(list), h)}</section>
<section class="pick-form" aria-labelledby="pick-h2"><h2 class="pick-h" id="pick-h2">${th('pick.manual')}</h2>
<div class="pick-line" role="group" aria-label="${th('pick.make')}"><span>${th('pick.make')}</span><div>${categories
    .map((c) => `<button type="button" class="chip" data-pick-cat="${esc(c.id)}"${NO_WATERMARK.includes(c.id) ? ' data-nowm' : ''} aria-pressed="false">${esc(c.name)}</button>`)
    .join('')}</div></div>
<div class="pick-line" role="group" aria-label="${th('pick.needsAria')}"><span>${th('pick.needs')}</span><div>${NEEDS.map((n) => `<button type="button" class="chip" data-pick-need="${n.id}" aria-pressed="false">${th(`pick.need.${n.id}`)}</button>`).join('')}</div></div>
</section>
<section class="pick-out" id="pick-out" data-result="${esc(h.L.raw('pick.result'))}" data-unknown="${esc(h.L.raw('pick.unknownMore'))}">
<h2 id="pick-title" aria-live="polite" tabindex="-1">${th('pick.all', { n: items.length })}</h2>
<p class="empty" id="pick-empty" hidden>${th('pick.none')}</p>
<ol class="pick-list" id="pick-yes">${items.map((t) => item(t, h)).join('')}</ol>
<details class="pick-unknown" id="pick-unknown" hidden><summary></summary><p class="muted">${th('pick.unknownNote')}</p><ol class="pick-list" id="pick-maybe"></ol></details>
</section>
<script src="${url('pick.js')}" defer></script>`;
}
