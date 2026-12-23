# free-ai-today

This app looks for news about free AI services in public Reddit communities and sends the post titles and links to an external website's research list. It is built and used by one person, the operator of [free-ai.today](https://free-ai.today), a site that lists free AI services. It is installed only on the operator's private test community.

## What it does

- Twice a day (04:00 and 17:00 UTC) it reads new posts from a fixed list of public communities (`src/generated/subreddits.json`), most of which have not installed the app.
- It keeps a post only if its title looks like it is about free AI. For each one it stores four things: title, link, posting date and community name.
- It writes the list to one file, `reddit.json`, in the public GitHub repository [x0te/free-ai-reddit-feed](https://github.com/x0te/free-ai-reddit-feed/tree/feed). The website's collector reads that file, and people and AI tools read the result when researching news for the site.

It does not store or send author names, post text or comments. It does not post, comment, vote or message anyone. Adult, quarantined and removed posts are skipped. The data is not sold or used for advertising or AI training.

## Deletion

- Posts older than 14 days are deleted.
- Stored posts are checked again on every run. Posts that were deleted, removed or marked adult are dropped from the app's storage and from the next file.
- Each upload replaces the `feed` branch with a single commit that has no parent. GitHub may keep the replaced commits internally for some time.

## How to use it

1. Install the app on a community you moderate. Collection starts right away and then runs twice a day.
2. The developer sets the GitHub token once: `npx devvit settings set githubToken`. Without it, the app collects but sends nothing.
3. To run it by hand, open the community menu and choose **Collect free AI posts now** (moderators only). Results are in the app logs.

Uninstalling the app stops the collection. Questions and removal requests: [GitHub Issues](https://github.com/x0te/free-ai/issues).

## Fetch Domains

The following domain is requested for this app:

- `api.github.com` - Used to write one JSON file (post titles, links, dates and community names) to the public repository `x0te/free-ai-reddit-feed` through GitHub's documented Git Data API. Nothing is read from other repositories and no other domain is contacted.

[Terms and Conditions](https://free-ai.today/en/reddit-app/terms/) · [Privacy Policy](https://free-ai.today/en/reddit-app/privacy/)

## 개발 메모 (한국어)

- `src/collect.ts` 가 수집 로직, `src/index.ts` 가 Devvit 연결이다. 시험은 저장소 루트의 `test/reddit-app.test.mjs`.
- `src/generated/` 는 손으로 고치지 않는다. `data/sources` 의 Reddit 게시판이나 `scripts/lib/free-ai.mjs` 를 고친 뒤 루트에서 `node scripts/sync-reddit-app.mjs`.
- 확인: `npm ci`, `npm run check`, `npm run build`. 올리기: `npx devvit upload` 다음 `npx devvit install free_ai_today_dev`. 공개 심사 제출(`devvit publish`)은 주인이 결정한다.
- 동작이 바뀌면 이 문서와 사이트의 `/reddit-app/terms/`, `/reddit-app/privacy/` 도 함께 고친다.
