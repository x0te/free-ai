// 그날(KST)의 콘텐츠 갱신이 main 에 있는지 확인한다. 없으면 종료 코드 1 → 예약 워크플로 실패 → GitHub 알림.
// GitHub 예약 실행은 몇 시간씩 늦으므로 "지금 날짜"가 아니라 "마지막으로 마감(23:00 KST)이 지난 날짜"를 본다.
// 사용: node scripts/check-daily-update.mjs [YYYY-MM-DD]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const HOUR = 3600e3;
export const DEADLINE_HOUR = 23;
// KST 23:00 을 자정으로 옮겨 날짜를 자르고, 그 전날을 돌려준다
export const lastDueDate = (now) => new Date(now + (9 - DEADLINE_HOUR) * HOUR).toISOString().slice(0, 10);

export function hasUpdate(date, changelog, subjects) {
  return changelog.some((e) => e.date === date) || subjects.some((s) => s.startsWith(`update: ${date}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const date = process.argv[2] || lastDueDate(Date.now());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`날짜 형식이 아님: ${date}`);
  const changelog = JSON.parse(fs.readFileSync('data/changelog.json', 'utf8'));
  const subjects = execFileSync('git', ['log', '-200', '--format=%s'], { encoding: 'utf8' }).split('\n');
  const latest = changelog.map((e) => e.date).sort().at(-1);
  if (hasUpdate(date, changelog, subjects)) {
    console.log(`${date} 갱신 있음 (최근 기록 ${latest})`);
  } else {
    const msg = `${date} 콘텐츠 갱신이 없습니다. 마지막 기록은 ${latest}. 클라우드 예약 작업이 돌았는지 확인하세요.`;
    console.log(`::error title=갱신 누락::${msg}`);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## 갱신 누락\n\n${msg}\n`);
    process.exitCode = 1;
  }
}
