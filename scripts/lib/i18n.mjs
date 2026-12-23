// 다국어: 한국어 원문을 모으고, data/i18n/<lang>/ 의 번역을 원문 해시로 찾아 준다.
// 번역 파일의 키는 "필드@원문해시". 원문이 바뀌면 해시가 달라져 옛 번역은 저절로 쓰이지 않고 원문이 보인다.
// 형식과 번역 방법: data/i18n/README.md
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const SOURCE = 'ko';
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const hash = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 8);
export const keyOf = (field, text) => `${field}@${hash(text)}`;
// 한글이 없는 문자열(모델명, 영어 출처 제목 등)은 번역 없이 그대로 쓴다
export const needsTranslation = (s) => typeof s === 'string' && /[ㄱ-ㆎ가-힣]/.test(s);

const FREE_TIER = ['quota', 'reset', 'watermark', 'commercialUse', 'signup', 'korea', 'notes'];

// 서비스 항목의 글을 fn(필드, 원문) 으로 바꾼 사본. 번역과 원문 수집이 같은 함수를 쓴다
export function mapTool(t, fn) {
  const f = (field, s) => (typeof s === 'string' ? fn(field, s) : s);
  const list = (field, a) => (a || []).map((s) => f(field, s));
  const out = {
    ...t,
    platform: f('platform', t.platform),
    vendor: f('vendor', t.vendor),
    headline: f('headline', t.headline),
    description: f('description', t.description),
    models: list('models', t.models),
    freeTier: { ...t.freeTier, ...Object.fromEntries(FREE_TIER.filter((k) => t.freeTier?.[k]).map((k) => [k, f(k, t.freeTier[k])])) },
    howTo: list('howTo', t.howTo),
    tags: list('tags', t.tags),
    sources: (t.sources || []).map((s) => ({ ...s, title: f('source', s.title) })),
  };
  if (t.promo) out.promo = { ...t.promo, text: f('promo', t.promo.text), until: f('promoUntil', t.promo.until) };
  if (t.endNotice) out.endNotice = { ...t.endNotice, text: f('endNotice', t.endNotice.text) };
  return out;
}

export const mapEntry = (e, fn) => ({
  ...e,
  ...(e.summary ? { summary: fn('summary', e.summary) } : {}),
  items: (e.items || []).map((i) => ({ ...i, text: fn('item', i.text) })),
});

// 화면 문구 원문: 언어 파일 + 사이트 이름 + 카테고리
export function uiSource(root) {
  const config = readJSON(path.join(root, 'site.config.json'));
  const ui = { 'site.title': config.title, 'site.tagline': config.tagline, ...readJSON(path.join(root, 'data/i18n', SOURCE, 'ui.json')) };
  for (const c of readJSON(path.join(root, 'data/categories.json'))) {
    ui[`cat.name.${c.id}`] = c.name;
    ui[`cat.about.${c.id}`] = c.desc;
  }
  return ui;
}

export function guideTexts(meta) {
  return ['d', 'm'].flatMap((v) => (meta[v]?.shots || []).flatMap((s) => s.acts.map((a) => a.text)));
}

// 번역할 원문 전부: Map(묶음 → Map(키 → 원문)). 묶음 이름이 곧 data/i18n/<lang>/ 아래 파일 이름이다
export function collectSources(root) {
  const units = new Map();
  const add = (unit) => {
    if (!units.has(unit)) units.set(unit, new Map());
    const m = units.get(unit);
    return (field, s) => {
      if (needsTranslation(s)) m.set(keyOf(field, s), s);
      return s;
    };
  };
  const ui = add('ui');
  for (const [k, s] of Object.entries(uiSource(root))) ui(k, s);
  const dir = path.join(root, 'data/tools');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) for (const t of readJSON(path.join(dir, f))) mapTool(t, add(`tools/${t.id}`));
  const guides = path.join(root, 'public/guides');
  for (const id of fs.existsSync(guides) ? fs.readdirSync(guides).sort() : []) {
    const file = path.join(guides, id, 'guide.json');
    if (!fs.existsSync(file)) continue;
    const put = add(`guides/${id}`);
    for (const s of guideTexts(readJSON(file))) put('act', s);
  }
  for (const e of readJSON(path.join(root, 'data/changelog.json'))) mapEntry(e, add(`changelog/${e.date}`));
  for (const [unit, m] of units) if (!m.size) units.delete(unit);
  return units;
}

export const langDir = (root, lang) => path.join(root, 'data/i18n', lang);
export const readUnit = (root, lang, unit) => {
  const p = path.join(langDir(root, lang), `${unit}.json`);
  return fs.existsSync(p) ? readJSON(p) : {};
};
export const listLangs = (root) =>
  ['ko', 'en', 'zh', 'ja', 'fr', 'es'].filter((l) => fs.existsSync(path.join(langDir(root, l), 'lang.json')));

export function coverage(root, lang, units = collectSources(root)) {
  const groups = {};
  for (const [unit, src] of units) {
    const have = readUnit(root, lang, unit);
    const g = (groups[unit.split('/')[0]] ||= { total: 0, done: 0 });
    for (const k of src.keys()) {
      g.total++;
      if (have[k]) g.done++;
    }
  }
  const total = Object.values(groups).reduce((n, g) => n + g.total, 0);
  const done = Object.values(groups).reduce((n, g) => n + g.done, 0);
  return { groups, total, done, ratio: total ? done / total : 1 };
}

// 공개 조건: lang.json 의 publish 가 true 이고, 화면 문구와 전체 번역이 각각 80% 이상 최신.
// 매일 항목이 바뀌어 조금 낡는 것으로는 주소가 사라지지 않지만, 채워지지 않은 언어는 publish 를 켜도 나가지 않는다.
export const MIN_COVERAGE = 0.8;
export function publishState(root, lang, units) {
  if (lang === SOURCE) return { ok: true, why: '' };
  if (!readJSON(path.join(langDir(root, lang), 'lang.json')).publish) return { ok: false, why: '' };
  const { groups, ratio } = coverage(root, lang, units);
  const low = Math.min(ratio, groups.ui.done / groups.ui.total);
  return low < MIN_COVERAGE ? { ok: false, why: `최신 번역 ${(low * 100).toFixed(1)}% (기준 ${MIN_COVERAGE * 100}%)` } : { ok: true, why: '' };
}

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// {n} 은 값, {n|site|sites} 는 n 의 단수·복수 형태
export function format(text, params, locale) {
  return text.replace(/\{(\w+)(?:\|([^{}|]*)\|([^{}|]*))?\}/g, (all, k, one, other) => {
    const v = params[k];
    if (v === undefined) return all;
    if (one !== undefined) return new Intl.PluralRules(locale).select(v) === 'one' ? one : other;
    return typeof v === 'number' ? v.toLocaleString(locale) : v;
  });
}

export function loadLang(root, lang) {
  const meta = readJSON(path.join(langDir(root, lang), 'lang.json'));
  const ui = uiSource(root);
  const cache = {};
  const isSource = lang === SOURCE;
  // 최신 번역이 있으면 번역, 없으면 undefined
  const find = (unit, field, s) => (isSource || !needsTranslation(s) ? s : (cache[unit] ||= readUnit(root, lang, unit))[keyOf(field, s)]);
  const tr = (unit) => (field, s) => find(unit, field, s) ?? s;
  const raw = (key) => {
    if (!(key in ui)) throw new Error(`화면 문구 없음: ${key} (data/i18n/ko/ui.json)`);
    return tr('ui')(key, ui[key]);
  };
  const { locale } = meta;
  const day = (d, opts) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(new Date(d));
  return {
    id: lang, ...meta, isSource,
    prefix: isSource ? '' : `${lang}/`,
    raw,
    has: (key) => key in ui,
    // t: 순수 글자(제목·설명). th: HTML 용 — 문구는 이스케이프하고 <b> 만 살린다. 넘기는 값은 이미 안전한 HTML 이어야 한다
    t: (key, params = {}) => format(raw(key), params, locale),
    th: (key, params = {}) => format(escHtml(raw(key)).replace(/&lt;(\/?b)&gt;/g, '<$1>'), params, locale),
    tr,
    tool(t) {
      if (isSource) return t;
      let missing = 0;
      const out = mapTool(t, (field, s) => {
        const x = find(`tools/${t.id}`, field, s);
        if (x === undefined) missing++;
        return x ?? s;
      });
      return Object.assign(out, { ko: t, missing });
    },
    entry: (e) => (isSource ? e : mapEntry(e, tr(`changelog/${e.date}`))),
    num: (n) => n.toLocaleString(locale),
    shortDate: (d) => (!d ? '' : isSource ? d.slice(5).replace('-', '.') : day(d, { month: 'short', day: 'numeric' })),
    month: (d) => day(d, { year: 'numeric', month: 'long' }),
    range: (a, b) =>
      isSource
        ? `${a.replaceAll('-', '.')}~${b.slice(5).replace('-', '.')}`
        : new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }).formatRange(new Date(a), new Date(b)).replace(/[\u2009\u202f]/g, ' '),
  };
}

// 조건 판단은 번역문이 아니라 항상 원문(한국어)으로 한다
export const original = (t) => t.ko || t;
