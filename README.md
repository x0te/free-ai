# 오늘의 무료 AI

지금 무료 계정으로 쓸 수 있는 생성형 AI(이미지·영상·음악·음성·챗봇·코딩·3D)를 매일 찾아 정리하는 게시판형 사이트.
공식 서비스와 Freepik·Higgsfield 같은 wrapper 사이트를 모두 다룹니다.

- 사이트: https://free-ai.today (같은 내용: https://x0te.github.io/free-ai/)
- 틀린 정보·새 무료 AI 제보: 각 글의 댓글 또는 [토론 게시판](https://github.com/x0te/free-ai/discussions)

## 구조

- `data/tools/*.json` — 서비스 데이터 (스키마와 매일 업데이트 절차는 [CLAUDE.md](CLAUDE.md))
- `data/changelog.json` — 업데이트 로그
- `scripts/build.mjs` — 정적 사이트 빌드 (의존성 없음)
- `scripts/pages/` — 안내 글, 주간 요약·RSS, 무료 종료 안내, 구조화 데이터 (모두 `data/`에서 생성)
- `scripts/fetch-logos.mjs` — 공식 아이콘 수집
- `scripts/hot.mjs` — 커뮤니티 언급량(디시·HN·나라별 커뮤니티)으로 화제성 🔥 계산
- `scripts/collect-community.mjs` — `data/sources/*.json` 의 나라별 커뮤니티에서 무료 AI 새 글 수집 (`community.yml` 이 하루 두 번 `community-feed` 브랜치에 올림)
- `scripts/check-sources.mjs` — 공식 출처를 열어 무료 조건 변화 기록 (`source-check.yml` 이 매일 `source-check` 브랜치에 올림)
- `scripts/check-daily-update.mjs` — 그날 갱신이 없으면 실패 (`update-watch.yml`, 매일 23시 이후)
- `docs/communities.md` — 나라별 조사 순서와 검색어
- `.github/workflows/deploy.yml` — main 푸시 시 GitHub Pages 배포

```sh
npm run logos   # 로고 수집
npm run hot     # 화제성 갱신
npm run dev     # 빌드 후 http://localhost:4173/
```

## Reddit 수집 켜기 (선택)

Reddit 은 웹 수집을 금지해 공식 API 로만 읽습니다. 저장소 Secrets 에 키가 없으면 Reddit 만 건너뜁니다.

1. Reddit 에서 API 이용을 신청해 승인을 받습니다 (Responsible Builder Policy). 승인 전에는 키를 넣지 않습니다.
2. https://www.reddit.com/prefs/apps 에서 `script` 앱을 만듭니다.
3. 이 저장소 Settings → Secrets and variables → Actions 에 `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` 을 넣습니다. `REDDIT_USERNAME`(앱을 만든 계정 이름)도 함께 넣는 것이 좋습니다.
4. Actions → `community` → Run workflow 로 확인합니다.

자세한 순서는 [data/sources/README.md](data/sources/README.md#reddit-켜기) 에 있습니다.
