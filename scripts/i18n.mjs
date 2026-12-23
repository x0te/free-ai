// 번역 관리. 형식과 방법은 data/i18n/README.md
//   node scripts/i18n.mjs status [lang]                     언어별로 빠지거나 낡은 번역 수
//   node scripts/i18n.mjs todo <lang> [묶음…] [--limit N]   번역할 원문을 JSON 으로 출력 (묶음 예: ui, tools, tools/suno-music)
//   node scripts/i18n.mjs apply <lang> <파일…>              번역한 JSON 을 data/i18n/<lang>/ 에 넣고 낡은 번역을 지운다
//   node scripts/i18n.mjs check <lang>                      저장된 번역의 숫자·한글·자리표시 검사
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSources, coverage, langDir, listLangs, publishState, readUnit, SOURCE } from './lib/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ── 검사: 틀림(error)은 넣지 않고, 의심(warn)은 넣되 알린다 ─────────────────
const placeholders = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();
const UNIT = { 백: 100, 천: 1e3, 만: 1e4, 억: 1e8 };
// 원문의 숫자. 1만 → 10,000, 100만 → 1 million 도 맞는 것으로 본다. 말로 옮기는 일이 많은 "9월"·"1회"·"2배"는 세지 않는다
function numbers(s) {
  const out = [];
  for (const m of s.replace(/(\d),(?=\d{3})/g, '$1').matchAll(/(\d+(?:\.\d+)?)\s?([백천만억])?(월(?!드)|회|장|명|개|번|배|건|종|곳)?/g)) {
    if (!m[2] && ((m[3] === '월' && m[1] <= 12) || (m[3] && m[1] <= 2))) continue;
    const n = m[2] ? Math.round(m[1] * UNIT[m[2]]) : 0;
    out.push(m[2] ? [m[1], String(n), String(n / 1e6), String(n / 1e9)] : [m[1]]);
  }
  return out;
}
export function checkText(field, src, text, lang) {
  if (typeof text !== 'string' || !text.trim()) return { error: '빈 번역' };
  if (text === src) return { error: '원문 그대로임' };
  if (!field.startsWith('ui:') && /[{}]/.test(text) && !/[{}]/.test(src)) return { error: '원문에 없는 { }' };
  if (field.startsWith('ui:') && placeholders(src) !== placeholders(text)) return { error: `자리표시가 다름: ${placeholders(src)} ↔ ${placeholders(text)}` };
  const plain = text.replace(/(\d)[,.\u00a0\u202f\u2009 ](?=\d{3}(?!\d))/g, '$1');
  const flat = text.replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.'); // 프랑스어·스페인어 소수점
  const lost = numbers(src).filter((alts) => !alts.some((n) => [text, plain, flat].some((x) => new RegExp(`(?<![\\d])${n.replace('.', '\\.')}(?!\\d)`).test(x))));
  const warn = [];
  if (lost.length) warn.push(`원문의 숫자가 없음: ${lost.map((a) => a[0]).join(', ')}`);
  if (/[가-힣]/.test(text.replace(/["“‘'「『«][^"”’'」』»]*["”’'」』»]/g, ''))) warn.push('따옴표 밖에 한글이 남음');
  if ((lang === 'zh' || lang === 'ja') && /[가-힣]/.test(text) && text.length > src.length * 2) warn.push('너무 김');
  return { warn: warn.join(' / ') };
}

const matchUnit = (unit, picks) => !picks.length || picks.some((p) => unit === p || unit.startsWith(p.replace(/\/$/, '') + '/'));
const fieldOf = (key) => key.slice(0, key.lastIndexOf('@'));

function writeUnit(lang, unit, src, have) {
  const out = {};
  for (const k of src.keys()) if (have[k]) out[k] = have[k];
  const p = path.join(langDir(ROOT, lang), `${unit}.json`);
  if (!Object.keys(out).length) return fs.rmSync(p, { force: true });
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(out, null, 2) + '\n');
}

function status(langs) {
  const units = collectSources(ROOT);
  for (const lang of langs) {
    const c = coverage(ROOT, lang, units);
    const pub = publishState(ROOT, lang, units);
    console.log(`${lang}: ${c.done}/${c.total} (${(c.ratio * 100).toFixed(1)}%) · ${pub.ok ? '공개' : `비공개${pub.why ? ` — ${pub.why}` : ''}`}`);
    for (const [g, x] of Object.entries(c.groups)) console.log(`  ${g}: ${x.total - x.done}개 남음 / ${x.total}`);
  }
}

// 같은 필드의 같은 문장은 한 번만 내보낸다. apply 가 같은 키를 쓰는 다른 묶음에도 채운다
function todo(lang, picks, limit) {
  const out = {};
  const seen = new Set();
  for (const [unit, src] of collectSources(ROOT)) {
    if (!matchUnit(unit, picks)) continue;
    const have = readUnit(ROOT, lang, unit);
    for (const [k, s] of src) {
      if (have[k] || seen.has(k)) continue;
      if (seen.size >= limit) break;
      seen.add(k);
      (out[unit] ||= {})[k] = s;
    }
  }
  console.log(JSON.stringify(out, null, 1));
}

function apply(lang, files) {
  const units = collectSources(ROOT);
  const sources = new Map();
  for (const m of units.values()) for (const [k, s] of m) sources.set(k, s);
  const given = {};
  let bad = 0;
  for (const f of files) {
    for (const [unit, entries] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) {
      for (const [k, text] of Object.entries(entries)) {
        const src = sources.get(k);
        const say = (kind, why) => console.log(`${kind} ${unit} ${k}: ${why}\n    원문: ${src}\n    번역: ${text}`);
        if (src === undefined) { console.log(`건너뜀 ${unit} ${k}: 지금 원문에 없는 키 (원문이 바뀌었으면 todo 를 다시 뽑는다)`); bad++; continue; }
        if (text === src) continue; // 아직 번역하지 않은 줄
        const r = checkText(unit === 'ui' ? `ui:${fieldOf(k)}` : fieldOf(k), src, text, lang);
        if (r.error) { say('오류', r.error); bad++; continue; }
        if (r.warn) say('확인', r.warn);
        given[k] = text;
      }
    }
  }
  let n = 0;
  for (const [unit, src] of units) {
    const have = readUnit(ROOT, lang, unit);
    for (const k of src.keys()) if (given[k] && have[k] !== given[k]) { have[k] = given[k]; n++; }
    writeUnit(lang, unit, src, have);
  }
  // 원문에서 사라진 항목의 번역 파일을 지운다
  for (const f of fs.readdirSync(langDir(ROOT, lang), { recursive: true })) {
    const rel = String(f).replaceAll('\\', '/');
    if (rel.endsWith('.json') && rel !== 'lang.json' && !units.has(rel.slice(0, -5))) fs.rmSync(path.join(langDir(ROOT, lang), rel));
  }
  console.log(`${lang}: ${n}칸 저장${bad ? `, ${bad}개 넣지 않음` : ''}`);
  status([lang]);
  if (bad) process.exitCode = 1;
}

function check(lang) {
  let n = 0;
  for (const [unit, src] of collectSources(ROOT)) {
    const have = readUnit(ROOT, lang, unit);
    for (const [k, s] of src) {
      if (!have[k]) continue;
      const r = checkText(unit === 'ui' ? `ui:${fieldOf(k)}` : fieldOf(k), s, have[k], lang);
      if (!r.error && !r.warn) continue;
      n++;
      console.log(`${r.error ? '오류' : '확인'} ${unit} ${k}: ${r.error || r.warn}\n    원문: ${s}\n    번역: ${have[k]}`);
      if (r.error) process.exitCode = 1;
    }
  }
  console.log(`${lang}: 볼 것 ${n}개`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--limit');
  const limit = at < 0 ? Infinity : Number(args.splice(at, 2)[1]);
  const [cmd, lang, ...rest] = args;
  const langs = listLangs(ROOT).filter((l) => l !== SOURCE);
  if (cmd === 'status') status(lang ? [lang] : langs);
  else if (!langs.includes(lang)) { console.error(`언어를 적으세요: ${langs.join(', ')}`); process.exitCode = 1; }
  else if (cmd === 'todo') todo(lang, rest, limit);
  else if (cmd === 'apply' && rest.length) apply(lang, rest);
  else if (cmd === 'check') check(lang);
  else { console.error('사용: node scripts/i18n.mjs status|todo|apply|check <lang> …'); process.exitCode = 1; }
}
