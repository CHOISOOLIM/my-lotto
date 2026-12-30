# 매일 카드뉴스 "어제의 숫자"

1. 매일 아침 예약 작업이 어제 이슈 2~3개를 골라 `claude/daily-news` 브랜치에 `news-data/올리는날짜.json`을 넣는다. 형식은 `data.sample.json`과 같고 `lotto`는 빼도 된다 (사이트 통계로 자동으로 채움). 넣기 전에 `node news/validate.mjs 파일`로 확인한다.
2. GitHub Actions `daily-news.yml`이 영상(1.mp4)과 카드(2.jpg~)를 만들어 Releases `news-날짜`에 보관한다.
3. Vercel 크론 `/api/cron/daily-post`가 월~토 12시에 인스타·스레드에 올린다. 늦으면 14시에 다시 시도하고, 18시에는 로또 통계 카드라도 올린다. 일요일은 로또 당첨번호 영상만 올린다.

직접 만들어 보기: `cp data.sample.json data.json && npm ci && bash build.sh` → `out/`

## 그림 (`art`)

이슈마다 `"art": ["주인공", "곁들임"]`으로 그림을 1~2개 넣는다. 이름은 Microsoft Fluent Emoji(MIT, 상업적 사용 가능)의 영어 이름이다 (예: `trophy`, `volleyball`, `scarf`, `snowman`, `airplane`, `luggage`).
이슈의 주제를 나타내는 사물을 고르고, 실제 인물을 흉내 내는 사람 그림, 국기, 종교 기호는 쓰지 않는다. 배경색(1번 노랑, 2번 파랑, 3번 빨강)과 다른 색이 잘 보인다.
`art`를 빼거나 없는 이름을 쓰면 그 이슈는 그림 없이 만들어진다.
