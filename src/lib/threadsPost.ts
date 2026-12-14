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

// 매주 금요일에 올릴 글. 지난 결과 정리 + 통계 요약만 담고, 예측·당첨 약속 표현은 쓰지 않는다.
export function buildThreadsPost(draws: DrawRecord[]): ThreadsPost {
  const sorted = [...draws].sort((a, b) => b.draw_no - a.draw_no);
  const latest = sorted[0];
  const nextDrawNo = latest.draw_no + 1;
  const nums = [...latest.numbers].sort((a, b) => a - b);
  const hot = computeHotStats(sorted, RECENT_COUNT, 5).hot;
  const story = buildDrawStory(latest, sorted).summary[0] ?? '';
  const link = `${SITE_URL}/hot-numbers`;

  const head = [
    `내일은 로또 ${nextDrawNo}회 추첨날이에요.`,
    '',
    `지난 ${latest.draw_no}회 당첨번호`,
    `${nums.join(', ')} + 보너스 ${latest.bonus_no}`,
    '',
    `최근 ${RECENT_COUNT}회 많이 나온 번호 TOP 5`,
    hot.map((h) => `${h.num}번(${h.count}회)`).join(', '),
  ];
  const tail = [
    '',
    '통계는 재미로 보는 참고용이에요. 어떤 번호든 당첨 확률은 같아요.',
    `전체 통계 보기 ${link}`,
    '#로또',
  ];

  const withStory = [...head, '', story, ...tail].join('\n');
  const text = story && withStory.length <= MAX_LEN ? withStory : [...head, ...tail].join('\n');
  return { text, link, nextDrawNo };
}
