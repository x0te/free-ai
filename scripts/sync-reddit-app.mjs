// Reddit 앱(reddit-app/)이 쓰는 게시판 목록과 "무료 AI" 판정을 이 저장소의 원본에서 복사한다.
// data/sources/*.json 의 reddit-api 항목이나 scripts/lib/free-ai.mjs 를 고친 뒤 실행한다.
// 앱에는 주인이 새 버전을 올려야 반영된다 (reddit-app/README.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSources } from './lib/sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function generated(root = ROOT) {
  const subs = loadSources(path.join(root, 'data/sources')).sources.filter((s) => s.method === 'reddit-api');
  const list = [...new Map(subs.map((s) => [s.sub.toLowerCase(), { name: s.sub, ai: s.topic === 'ai' }])).values()];
  return {
    'subreddits.json': `[\n${list.map((s) => '  ' + JSON.stringify(s)).join(',\n')}\n]\n`,
    'free-ai.mjs': '// 자동 복사본. 원본은 scripts/lib/free-ai.mjs (node scripts/sync-reddit-app.mjs)\n' + fs.readFileSync(path.join(root, 'scripts/lib/free-ai.mjs'), 'utf8').replaceAll('\r\n', '\n'),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = path.join(ROOT, 'reddit-app/src/generated');
  fs.mkdirSync(dir, { recursive: true });
  for (const [f, text] of Object.entries(generated())) fs.writeFileSync(path.join(dir, f), text);
  console.log('reddit-app/src/generated 갱신');
}
