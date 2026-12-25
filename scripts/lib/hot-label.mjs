// data/hot.json 의 sources 에 적는 커뮤니티 이름. 만드는 쪽(hot.mjs)과 번역해 보여 주는 쪽(build.mjs)이 함께 쓴다
export const communityLabel = (countries, sources) => `${countries}개국 커뮤니티 ${sources}곳`;

// 이름 → 화면 문구 [키, 값]. 번역할 것이 없는 이름(Hacker News 등)은 null
export function hotSourceText(name) {
  if (name === '디시인사이드') return ['hot.dc'];
  const now = name.match(/^(\d+)개국 커뮤니티 (\d+)곳$/);
  if (now) return ['hot.countries', { c: Number(now[1]), n: Number(now[2]) }];
  const old = name.match(/^해외 등 커뮤니티 (\d+)곳$/); // 2026-12-23 이전 형식
  return old ? ['hot.intl', { n: Number(old[1]) }] : null;
}
