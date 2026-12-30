# 매일 카드뉴스 "어제의 숫자"

1. 매일 아침 예약 작업이 어제 이슈 2~3개를 골라 `claude/daily-news` 브랜치에 `news-data/올리는날짜.json`을 넣는다. 형식은 `data.sample.json`과 같고 `lotto`는 빼도 된다 (사이트 통계로 자동으로 채움). 넣기 전에 `node news/validate.mjs 파일`로 확인한다.
2. GitHub Actions `daily-news.yml`이 영상(1.mp4)과 카드(2.jpg~)를 만들어 Releases `news-날짜`에 보관한다.
3. Vercel 크론 `/api/cron/daily-post`가 월~토 12시에 인스타·스레드에 올린다. 늦으면 14시에 다시 시도하고, 18시에는 로또 통계 카드라도 올린다. 일요일은 로또 당첨번호 영상만 올린다.

직접 만들어 보기: `cp data.sample.json data.json && npm ci && bash build.sh` → `out/`

## 그림 (`art`)

이슈마다 `"art": ["주인공", "곁들임"]`으로 그림을 1~2개 넣는다. 이름은 Microsoft Fluent Emoji(MIT, 상업적 사용 가능)의 영어 이름이다 (예: `trophy`, `volleyball`, `scarf`, `snowman`, `airplane`, `luggage`).
이슈의 주제를 나타내는 사물을 고르고, 실제 인물을 흉내 내는 사람 그림, 국기, 종교 기호는 쓰지 않는다. 배경색(1번 노랑, 2번 파랑, 3번 빨강)과 다른 색이 잘 보인다.
`art`를 빼거나 없는 이름을 쓰면 그 이슈는 그림 없이 만들어진다.

## 사진 (`photo`)

사진이 있으면 그림 대신 사진이 카드 위쪽을 채운다. 사진을 못 받으면 `art` 그림으로, 그것도 없으면 글자만으로 만든다. 그래서 `photo`를 넣어도 `art`는 꼭 함께 적는다.

1. 웹 검색을 `commons.wikimedia.org`로 좁혀 이슈 주제에 맞는 사진(`File:...`)이나 묶음(`Category:...`)을 찾는다. 검색 API는 막혀 있으니 쓰지 않는다.
2. `NODE_USE_ENV_PROXY=1 node news/find-photo.mjs /tmp/photos "File:..." "Category:..."` 로 후보를 받는다. 쓸 수 있는 조건(CC0, 퍼블릭 도메인, 공공누리 1유형, CC BY)만 남는다. 한 번에 10장 안팎만 살펴본다.
3. 받은 사진을 **직접 눈으로 보고** 고른다. `list.json`의 `photo`를 그대로 옮기고, 자를 위치만 `focus: [가로, 세로]`(0~1)로 맞춘다. 숫자 공이 오른쪽 아래를 가리므로 주인공은 왼쪽이나 가운데에 오게 한다.

사물, 장소, 풍경만 쓴다. 얼굴을 알아볼 수 있는 사람, 유명인, 상표나 로고가 크게 보이는 것, 사건 현장, 실제 그 현장으로 오해할 만한 사진은 쓰지 않는다. 맞는 사진이 없으면 억지로 넣지 말고 `photo`를 뺀다. 작가와 조건은 카드와 인스타 글에 자동으로 적힌다.
