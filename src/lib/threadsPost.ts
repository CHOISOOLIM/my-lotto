import type { DrawRecord } from './lottoEngine';
import { computeHotStats, RECENT_COUNT } from './hotNumbers';
import { buildDrawStory } from './drawStory';
import { SITE_URL } from './site';

// Threads 글자 수 제한(500)보다 넉넉히 짧게 유지한다.
const MAX_LEN = 480;

export interface ThreadsPost {
  text: string;
  link: string;
  nextDrawNo: number;
}

// 회차 번호로 문장을 고른다. 매주 말투가 달라지지만, 같은 회차는 미리보기와 실제 글이 같다.
function pick<T>(list: T[], seed: number, salt: number): T {
  return list[(seed * 7 + salt * 13) % list.length];
}

// 숫자 뒤 조사 (2·4·5·9는 받침 없음)
function iGa(n: number): string {
  return [2, 4, 5, 9].includes(n % 10) ? '가' : '이';
}

// 매주 금요일에 올릴 글. 지난 결과 정리 + 통계 요약만 담고, 예측·당첨 약속 표현은 쓰지 않는다.
export function buildThreadsPost(draws: DrawRecord[], platform: 'threads' | 'instagram' = 'threads'): ThreadsPost {
  const sorted = [...draws].sort((a, b) => b.draw_no - a.draw_no);
  const latest = sorted[0];
  const next = latest.draw_no + 1;
  const seed = next;
  const nums = [...latest.numbers].sort((a, b) => a - b);
  const hot = computeHotStats(sorted, RECENT_COUNT, 5).hot;
  const top = hot[0];
  const story = buildDrawStory(latest, sorted).summary[0] ?? '';
  const link = `${SITE_URL}/hot-numbers`;
  const numText = nums.join(', ');
  const hotSet = new Set(hot.map((h) => h.num));
  const overlap = nums.filter((n) => hotSet.has(n));

  const opener = pick(
    [
      `내일이 로또 ${next}회 추첨이네요. 이번 주도 지난 기록부터 정리해 봤어요.`,
      `금요일이에요! 내일 ${next}회 추첨 전에 지난주 결과 한번 짚고 갈게요.`,
      `벌써 금요일이네요. ${next}회 추첨 하루 전이라 숫자 정리해 둡니다.`,
      `이번 주 ${next}회 추첨 전에, 지난 결과 같이 보실래요?`,
      `내일 저녁 ${next}회 추첨이죠. 지난주 번호부터 볼게요.`,
    ],
    seed,
    1
  );

  const lastLine = pick(
    [
      `지난주 ${latest.draw_no}회 번호는 ${numText}, 보너스 ${latest.bonus_no}번이었어요.`,
      `${latest.draw_no}회 당첨번호: ${numText} (보너스 ${latest.bonus_no})`,
      `지난 ${latest.draw_no}회는 ${numText}에 보너스 ${latest.bonus_no}번이 나왔어요.`,
    ],
    seed,
    2
  );

  const rest = hot.slice(1).map((h) => h.num).join(', ');
  const hotLine = pick(
    [
      `최근 ${RECENT_COUNT}회 동안 제일 많이 나온 번호는 ${top.num}번(${top.count}회)이고, 그다음은 ${rest}번 순이에요.`,
      `최근 ${RECENT_COUNT}회 많이 나온 번호 TOP 5\n${hot.map((h) => `${h.num}번(${h.count}회)`).join(', ')}`,
      `요즘 ${RECENT_COUNT}회 기준으로 보면 ${top.num}번${iGa(top.num)} ${top.count}회로 제일 자주 나왔고, ${rest}번이 뒤를 잇고 있어요.`,
    ],
    seed,
    3
  );

  const overlapLine =
    overlap.length > 0
      ? `참고로 지난주 번호 중 ${overlap.map((n) => `${n}번`).join(', ')}은 이 TOP 5에도 들어 있어요.`
      : `지난주 번호 중에는 이 TOP 5에 든 번호가 하나도 없었어요. 이런 주도 꽤 많아요.`;

  const closer = pick(
    [
      '어디까지나 재미로 보는 통계예요. 어떤 번호든 당첨 확률은 똑같아요 🙂',
      '숫자는 그냥 참고만 해 주세요! 번호마다 확률은 같아요.',
      '통계는 재미로만 봐 주세요. 어느 번호나 당첨 확률은 같답니다.',
    ],
    seed,
    4
  );

  const linkLine = pick(
    [`번호별 출현 횟수 전체는 여기서 볼 수 있어요 👉 ${link}`, `100회 전체 통계 👉 ${link}`, `자세한 표는 여기 정리해 뒀어요 ${link}`],
    seed,
    5
  );

  const tag = pick(['#로또', '#로또번호', '#로또통계'], seed, 6);
  const isInsta = platform === 'instagram';
  // 인스타 본문 링크는 눌리지 않으므로 프로필 링크로 안내하고, 해시태그는 여러 개 쓴다.
  const finalLink = isInsta
    ? pick(['번호별 출현 횟수 전체는 프로필 링크에서 볼 수 있어요.', '100회 전체 통계는 프로필 링크에 있어요.'], seed, 5)
    : linkLine;
  const finalTag = isInsta ? `#로또 #로또번호 #로또통계 #로또${next}회 #로또당첨번호` : tag;

  // 매주 '오늘의 한 줄'을 해설 문장 또는 TOP 5 겹침 이야기 중에서 고른다.
  const extra = seed % 2 === 0 && story ? story : overlapLine;

  // 댓글이 달리면 더 많이 노출되므로 가볍게 질문을 하나 던진다.
  const question = pick(
    [
      '이번 주 고른 번호 하나만 댓글로 남겨 주세요 🙂',
      '여러분은 TOP 5에서 고르시나요, 반대로 가시나요? 댓글로 알려 주세요!',
      '이번 주는 어떤 번호로 가실 건가요? 댓글로 하나만 찍어 주세요.',
    ],
    seed,
    7
  );

  const build = (withExtra: boolean, withQuestion: boolean) =>
    [
      opener,
      '',
      lastLine,
      '',
      hotLine,
      ...(withExtra ? ['', extra] : []),
      ...(withQuestion ? ['', question] : []),
      '',
      closer,
      finalLink,
      finalTag,
    ].join('\n');

  const text =
    [build(true, true), build(false, true), build(false, false)].find((t) => t.length <= MAX_LEN) ??
    build(false, false);
  return { text, link, nextDrawNo: next };
}
