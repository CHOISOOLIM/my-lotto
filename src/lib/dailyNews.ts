import type { DrawRecord } from './lottoEngine';
import { computeHotStats, RECENT_COUNT } from './hotNumbers';
import { computeStats, isFreshDraw, statsTopicFor, type Platform, type StatsTopic } from './socialPosts';
import { SITE_URL } from './site';

// 매일(월~토) 올리는 이슈 카드뉴스 "어제의 숫자".
// 이슈 자료(data.json)는 매일 아침 예약 작업이 claude/daily-news 브랜치에 넣고,
// GitHub Actions(daily-news.yml)가 영상과 카드로 만들어 Releases(news-날짜)에 보관한다.

export interface NewsIssue {
  number: string;
  unit: string;
  headline: string;
  body: string;
  short: string; // 글에 쓰는 한 줄 설명
  sources: string[];
  photo?: { by: string; license: string }; // 위키미디어 공용 사진
}

export interface LottoCard {
  type: 'balls' | 'rows';
  kicker: string;
  headline: string;
  body: string;
  caption: string; // 글에 쓰는 한 줄
  today?: boolean; // 올리는 날 추첨한 번호 (토요일 밤). 이때는 로또 카드가 맨 앞에 온다
  top?: string; // 카드 맨 윗줄 (없으면 '그리고 로또')
  numbers?: number[];
  bonus?: number;
  rows?: { label: string; value: string; ball?: number }[];
}

export interface NewsData {
  date: string; // 이슈가 있었던 날 (어제)
  postDate: string; // 올리는 날
  question: string;
  issues: NewsIssue[];
  lotto: LottoCard;
}

const DAY = 24 * 60 * 60 * 1000;
export const kstDate = (now = new Date()) => new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const dateRef = (date: string) => Number(date.replaceAll('-', '')); // 20261229

/* ───────── 마지막 장: 요일마다 다른 로또 카드 ───────── */

function ballsCard(d: DrawRecord, headline: string): LottoCard {
  const nums = [...d.numbers].sort((a, b) => a - b);
  const pair = nums.find((n) => nums.includes(n + 1));
  // 6개 중 이어지는 번호가 하나라도 있을 확률은 약 53%, 없을 확률은 약 47%
  const body = pair
    ? `${pair}, ${pair + 1}처럼 이어지는 번호가 나왔어요. 드문 일 같지만, 계산해 보면 두 번에 한 번꼴로 나와요.`
    : '이어지는 번호 없이 뚝뚝 떨어져 나왔어요. 계산해 보면 두 번에 한 번꼴로 이런 모양이에요.';
  return {
    type: 'balls',
    kicker: `${d.draw_no}회`,
    headline,
    body,
    caption: `지난 로또 ${d.draw_no}회 숫자는 ${nums.join(', ')}, 보너스는 ${d.bonus_no}번이었어요.`,
    numbers: nums,
    bonus: d.bonus_no,
  };
}

function statsCard(draws: DrawRecord[], topic: StatsTopic): LottoCard {
  const { rows } = computeStats(draws, topic);
  const base = { type: 'rows' as const, rows };
  if (topic === 'cold') {
    return {
      ...base,
      kicker: `${draws[0].draw_no}회까지`,
      headline: '요즘 오래 쉬고 있는 번호',
      body: '오래 안 나왔다고 다음에 더 잘 나오는 건 아니에요.',
      caption: `요즘 가장 오래 안 나온 로또 번호는 ${rows[0].label}이에요 (${rows[0].value}).`,
    };
  }
  if (topic === 'oddEven') {
    return {
      ...base,
      kicker: `최근 ${RECENT_COUNT}회`,
      headline: '홀수와 짝수, 몇 개씩 나왔을까',
      body: '당첨번호 6개를 홀짝으로 나눠 센 결과예요.',
      caption: `최근 ${RECENT_COUNT}회 로또에서 가장 많았던 모양은 ${rows[0].label} (${rows[0].value})이에요.`,
    };
  }
  return {
    ...base,
    kicker: `최근 ${RECENT_COUNT}회`,
    headline: '번호는 어느 구간에서 나왔을까',
    body: '41~45번은 번호가 다섯 개뿐이라 적은 게 자연스러워요.',
    caption: `최근 ${RECENT_COUNT}회 로또 당첨번호를 구간별로 세어 봤어요.`,
  };
}

export const isSaturday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() === 6;

export function buildLottoCard(all: DrawRecord[], postDate: string): LottoCard {
  const draws = [...all].sort((a, b) => b.draw_no - a.draw_no);
  const latest = draws[0];
  const next = latest.draw_no + 1;
  const topic = (add: number) => statsCard(draws, statsTopicFor(next + add));
  switch (new Date(`${postDate}T00:00:00Z`).getUTCDay()) {
    case 1:
      return isFreshDraw(latest, new Date(`${postDate}T12:00:00+09:00`))
        ? ballsCard(latest, '토요일에 나온 숫자는 이 여섯 개')
        : topic(0);
    case 2:
      return topic(1);
    case 3:
      return topic(0);
    case 4:
      return topic(2);
    case 5: {
      const hot = computeHotStats(draws, RECENT_COUNT, 5).hot;
      return {
        type: 'rows',
        kicker: `최근 ${RECENT_COUNT}회`,
        headline: '요즘 자주 나온 번호 다섯 개',
        body: '지난 기록을 센 것이고, 다음 번호를 알려 주지는 않아요.',
        caption: `최근 ${RECENT_COUNT}회 가장 자주 나온 로또 번호는 ${hot.map((h) => h.num).join(', ')}번이에요.`,
        rows: hot.map((h) => ({ label: `${h.num}번`, value: `${h.count}회`, ball: h.num })),
      };
    }
    default: {
      // 토요일은 추첨(20:35)이 끝난 밤에 올린다. 오늘 번호가 아직 없으면 지난주 번호를 오늘 것처럼 보이지 않게 통계를 쓴다.
      if (latest.draw_date !== postDate) return topic(0);
      const card = ballsCard(latest, '오늘 나온 숫자는 이 여섯 개');
      return {
        ...card,
        today: true,
        top: '오늘의 로또 당첨번호',
        caption: `오늘 추첨한 로또 ${latest.draw_no}회 당첨번호: ${card.numbers!.join(', ')} + 보너스 ${card.bonus}`,
      };
    }
  }
}

/* ───────── 글 ───────── */

const NOTE = '재미로 보는 통계예요. 번호마다 당첨 확률은 같아요.';

export function buildNewsText(d: NewsData, platform: Platform): string {
  const count = d.issues.length === 2 ? '둘' : '셋';
  const today = d.lotto.today;
  const head = today ? [d.lotto.caption, '', `그리고 어제의 숫자 ${count}`] : [`어제의 숫자 ${count}`];
  const lines = d.issues.map((i) => `${i.number.includes(':') ? i.number.replace(':', '시 ') + '분' : i.number + i.unit}: ${i.short}`);
  if (platform === 'instagram') {
    const sources = d.issues.map((i) => i.sources.join(', ')).join(' / ');
    const photos = d.issues.flatMap((i) => (i.photo ? [`${i.photo.by} (${i.photo.license})`] : []));
    return [
      ...head,
      '',
      ...lines,
      '',
      today ? '회차별 통계는 프로필 링크에 있어요.' : `${d.lotto.caption} 회차별 통계는 프로필 링크에 있어요.`,
      '',
      d.question,
      '',
      `출처: ${sources}`,
      ...(photos.length ? [`사진: ${photos.join(', ')}, 위키미디어 공용 (일부 잘라 씀)`] : []),
      NOTE,
      today ? '#로또당첨번호 #로또 #어제의숫자 #카드뉴스 #로또통계' : '#어제의숫자 #카드뉴스 #오늘의이슈 #로또통계',
    ].join('\n');
  }
  // 스레드는 500자까지 (이모지는 더 길게 센다)
  const build = (lotto: boolean, question: boolean) =>
    [
      ...head,
      '',
      ...lines,
      '',
      ...(lotto && !today ? [d.lotto.caption] : []),
      `${NOTE} ${SITE_URL}`,
      ...(question ? ['', d.question] : []),
    ].join('\n');
  return [build(true, true), build(false, true), build(false, false)].find((t) => t.length <= 480) ?? build(false, false).slice(0, 480);
}

// 이슈 카드가 없는 날 대신 올리는 로또 통계 글
export function buildFallback(draws: DrawRecord[], postDate: string, platform: Platform) {
  const topic = statsTopicFor(Math.floor(Date.parse(postDate) / DAY));
  const s = computeStats(draws, topic);
  const latest = Math.max(...draws.map((d) => d.draw_no));
  const link = `${SITE_URL}/hot-numbers`;
  return {
    text: [
      `오늘의 재미 통계: ${s.title}`,
      '',
      ...s.rows.map((r) => `${r.label} ${r.value}`),
      '',
      NOTE,
      platform === 'instagram' ? '더 많은 통계는 프로필 링크에서 볼 수 있어요.\n#로또 #로또번호 #로또통계' : `더 보기 👉 ${link}`,
    ].join('\n'),
    link,
    imageUrl: `${SITE_URL}/api/social-image?type=stats&draw=${latest}&topic=${topic}`,
  };
}

// 토요일 밤, 오늘 번호는 있는데 카드가 제때 만들어지지 않았을 때 올리는 당첨번호 글
export function buildTodayResult(draws: DrawRecord[], date: string, platform: Platform) {
  const card = buildLottoCard(draws, date);
  if (!card.today) return null;
  const no = Math.max(...draws.map((d) => d.draw_no));
  const link = `${SITE_URL}/draw/${no}`;
  return {
    text: [
      card.caption,
      '',
      card.body,
      '',
      NOTE,
      platform === 'instagram' ? '회차별 통계는 프로필 링크에서 볼 수 있어요.\n#로또당첨번호 #로또 #로또통계' : `자세히 보기 👉 ${link}`,
    ].join('\n'),
    link,
    imageUrl: `${SITE_URL}/api/social-image?type=result&draw=${no}`,
  };
}

/* ───────── 완성된 파일 위치 ───────── */

const RELEASES = 'https://github.com/choisoolim/my-lotto/releases/download';
export const newsSourceUrl = (date: string, file: string) => `${RELEASES}/news-${date}/${file}`;

// 그날 카드뉴스 자료. 아직 없으면 null. data.json은 맨 마지막에 올라가므로 이게 있으면 다른 파일도 다 있다.
export async function loadNews(date: string): Promise<NewsData | null> {
  try {
    const res = await fetch(newsSourceUrl(date, 'data.json'), { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const data = (await res.json()) as NewsData;
    return data.postDate === date && data.issues.length >= 2 ? data : null;
  } catch {
    return null;
  }
}

// 1번은 영상, 그다음 이슈 카드들, 마지막은 로또 카드 (오늘 추첨한 번호면 로또 카드가 영상 바로 다음)
export function newsItems(d: NewsData) {
  return Array.from({ length: d.issues.length + 2 }, (_, i) => ({
    type: i === 0 ? ('video' as const) : ('image' as const),
    url: `${SITE_URL}/api/news/file?date=${d.postDate}&f=${i === 0 ? '1.mp4' : `${i + 1}.jpg`}`,
  }));
}
