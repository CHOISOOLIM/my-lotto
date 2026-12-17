import type { DrawRecord } from './lottoEngine';
import { RECENT_COUNT } from './hotNumbers';
import { buildDrawStory } from './drawStory';
import { SITE_URL } from './site';

// 일요일 "이번 회차 당첨번호" 글과 수요일 "재미 통계" 글.
// (금요일 글은 threadsPost.ts) 예측·당첨 약속 표현은 쓰지 않는다.

export type Platform = 'threads' | 'instagram';
export type SocialKind = 'result' | 'stats';

export interface SocialPost {
  kind: SocialKind;
  ref: number; // 중복 게시 방지용 회차 번호
  text: string;
  link: string;
  imagePath: string; // 인스타 이미지 주소 (SITE_URL 뒤에 붙음)
}

const MAX_LEN = 480;

function pick<T>(list: T[], seed: number, salt: number): T {
  return list[(seed * 7 + salt * 13) % list.length];
}

function sortDesc(draws: DrawRecord[]) {
  return [...draws].sort((a, b) => b.draw_no - a.draw_no);
}

// 글자 수가 넘치면 덜 중요한 줄(optional)을 뺀다.
function fit(lines: (string | null)[], optional: string | null): string {
  const full = lines.map((l) => (l === null ? optional : l)).filter((l): l is string => l !== null);
  const text = full.join('\n');
  if (text.length <= MAX_LEN) return text;
  return lines.filter((l): l is string => l !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

const CLOSERS = [
  '재미로 보는 통계예요. 어떤 번호든 당첨 확률은 똑같아요 🙂',
  '숫자는 참고만 해 주세요! 번호마다 확률은 같아요.',
  '통계는 재미로만 봐 주세요. 어느 번호나 당첨 확률은 같답니다.',
];

/* ───────── 일요일: 이번 회차 당첨번호 ───────── */

// 토요일 추첨 결과가 들어왔는지 확인 (draw_date가 최근 3일 안이어야 함)
export function isFreshDraw(draw: DrawRecord, now = new Date()): boolean {
  if (!draw.draw_date) return true;
  const drawn = new Date(`${draw.draw_date}T21:00:00+09:00`).getTime();
  return now.getTime() - drawn < 3 * 24 * 60 * 60 * 1000;
}

export function buildResultPost(draws: DrawRecord[], platform: Platform): SocialPost {
  const sorted = sortDesc(draws);
  const d = sorted[0];
  const no = d.draw_no;
  const nums = [...d.numbers].sort((a, b) => a - b).join(', ');
  const story = buildDrawStory(d, sorted).summary;
  const link = `${SITE_URL}/draw/${no}`;
  const insta = platform === 'instagram';

  const opener = pick(
    [
      `로또 ${no}회 당첨번호 나왔어요!`,
      `어제 추첨한 로또 ${no}회 결과 정리했어요.`,
      `${no}회 당첨번호, 다들 확인하셨나요?`,
    ],
    no,
    1
  );
  const numLine = `${nums} + 보너스 ${d.bonus_no}`;
  const question = pick(
    ['혹시 몇 개 맞히셨어요? 댓글로 살짝 알려 주세요 🙂', '이번 회차 몇 개 맞으셨나요? 댓글로 남겨 주세요!', '이번 번호 보고 어떠셨어요? 아깝게 놓친 번호 있으면 댓글로 알려 주세요.'],
    no,
    2
  );
  const linkLine = insta
    ? '회차별 자세한 분석은 프로필 링크에서 볼 수 있어요.'
    : pick([`자세한 분석 👉 ${link}`, `${no}회 해설 더 보기 ${link}`], no, 3);
  const tags = insta ? `#로또 #로또${no}회 #로또당첨번호 #로또번호 #로또통계` : '#로또당첨번호';

  const text = fit(
    [opener, '', numLine, '', null, '', question, '', pick(CLOSERS, no, 4), linkLine, tags],
    story[0] ?? null
  );

  return { kind: 'result', ref: no, text, link, imagePath: `/api/social-image?type=result&draw=${no}` };
}

/* ───────── 수요일: 재미 통계 (주제가 매주 바뀜) ───────── */

export type StatsTopic = 'cold' | 'oddEven' | 'range';

export interface StatsData {
  topic: StatsTopic;
  title: string; // 이미지 제목
  rows: { label: string; value: string; ball?: number }[];
}

export function statsTopicFor(ref: number): StatsTopic {
  return (['cold', 'oddEven', 'range'] as const)[ref % 3];
}

// 이미지와 글이 같은 숫자를 쓰도록 한 곳에서 계산한다.
export function computeStats(draws: DrawRecord[], topic: StatsTopic): StatsData {
  const sorted = sortDesc(draws);
  const recent = sorted.slice(0, RECENT_COUNT);

  if (topic === 'cold') {
    // 마지막으로 나온 뒤 몇 회째 안 나왔는지 (보너스 제외)
    const latestNo = sorted[0].draw_no;
    const gap = new Map<number, number>();
    for (const d of sorted) {
      for (const n of d.numbers) if (!gap.has(n)) gap.set(n, latestNo - d.draw_no);
      if (gap.size === 45) break;
    }
    const top = Array.from(gap, ([num, g]) => ({ num, g }))
      .sort((a, b) => b.g - a.g || a.num - b.num)
      .slice(0, 5);
    return {
      topic,
      title: '요즘 오래 안 나온 번호 TOP 5',
      rows: top.map((t) => ({ label: `${t.num}번`, value: `${t.g}회째 안 나옴`, ball: t.num })),
    };
  }

  if (topic === 'oddEven') {
    const counts = new Map<number, number>();
    for (const d of recent) {
      const odd = d.numbers.filter((n) => n % 2 === 1).length;
      counts.set(odd, (counts.get(odd) ?? 0) + 1);
    }
    const top = Array.from(counts, ([odd, c]) => ({ odd, c }))
      .sort((a, b) => b.c - a.c || a.odd - b.odd)
      .slice(0, 4);
    return {
      topic,
      title: `최근 ${RECENT_COUNT}회 홀짝 비율`,
      rows: top.map((t) => ({ label: `홀 ${t.odd} : 짝 ${6 - t.odd}`, value: `${t.c}회` })),
    };
  }

  // range: 번호 구간별 출현 횟수
  const bands = [
    [1, 10],
    [11, 20],
    [21, 30],
    [31, 40],
    [41, 45],
  ];
  const rows = bands.map(([lo, hi]) => {
    let c = 0;
    for (const d of recent) c += d.numbers.filter((n) => n >= lo && n <= hi).length;
    return { label: `${lo}~${hi}번`, value: `${c}개`, ball: lo };
  });
  return { topic, title: `최근 ${RECENT_COUNT}회 번호 구간별 출현`, rows };
}

export function buildStatsPost(draws: DrawRecord[], platform: Platform): SocialPost {
  const sorted = sortDesc(draws);
  const ref = sorted[0].draw_no + 1; // 이번 주 토요일 회차
  const topic = statsTopicFor(ref);
  const s = computeStats(sorted, topic);
  const insta = platform === 'instagram';
  const link = topic === 'cold' ? `${SITE_URL}/` : `${SITE_URL}/hot-numbers`;

  let opener: string;
  let body: string;
  let question: string;
  if (topic === 'cold') {
    opener = pick(['수요일 통계 시간이에요. 이번엔 반대로, 오래 안 나온 번호를 모아 봤어요.', '한 주의 중간, 재미 통계 하나! 요즘 통 안 나오는 번호들이에요.'], ref, 1);
    body = s.rows.map((r) => `${r.label} ${r.value}`).join('\n');
    question = '여러분은 자주 나온 번호파예요, 오래 쉰 번호파예요? 댓글로 알려 주세요 🙂';
  } else if (topic === 'oddEven') {
    opener = pick(['수요일 재미 통계! 당첨번호 6개 중 홀수·짝수는 보통 몇 개씩일까요?', '한 주의 중간, 홀짝 이야기 해 볼게요.'], ref, 1);
    body = `최근 ${RECENT_COUNT}회 기준으로 보면\n` + s.rows.map((r) => `${r.label} → ${r.value}`).join('\n');
    question = '번호 고를 때 홀짝 맞추시는 편인가요? 댓글로 알려 주세요!';
  } else {
    opener = pick(['수요일 재미 통계! 이번엔 번호 구간별로 나눠 봤어요.', '한 주의 중간, 구간별 통계 하나 가져왔어요.'], ref, 1);
    body =
      `최근 ${RECENT_COUNT}회 당첨번호 600개를 구간별로 세어 보면\n` +
      s.rows.map((r) => `${r.label}: ${r.value}`).join('\n') +
      '\n(41~45번은 번호가 5개뿐이라 적은 게 정상이에요)';
    question = '여러분은 어느 구간 번호를 제일 많이 고르세요? 댓글로 알려 주세요 🙂';
  }

  const linkLine = insta ? '더 많은 통계는 프로필 링크에서 볼 수 있어요.' : `더 보기 👉 ${link}`;
  const tags = insta ? '#로또 #로또번호 #로또통계 #로또분석 #로또' + ref + '회' : '#로또통계';

  const text = fit([opener, '', body, '', null, '', pick(CLOSERS, ref, 4), linkLine, tags], question);

  return { kind: 'stats', ref, text, link, imagePath: `/api/social-image?type=stats&draw=${ref - 1}` };
}
