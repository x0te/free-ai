# 번역 파일 형식과 방법

한국어(`data/`, `data/i18n/ko/ui.json`)가 원문이다. 다른 언어는 `data/i18n/<lang>/` 안의 파일만 고친다.
언어: `en` `zh`(간체) `ja` `fr` `es`. 주소는 `/en/` `/zh/` …이고 한국어는 `/` 그대로다.

## 파일

| 파일 | 내용 |
|---|---|
| `<lang>/lang.json` | 언어 이름, html lang, 로케일. `publish` 를 `true` 로 바꾸면 공개 대상이 된다 |
| `<lang>/ui.json` | 화면 문구, 사이트 이름, 카테고리 이름, 안내 글 문장 틀 |
| `<lang>/tools/<항목 id>.json` | 서비스 항목 |
| `<lang>/guides/<가이드 id>.json` | 클릭 가이드 단계 설명 |
| `<lang>/changelog/<날짜>.json` | 업데이트 로그 |

키는 `필드@원문해시`, 값은 번역문이다.

```json
{
  "headline@1a2b3c4d": "Free account → about 5 eight-second clips a month",
  "howTo@9f8e7d6c": "Sign in with a Google account."
}
```

해시는 한국어 원문에서 나온다(sha1 앞 8자리). 원문이 한 글자라도 바뀌면 키가 달라지므로 옛 번역은 저절로 빠지고, 다시 번역할 때까지 그 칸만 한국어로 보인다. **해시를 손으로 고쳐 맞추지 않는다.**
한글이 없는 글(모델명, 영어 출처 제목)은 번역 대상이 아니며 그대로 나온다.

## 순서

```sh
node scripts/i18n.mjs status ja                      # 남은 개수
node scripts/i18n.mjs todo ja ui > todo.json         # 번역할 원문. ui → tools → guides → changelog 순서 추천
node scripts/i18n.mjs todo ja tools --limit 200 > todo.json
#   todo.json 의 값(한국어)을 번역문으로 바꾼다. 키는 그대로 둔다
node scripts/i18n.mjs apply ja todo.json             # 검사하고 저장. 낡은 번역은 지운다
node scripts/i18n.mjs check ja                       # 저장된 번역 전체를 다시 검사
```

- 같은 필드의 같은 문장은 `todo` 에 한 번만 나오고, `apply` 가 같은 키를 쓰는 모든 항목에 채운다.
- 일부만 번역해서 `apply` 해도 된다. 한국어로 남은 줄은 건너뛴다. 작업용 JSON 은 커밋하지 않는다.
- `apply` 의 "오류"는 저장되지 않는다. "확인"은 저장되지만 원문과 숫자가 다르거나 한글이 남았다는 뜻이니 하나씩 본다.
- 미리 보기: `I18N_PREVIEW=ja npm run dev` (PowerShell: `$env:I18N_PREVIEW='ja'; npm run dev`) → http://localhost:4173/ja/

## 번역 규칙

- **없는 사실을 더하거나 조건을 바꾸지 않는다.** 숫자, 기간, 한도, 가능/불가/불명, "약", "보고됨", "로 보임" 은 뜻 그대로 옮긴다. "불명"을 "없음"이나 "불가"로 쓰지 않는다. "보고"는 커뮤니티나 뉴스에서 나온, 공식 확인이 안 된 정보라는 뜻이다.
- 서비스·모델·요금제 이름은 원문대로 둔다. `(구 Freepik)` 은 "이전 이름"이라는 뜻이다.
- 단위: 크레딧, 토큰 등은 서비스가 쓰는 이름으로. `1만` 은 10,000 이다.
- 화면에 한국어로 보이는 버튼은 한국어를 따옴표 안에 남기고 뜻을 붙인다. 예: `Click "로그인" (Log in).` 가이드 캡처가 한국어 화면이기 때문이다. 영어 버튼은 영어 그대로.
- "한국 사용 가능" 처럼 한국 기준으로 확인한 내용은 한국 기준이라고 쓴다. 번역하는 언어의 나라에서도 된다고 바꾸지 않는다.
- `ui.json` 의 `{n}` `{date}` `{link}` 같은 자리표시는 빠뜨리지 않는다. 순서는 바꿔도 된다. `<b>` 외의 태그는 쓸 수 없다.
- 단수·복수가 다른 언어는 `{n|site|sites}` 처럼 쓴다(앞이 단수). 예: `"{n} {n|site|sites}"`.
- 페이지 제목이 서로 겹치면 테스트가 실패한다.

## 공개

1. `status` 가 100% 이고 `check` 에 틀린 것이 없으면 `lang.json` 의 `publish` 를 `true` 로 바꾼다.
2. `node scripts/make-og.mjs ja` 로 `public/og-ja.png`(링크 미리보기)를 만든다. 로컬 Chrome 필요. 없으면 한국어 이미지가 쓰인다.
3. `npm test` 로 두 배포 경로를 확인한다.

`publish` 가 `false` 이거나 최신 번역이 80% 아래면 빌드가 그 언어의 페이지, 언어 메뉴, hreflang, sitemap 을 만들지 않는다. 공개된 언어의 `ui.json` 에 빈 칸이 생기면 테스트가 실패한다.
