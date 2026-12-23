# 커뮤니티 출처 목록

`data/sources/*.json` 은 매일 자동 수집하는 커뮤니티·사이트 목록이다. `scripts/collect-community.mjs` 가 모든 파일을 읽는다. 파일을 추가하면 코드를 고치지 않아도 수집된다.

- `base.json` — 처음부터 있던 출처와 Reddit
- `asia.json`, `west.json`, `others.json` — 지역별 출처. 자세한 설명은 `docs/communities/<지역>.md`

## 형식

파일 하나는 배열이고, 출처 하나는 이렇게 적는다.

```json
{
  "name": "V2EX 分享创造",
  "country": "CN",
  "lang": "zh",
  "method": "atom",
  "url": "https://www.v2ex.com/feed/create.xml",
  "home": "https://www.v2ex.com/go/create",
  "query": ["免费 AI", "白嫖"],
  "checked": "2026-12-23",
  "note": "로그인 없이 열림"
}
```

| 필드 | 필수 | 뜻 |
|---|---|---|
| `name` | 예 | 사이트 이름. 게시판이 여럿이면 게시판 이름까지 |
| `country` | 예 | ISO 3166-1 두 글자 대문자. 영국은 `GB`. 여러 나라가 함께 쓰는 곳은 `ZZ` |
| `lang` | 예 | 주로 쓰는 언어 (`ko`, `zh`, `zh-TW`, `pt-BR` …) |
| `method` | 예 | `rss` · `atom` · `json` · `search-only` · `reddit-api` |
| `url` | 수집 방식이면 | 피드나 API 주소. 한 사이트의 피드가 여럿이면 배열로 적는다 (최대 10개) |
| `home` | 예 | 사람이 여는 주소 |
| `query` | 예 | "무료"에 해당하는 현지어 짧은 검색어 1~5개 |
| `checked` | 예 | 실제로 열어 확인한 날 |
| `note` | 아니오 | 막힘, 특징 등 |
| `hot` | 아니오 | `false` 면 화제성(🔥) 집계에서 뺀다. 이용자 글이 아니라 **언론 기사** 피드일 때 쓴다 |
| `json` | `json` 이면 | 아래 참고 |
| `sub` | `reddit-api` 면 | 서브레딧 이름 (`aivideo`, `r/` 없이) |

`rss` 와 `atom` 은 같은 해석기로 읽으므로 헷갈리면 아무거나 적어도 된다.

### `json` 방식

응답에서 글을 꺼내는 방법을 `json` 에 적는다. 경로는 점으로 잇는다 (`data.list`, `node.title`, `images.0.url`).

```json
{
  "method": "json",
  "url": "https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=100",
  "json": {
    "items": "",
    "title": "title",
    "link": "https://www.tabnews.com.br/{owner_username}/{slug}",
    "date": "published_at",
    "text": "body"
  }
}
```

| 필드 | 필수 | 뜻 |
|---|---|---|
| `items` | 예 | 글 배열의 경로. 응답 자체가 배열이면 `""` |
| `title` | 예 | 제목 경로 |
| `link` | 예 | 링크 경로. `{경로}` 가 들어 있으면 주소 틀로 본다. 상대 주소는 `home` 기준으로 완성한다 |
| `date` | 예 | 날짜 경로. ISO 문자열, 초·밀리초 숫자 모두 된다 |
| `text` | 아니오 | 본문이나 요약 경로 |

`url` 에 `{since}` 를 쓰면 이틀 전 시각의 유닉스 초로, `{since_date}` 를 쓰면 `YYYY-MM-DD` 로 바뀐다.

### `search-only`

직접 수집할 수 없지만 검색으로는 볼 만한 곳이다. 수집하지 않고, 조사할 때 볼 목록과 검색어로만 쓴다. `url` 은 적지 않는다.

## 넣는 기준

- 로그인 없이 공개된 RSS·Atom·공식 API 만 수집 방식으로 적는다. HTML 목록만 있는 곳은 `search-only`.
- robots.txt 가 우리 봇(`free-ai-bot`, 묶음이 없으면 `*`)에 그 주소를 금지하면 `search-only`. 수집기도 매번 robots.txt 를 확인하고, 금지면 요청하지 않는다.
- 봇 차단·로그인·CAPTCHA 는 우회하지 않는다. 브라우저인 척하는 User-Agent 나 비공식 중계(RSSHub, Nitter, 프록시)도 쓰지 않는다.
- Reddit 은 robots.txt 가 전부 금지한다. RSS 나 `.json` 주소를 넣지 말고 `reddit-api` 로 적는다.
- 집에서는 열려도 GitHub Actions 에서 막히는 곳이 있다. PR 의 `community` 검사 결과에서 실패한 출처를 확인해 `search-only` 로 바꾼다.

확인: `npm test` (형식·중복 검사), `npm run community -- --file asia` (그 파일만 실제 수집, 결과는 `.community/`).

## Reddit 켜기

Reddit 은 공식 API 로만 읽는다. 저장소에 키가 없으면 Reddit 출처만 건너뛰고 나머지는 그대로 수집한다.

1. Reddit 에 로그인해 [Responsible Builder Policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy) 를 읽고 API 이용을 신청한다. 용도는 "공개 서브레딧의 새 글 제목을 하루 두 번 읽어 무료 AI 소식을 찾음, 읽기 전용, AI 학습에 쓰지 않음"처럼 사실대로 적는다. **승인된 뒤에만** 키를 넣는다. 2026년에 Reddit 이 새 API 이용 신청을 줄이고 있다는 보도가 있어, 신청이 안 받아들여질 수 있다.
2. 승인되면 https://www.reddit.com/prefs/apps 에서 `script` 앱을 만든다. redirect uri 는 `http://localhost` 면 된다. 앱 이름 아래 글자가 client ID, `secret` 이 client secret 이다.
3. GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret 으로 넣는다.
   - `REDDIT_CLIENT_ID`
   - `REDDIT_CLIENT_SECRET`
   - `REDDIT_USERNAME` (선택, 권장) — 앱을 만든 계정 이름. Reddit 이 요구하는 User-Agent 의 연락처로 쓴다
4. Actions → `community` → Run workflow. 요약에 `Reddit` 줄이 "성공"이면 끝이다.

키는 코드나 이슈, 채팅에 적지 않는다. 끄려면 Secrets 를 지운다.
