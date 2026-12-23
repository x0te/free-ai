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

## Reddit

Reddit 은 웹 수집을 금지하고 공식 API 키도 발급이 안 될 수 있습니다(2026-12-23 `Max clients have been reached`). 그래서 키가 없으면 공개 아카이브 Arctic Shift 에서 최근 1~2주 글 제목만 하루 20번 이내로 찾고, 나머지는 검색으로 조사합니다.

- Arctic Shift 는 Reddit 이 승인한 서비스가 아닌 제3자 아카이브라 언제든 끊길 수 있습니다.
- 끄기: `.github/workflows/community.yml` 의 `REDDIT_ARCHIVE` 줄에서 `'on'` 을 `'off'` 로 바꿉니다.
- 나중에 키를 받으면 저장소 Secrets 에 `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` 을 넣습니다. 그때부터 공식 API 만 씁니다. 순서는 [data/sources/README.md](data/sources/README.md#reddit) 에 있습니다.
