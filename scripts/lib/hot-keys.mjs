// 항목 → 화제성 키와 검색어 (항목 id에 검색어가 있으면 id, 아니면 logo)
import fs from 'node:fs';
import path from 'node:path';

export function hotKeys(root) {
  const terms = JSON.parse(fs.readFileSync(path.join(root, 'data/hot-terms.json'), 'utf8'));
  const keys = new Map();
  for (const f of fs.readdirSync(path.join(root, 'data/tools')).filter((x) => x.endsWith('.json'))) {
    for (const t of JSON.parse(fs.readFileSync(path.join(root, 'data/tools', f), 'utf8'))) {
      if (t.status === 'ended') continue;
      const key = terms[t.id] ? t.id : t.logo;
      if (!keys.has(key)) keys.set(key, terms[key] || { ko: [], en: [t.platform.replace(/\s*[\(（].*?[\)）]/g, '').trim()] });
    }
  }
  return keys;
}
