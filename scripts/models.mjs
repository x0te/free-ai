// 모델별 비교표(/models/). 여러 곳에서 쓸 수 있는 모델은 모델마다 표 하나, 나머지는 사이트별로 한 줄씩.

import { original } from './lib/i18n.mjs';

// 괄호 부연을 빼고 하이픈·띄어쓰기·단어 순서 차이를 없앤다 ("Z-Image-Turbo" = "Z-Image Turbo", "Claude 4.5 Haiku" = "Claude Haiku 4.5")
export const modelKey = (m) => m.replace(/[(（].*?[)）]/g, ' ').toLowerCase().split(/[\s-]+/).filter(Boolean).sort().join(' ');

// "기본 모델", "Auto", "불명" 처럼 이름이 같아도 같은 모델이라고 볼 수 없는 표기
export const isGenericModel = (m) => /^(기본|기타|일부|무료|불명|표준|auto(\s|$))|비공개/i.test(m.trim());

// 두 곳 이상에서 쓸 수 있는 모델에만 비교표 주소(#…)를 준다. byModel 의 키 → 주소
export function modelAnchors(byModel) {
  const out = {};
  const used = new Set();
  for (const [key, m] of Object.entries(byModel)) {
    // 번역판에서도 주소가 같도록 원문 이름으로 만든다
    const label = m.koLabel ?? m.label;
    if (m.list.length < 2 || isGenericModel(label)) continue;
    const base = `${m.cat}-${label.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '')}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    out[key] = id;
  }
  return out;
}

export function modelsPage({ tools, byModel, anchors, categories, sortTools, h }) {
  const { esc, url, logo, th, L } = h;
  const unknown = th('v.unknown');
  const td = (col, text, cls = '') => {
    const names = [cls, text === unknown ? 'mt-unk' : ''].filter(Boolean).join(' ');
    return `<td role="cell" data-l="${th(`models.col.${col}`)}"${names ? ` class="${names}"` : ''}>${text}</td>`;
  };
  const value = (group, k) => (L.has(`models.${group}.${k}`) ? th(`models.${group}.${k}`) : unknown);
  const site = (t) =>
    `<th scope="row" role="rowheader"><a href="${url(`t/${t.id}/`)}">${logo(t, 20)}<span>${esc(t.platform)}</span></a>${/^불가/.test(original(t).freeTier.korea || '') ? `<span class="badge badge-end">${th('badge.koreaNo')}</span>` : ''}${t.status === 'limited' ? `<span class="badge">${th('badge.limited')}</span>` : ''}${t.confidence === 'low' ? `<span class="badge">${th('badge.check')}</span>` : ''}</th>`;
  const facts = (t) =>
    td('reset', value('reset', t.flags.reset)) +
    td('wm', value('wm', t.flags.watermark)) +
    td('commercial', t.flags.commercial === true ? th('models.com.yes') : t.flags.commercial === false ? th('models.com.no') : unknown) +
    td('login', th(t.flags.login ? 'models.login.yes' : 'models.login.no')) +
    td('checked', L.shortDate(t.lastVerified || t.updated));
  const table = (name, rows, cls = '', id = '') =>
    `<table class="mt${cls}"${id ? ` id="${id}"` : ''} role="table" aria-label="${name}"><thead role="rowgroup"><tr role="row">${['site', 'quota', 'reset', 'wm', 'commercial', 'login', 'checked']
      .map((x) => `<th scope="col" role="columnheader">${th(`models.col.${x}`)}</th>`)
      .join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table>`;
  const quota = (t) => esc(t.freeTier.quota || t.headline);

  const SINGLES = 5; // src/models.css 의 .mt-limited 규칙과 같은 값
  const sections = categories.map((c) => {
    const shared = Object.entries(byModel)
      .filter(([k, m]) => m.cat === c.id && anchors[k])
      .sort(([, a], [, b]) => b.list.length - a.list.length || a.koLabel.localeCompare(b.koLabel));
    const isShared = (m) => anchors[`${c.id}:${modelKey(m)}`];
    const singles = sortTools(tools.filter((t) => t.category === c.id && t.status !== 'ended'))
      .map((t) => ({ t, models: t.models.filter((_, i) => !isShared(original(t).models[i])) }))
      .filter((x) => x.models.length);
    if (!shared.length && !singles.length) return '';
    const more = singles.length - SINGLES;
    const listId = `singles-${c.id}`;
    return `<section class="board" data-board id="${c.id}"><div class="board-head"><h2>${esc(c.name)}</h2></div>
${shared.length ? `<nav class="mt-jump" aria-label="${th('models.jump', { cat: esc(c.name) })}">${shared.map(([k, m]) => `<a href="#${anchors[k]}">${esc(m.label)} <b>${m.list.length}</b></a>`).join('')}</nav>` : ''}
${shared
  .map(
    ([k, m]) => `<article class="model-item mt-model" id="${anchors[k]}" data-q="${esc([m.label, ...m.list.map((t) => t.platform)].join(' ').toLowerCase())}"><h3><a href="#${anchors[k]}">${esc(m.label)}</a> <span>${th('models.sites', { n: m.list.length })}</span></h3>
${table(th('models.tableOf', { model: esc(m.label) }), sortTools(m.list).map((t) => `<tr role="row">${site(t)}${td('quota', quota(t), 'mt-quota')}${facts(t)}</tr>`))}</article>`
  )
  .join('')}
${singles.length ? `<div class="mt-singles"><h3>${th(shared.length ? 'models.others' : 'models.bySite')} <span>${th('models.othersNote', { n: singles.length })}</span></h3>
${table(th('models.othersOf', { cat: esc(c.name) }), singles.map(({ t, models }) => `<tr role="row" class="model-item" data-q="${esc([...models, t.platform].join(' ').toLowerCase())}">${site(t)}${td('quota', `<span class="mt-names">${esc(models.join(' · '))}</span>${quota(t)}`, 'mt-quota')}${facts(t)}</tr>`), more > 0 ? ' mt-limited' : '', listId)}
${more > 0 ? `<button type="button" class="more-btn" aria-expanded="false" aria-controls="${listId}" data-less="${th('home.less')}" data-more="${th('models.more', { cat: esc(c.name), n: more })}">${th('models.more', { cat: esc(c.name), n: more })}</button>` : ''}</div>` : ''}
</section>`;
  });

  return `<link rel="stylesheet" href="${url('models.css')}">
<section class="intro intro-sm"><h1>${th('models.title')}</h1><p class="muted">${th('models.intro')}</p></section>
<div class="toolbar" role="search"><div class="searchbar"><input id="q" type="search" placeholder="${th('models.placeholder')}" autocomplete="off" aria-label="${th('models.search')}"></div></div>
<p class="empty" id="empty" hidden>${th('models.empty')}</p>
${sections.join('')}`;
}
