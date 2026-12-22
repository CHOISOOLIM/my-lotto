import type { DrawRecord } from './lottoEngine';

// 일요일 홍보 영상(reel/ 폴더)에 들어갈 문구와 통계를 정한다.
// 회차마다 가장 보기 드문 특징을 골라 보여 준다. 예측·당첨 약속 표현은 쓰지 않는다.

export interface ReelGroup {
  label: string;
  color: string;
  fg: string;
  nums: number[];
}

export interface ReelData {
  drawNo: number;
  date: string | null;
  numbers: number[];
  bonus: number;
  hook: [string, boolean][]; // [글자, 강조 여부]
  title: [string, string];
  groups: ReelGroup[];
  count: number; // 같은 특징이 나온 회차 수 (이번 회차 포함)
  totalDraws: number;
}

const DARK = '#0c1220';
const BANDS = [
  { label: '1~10', color: '#ffc800', fg: DARK },
  { label: '11~20', color: '#1f9bf5', fg: '#fff' },
  { label: '21~30', color: '#f5394f', fg: '#fff' },
  { label: '31~40', color: '#8b97a8', fg: DARK },
  { label: '41~45', color: '#1fbf6b', fg: DARK },
];
const KOR = ['', '한', '두', '세', '네', '다섯', '여섯'];

const sorted = (d: DrawRecord) => [...d.numbers].sort((a, b) => a - b);
const bandOf = (n: number) => Math.min(4, Math.floor((n - 1) / 10));
const colorCount = (nums: number[]) => new Set(nums.map(bandOf)).size;
const oddCount = (nums: number[]) => nums.filter((n) => n % 2 === 1).length;
const pairCount = (nums: number[]) => nums.filter((n) => nums.includes(n + 1)).length;

type Feature = Pick<ReelData, 'hook' | 'title' | 'groups' | 'count'>;

export function buildReelData(all: DrawRecord[]): ReelData {
  const draws = [...all].sort((a, b) => b.draw_no - a.draw_no);
  const d = draws[0];
  const nums = sorted(d);
  const lists = draws.map(sorted);
  const byNo = new Map(draws.map((x, i) => [x.draw_no, lists[i]]));
  const carriedOf = (x: DrawRecord, list: number[]) => {
    const prev = byNo.get(x.draw_no - 1);
    return prev ? list.filter((n) => prev.includes(n)) : [];
  };
  const split = (a: string, inA: number[], b: string): ReelGroup[] =>
    [
      { label: a, color: '#ffc93c', fg: DARK, nums: inA },
      { label: b, color: '#c9d6ee', fg: DARK, nums: nums.filter((n) => !inA.includes(n)) },
    ].filter((x) => x.nums.length > 0);

  const features: Feature[] = [];

  // 1) 홀짝: 어느 회차에나 쓸 수 있다
  const odd = oddCount(nums);
  features.push({
    hook: [['홀수', true], ['가 몇 개일까요?', false]],
    title:
      odd === 3
        ? ['홀수와 짝수가', '딱 반반이에요']
        : odd === 6
          ? ['여섯 개 모두', '홀수였어요']
          : odd === 0
            ? ['여섯 개 모두', '짝수였어요']
            : [`홀수 ${odd}개`, `짝수 ${6 - odd}개`],
    groups: split('홀수', nums.filter((n) => n % 2 === 1), '짝수'),
    count: lists.filter((l) => oddCount(l) === odd).length,
  });

  // 2) 공 색깔 가짓수 (네 가지는 가장 흔해서 쓰지 않음)
  const colors = colorCount(nums);
  if (colors !== 4) {
    features.push({
      hook: [['공 ', false], ['색깔', true], ['을 잘 보세요', false]],
      title: colors === 5 ? ['다섯 가지 색이', '전부 나왔어요'] : ['공 색깔이', `${KOR[colors]} 가지뿐이에요`],
      groups: BANDS.map((b, i) => ({ ...b, nums: nums.filter((n) => bandOf(n) === i) })).filter((g) => g.nums.length > 0),
      count: lists.filter((l) => colorCount(l) === colors).length,
    });
  }

  // 3) 이어지는 번호가 두 쌍 이상
  const pairs = pairCount(nums);
  if (pairs >= 2) {
    features.push({
      hook: [['이어지는 번호', true], ['를 찾아보세요', false]],
      title: ['이어지는 번호가', `${KOR[pairs]} 쌍 나왔어요`],
      groups: split('이어지는 번호', nums.filter((n) => nums.includes(n + 1) || nums.includes(n - 1)), '나머지'),
      count: lists.filter((l) => pairCount(l) === pairs).length,
    });
  }

  // 4) 지난 회차 번호가 두 개 이상 다시 나옴
  const carried = carriedOf(d, nums);
  if (carried.length >= 2) {
    features.push({
      hook: [['지난주 번호', true], ['가 또 나왔어요', false]],
      title: ['지난주 번호가', `${KOR[carried.length]} 개 또 나왔어요`],
      groups: split('지난주에도', carried, '이번에 새로'),
      count: draws.filter((x, i) => carriedOf(x, lists[i]).length === carried.length).length,
    });
  }

  const best = features.reduce((a, b) => (b.count < a.count ? b : a));
  return {
    drawNo: d.draw_no,
    date: d.draw_date ?? null,
    numbers: nums,
    bonus: d.bonus_no,
    ...best,
    totalDraws: draws.length,
  };
}

/* ───────── 완성된 영상 위치 ───────── */

const RELEASES = 'https://github.com/choisoolim/my-lotto/releases/download';
export const reelSourceUrl = (drawNo: number) => `${RELEASES}/reel-${drawNo}/lotto-${drawNo}.mp4`;
export const REEL_COVER_MS = 7200; // 번호 6개와 보너스가 모두 보이는 순간

// 이번 회차 영상이 만들어져 있는지 확인
export async function hasReel(drawNo: number): Promise<boolean> {
  try {
    const res = await fetch(reelSourceUrl(drawNo), { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    return res.ok;
  } catch {
    return false;
  }
}
