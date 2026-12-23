// 모델별 비교표(/models/). 여러 곳에서 쓸 수 있는 모델은 모델마다 표 하나, 나머지는 사이트별로 한 줄씩.

// 괄호 부연을 빼고 하이픈·띄어쓰기·단어 순서 차이를 없앤다 ("Z-Image-Turbo" = "Z-Image Turbo", "Claude 4.5 Haiku" = "Claude Haiku 4.5")
export const modelKey = (m) => m.replace(/[(（].*?[)）]/g, ' ').toLowerCase().split(/[\s-]+/).filter(Boolean).sort().join(' ');

// "기본 모델", "Auto", "불명" 처럼 이름이 같아도 같은 모델이라고 볼 수 없는 표기
export const isGenericModel = (m) => /^(기본|기타|일부|무료|불명|표준|auto(\s|$))|비공개/i.test(m.trim());

// 두 곳 이상에서 쓸 수 있는 모델에만 비교표 주소(#…)를 준다. byModel 의 키 → 주소
export function modelAnchors(byModel) {
  const out = {};
  const used = new Set();
  for (const [key, m] of Object.entries(byModel)) {
    if (m.list.length < 2 || isGenericModel(m.label)) continue;
    const base = `${m.cat}-${m.label.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '')}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    out[key] = id;
  }
  return out;
}

const RESET = { unlimited: '무제한', daily: '매일', weekly: '매주', monthly: '매월', once: '1회만' };
const WM = { none: '없음', invisible: '비가시', visible: '있음', na: '해당 없음' };

export function modelsPage({ tools, byModel, anchors, categories, sortTools, esc, url, logo, shortDate }) {
  const td = (label, text, cls = '') => `<td role="cell" data-l="${label}"${cls || text === '불명' ? ` class="${[cls, text === '불명' ? 'mt-unk' : ''].filter(Boolean).join(' ')}"` : ''}>${text}</td>`;
  const site = (t) =>
    `<th scope="row" role="rowheader"><a href="${url(`t/${t.id}/`)}">${logo(t, 20)}<span>${esc(t.platform)}</span></a>${/^불가/.test(t.freeTier.korea || '') ? '<span class="badge badge-end">한국 사용 불가</span>' : ''}${t.status === 'limited' ? '<span class="badge">제한적</span>' : ''}${t.confidence === 'low' ? '<span class="badge">확인 필요</span>' : ''}</th>`;
  const facts = (t) =>
    td('충전', RESET[t.flags.reset] || '불명') +
    td('워터마크', WM[t.flags.watermark] || '불명') +
    td('상업 이용', t.flags.commercial === true ? '가능' : t.flags.commercial === false ? '불가' : '불명') +
    td('로그인', t.flags.login ? '필요' : '불필요') +
    td('확인', shortDate(t.lastVerified || t.updated));
  const table = (name, rows, cls = '', id = '') =>
    `<table class="mt${cls}"${id ? ` id="${id}"` : ''} role="table" aria-label="${esc(name)}"><thead role="rowgroup"><tr role="row">${['사이트', '무료 한도', '충전', '워터마크', '상업 이용', '로그인', '확인']
      .map((x) => `<th scope="col" role="columnheader">${x}</th>`)
      .join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table>`;
  const quota = (t) => esc(t.freeTier.quota || t.headline);

  const SINGLES = 5; // src/models.css 의 .mt-limited 규칙과 같은 값
  const sections = categories.map((c) => {
    const shared = Object.entries(byModel)
      .filter(([k, m]) => m.cat === c.id && anchors[k])
      .sort(([, a], [, b]) => b.list.length - a.list.length || a.label.localeCompare(b.label));
    const isShared = (m) => anchors[`${c.id}:${modelKey(m)}`];
    const singles = sortTools(tools.filter((t) => t.category === c.id && t.status !== 'ended'))
      .map((t) => ({ t, models: t.models.filter((m) => !isShared(m)) }))
      .filter((x) => x.models.length);
    if (!shared.length && !singles.length) return '';
    const more = singles.length - SINGLES;
    const listId = `singles-${c.id}`;
    return `<section class="board" data-board id="${c.id}"><div class="board-head"><h2>${esc(c.name)}</h2></div>
${shared.length ? `<nav class="mt-jump" aria-label="${esc(c.name)} 모델 바로 가기">${shared.map(([k, m]) => `<a href="#${anchors[k]}">${esc(m.label)} <b>${m.list.length}</b></a>`).join('')}</nav>` : ''}
${shared
  .map(
    ([k, m]) => `<article class="model-item mt-model" id="${anchors[k]}" data-q="${esc([m.label, ...m.list.map((t) => t.platform)].join(' ').toLowerCase())}"><h3><a href="#${anchors[k]}">${esc(m.label)}</a> <span>${m.list.length}곳</span></h3>
${table(`${m.label} 사이트별 무료 한도`, sortTools(m.list).map((t) => `<tr role="row">${site(t)}${td('무료 한도', quota(t), 'mt-quota')}${facts(t)}</tr>`))}</article>`
  )
  .join('')}
${singles.length ? `<div class="mt-singles"><h3>${shared.length ? '그 밖의 모델' : '사이트별 모델'} <span>같은 이름으로 적힌 다른 곳이 없는 모델 · ${singles.length}개 사이트</span></h3>
${table(`${c.name} 그 밖의 모델`, singles.map(({ t, models }) => `<tr role="row" class="model-item" data-q="${esc([...models, t.platform].join(' ').toLowerCase())}">${site(t)}${td('무료 한도', `<span class="mt-names">${esc(models.join(' · '))}</span>${quota(t)}`, 'mt-quota')}${facts(t)}</tr>`), more > 0 ? ' mt-limited' : '', listId)}
${more > 0 ? `<button type="button" class="more-btn" aria-expanded="false" aria-controls="${listId}" data-more="${esc(c.name)} 사이트 ${more}개 더 보기">${esc(c.name)} 사이트 ${more}개 더 보기</button>` : ''}</div>` : ''}
</section>`;
  });

  return `<link rel="stylesheet" href="${url('models.css')}">
<section class="intro intro-sm"><h1>모델별 무료 한도 비교</h1><p class="muted">같은 모델이라도 사이트마다 무료 한도가 다릅니다. 한도는 사이트의 무료 계정 기준이라 다른 모델과 나눠 쓰는 경우가 많습니다. 자세한 조건은 사이트 이름을 눌러 확인하세요.</p></section>
<div class="toolbar" role="search"><div class="searchbar"><input id="q" type="search" placeholder="모델 검색 (예: nano banana, veo 3.1, seedance)" autocomplete="off" aria-label="모델 검색"></div></div>
<p class="empty" id="empty" hidden>찾는 모델이 없습니다.</p>
${sections.join('')}`;
}
