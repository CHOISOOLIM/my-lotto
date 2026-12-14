import type { DrawRecord } from './lottoEngine';
import { computeHotStats } from './hotNumbers';

// 회차 데이터로 사람이 읽기 쉬운 짧은 해설 문장을 만든다.
// 모든 문장은 "지난 결과를 정리한 것"이며 다음 회차를 예측하지 않는다.

export interface DrawStory {
  summary: string[]; // 항상 보이는 1~2문장
  details: string[]; // '자세히 보기'를 눌렀을 때 보이는 문장
}

const AVG_SUM = 138; // 1~45 중 6개를 무작위로 뽑을 때 합계의 평균 (6 × 23)

// 홀수 개수별 이론적 확률 (1~45 중 홀수 23개, 짝수 22개)
const ODD_SHARE: Record<number, number> = { 0: 0.9, 1: 7.4, 2: 22.7, 3: 33.5, 4: 25.1, 5: 9.1, 6: 1.2 };

function pct(part: number, whole: number): string {
  if (whole === 0) return '0';
  const p = (part / whole) * 100;
  return p >= 10 ? String(Math.round(p)) : p.toFixed(1);
}

// 숫자 뒤 조사: 끝자리 발음 기준 (2·4·5·9는 받침 없음, 1·7·8은 ㄹ 받침)
function iGa(n: number): string {
  return [2, 4, 5, 9].includes(n % 10) ? '가' : '이';
}
function euro(n: number): string {
  return [1, 2, 4, 5, 7, 8, 9].includes(n % 10) ? '로' : '으로';
}

function list(nums: number[]): string {
  return nums.map((n) => `${n}번`).join(', ');
}

function oddEvenPhrase(odd: number): string {
  if (odd === 3) return '가장 흔하게 나오는 구성';
  if (odd === 4 || odd === 2) return '비교적 자주 나오는 구성';
  if (odd === 5 || odd === 1) return '드문 편인 구성';
  return '아주 드문 구성';
}

function sumPhrase(sum: number): string {
  const diff = sum - AVG_SUM;
  if (Math.abs(diff) <= 10) return `이론상 평균(138)에 가까운 값`;
  if (diff >= 40) return `이론상 평균(138)보다 꽤 높은 값`;
  if (diff > 0) return `이론상 평균(138)보다 조금 높은 값`;
  if (diff <= -40) return `이론상 평균(138)보다 꽤 낮은 값`;
  return `이론상 평균(138)보다 조금 낮은 값`;
}

export function buildDrawStory(draw: DrawRecord, all: DrawRecord[]): DrawStory {
  const nums = [...draw.numbers].sort((a, b) => a - b);
  const no = draw.draw_no;
  const byNo = new Map<number, Set<number>>();
  for (const d of all) byNo.set(d.draw_no, new Set(d.numbers));
  const past = all.filter((d) => d.draw_no < no);
  const upTo = all.filter((d) => d.draw_no <= no);

  const summary: string[] = [];
  const details: string[] = [];

  // 1) 합계 + 홀짝
  const sum = nums.reduce((a, b) => a + b, 0);
  const odd = nums.filter((n) => n % 2 === 1).length;
  const sameOdd = upTo.filter((d) => d.numbers.filter((n) => n % 2 === 1).length === odd).length;
  summary.push(
    `${no}회 당첨번호 6개의 합계는 ${sum}${euro(sum)} ${sumPhrase(sum)}이었고, 홀수 ${odd}개·짝수 ${6 - odd}개로 ${oddEvenPhrase(odd)}이었어요.`
  );

  // 2) 눈에 띄는 특징 하나를 요약에 넣고, 나머지는 자세히 보기로
  const notable: string[] = [];

  // 오랜만에 나온 번호
  let longest: { n: number; gap: number } | null = null;
  for (const n of nums) {
    let gap = 0;
    for (let k = no - 1; k >= 1; k--) {
      const set = byNo.get(k);
      if (!set) {
        gap = 0;
        break;
      }
      if (set.has(n)) {
        gap = no - k;
        break;
      }
    }
    if (gap > 0 && (!longest || gap > longest.gap)) longest = { n, gap };
  }

  // 직전 회차와 겹친 번호 + 연속 출현
  const prevSet = byNo.get(no - 1);
  const carried = prevSet ? nums.filter((n) => prevSet.has(n)) : [];
  const streaks = carried
    .map((n) => {
      let len = 1;
      for (let k = no - 1; byNo.get(k)?.has(n); k--) len++;
      return { n, len };
    })
    .filter((s) => s.len >= 3);

  if (streaks.length > 0) {
    const s = streaks.sort((a, b) => b.len - a.len)[0];
    notable.push(`특히 ${s.n}번은 ${s.len}회 연속으로 1등 번호에 포함됐어요.`);
  }
  if (longest && longest.gap >= 15) {
    notable.push(`${longest.n}번은 ${longest.gap}회 만에 다시 1등 번호로 나왔어요.`);
  }
  if (prevSet) {
    notable.push(
      carried.length > 0
        ? `직전 ${no - 1}회 번호 중 ${list(carried)}이 이번에도 나왔어요.`
        : `직전 ${no - 1}회와 겹치는 번호는 하나도 없었어요.`
    );
  }

  // 연속 번호
  const pairs: string[] = [];
  for (let i = 1; i < nums.length; i++) if (nums[i] - nums[i - 1] === 1) pairs.push(`${nums[i - 1]}·${nums[i]}`);
  notable.push(
    pairs.length > 0
      ? `${pairs.join(', ')}처럼 바로 이어지는 번호가 ${pairs.length}쌍 있었어요. 6개 중 이어진 번호가 하나라도 나올 확률은 약 53%로 생각보다 흔해요.`
      : '바로 이어지는 연속 번호는 없었어요. 연속 번호가 하나도 없을 확률은 약 47%예요.'
  );

  summary.push(notable[0]);
  details.push(...notable.slice(1));
  if (longest && longest.gap >= 2 && longest.gap < 15) {
    details.push(`6개 번호 중 가장 오랜만에 나온 번호는 ${longest.n}번으로, ${longest.gap}회 만이었어요.`);
  }

  // 구간 분포
  const ranges = [
    { label: '1~10번', c: nums.filter((n) => n <= 10).length },
    { label: '11~20번', c: nums.filter((n) => n >= 11 && n <= 20).length },
    { label: '21~30번', c: nums.filter((n) => n >= 21 && n <= 30).length },
    { label: '31~40번', c: nums.filter((n) => n >= 31 && n <= 40).length },
    { label: '41~45번', c: nums.filter((n) => n >= 41).length },
  ];
  const top = [...ranges].sort((a, b) => b.c - a.c)[0];
  const empty = ranges.filter((r) => r.c === 0).map((r) => r.label);
  details.push(
    `구간으로 보면 ${top.label} 구간에 ${top.c}개가 가장 많이 몰렸고, ` +
      (empty.length > 0 ? `${empty.join(', ')} 구간에는 번호가 하나도 없었어요.` : '모든 구간에 번호가 고르게 나왔어요.')
  );

  // 끝자리가 같은 번호
  const byLast = new Map<number, number[]>();
  for (const n of nums) byLast.set(n % 10, [...(byLast.get(n % 10) ?? []), n]);
  const sameLast = [...byLast.values()].filter((g) => g.length >= 2);
  if (sameLast.length > 0) {
    details.push(`끝자리가 같은 번호로는 ${sameLast.map((g) => g.join('·')).join(', ')}${iGa(sameLast[sameLast.length - 1].slice(-1)[0])} 함께 나왔어요.`);
  }

  // 홀짝 구성이 역대에 얼마나 있었는지
  details.push(
    `홀수 ${odd}개 구성은 이론상 약 ${ODD_SHARE[odd]}% 확률로 나오며, 1회부터 ${no}회까지 실제로는 ${sameOdd}번(${pct(sameOdd, upTo.length)}%) 나왔어요.`
  );

  // 합계가 이보다 높았던 회차 비율
  const higher = upTo.filter((d) => d.numbers.reduce((a, b) => a + b, 0) > sum).length;
  details.push(`1회부터 ${no}회까지 중에서 합계가 ${sum}보다 높았던 회차는 ${pct(higher, upTo.length)}%였어요.`);

  // 직전 100회 많이 나온 번호와 겹친 수
  if (past.length >= 30) {
    const hot = computeHotStats(past).hot.map((h) => h.num);
    const overlap = nums.filter((n) => hot.includes(n));
    const range = `직전 ${Math.min(100, past.length)}회`;
    details.push(
      overlap.length > 0
        ? `${range} 동안 많이 나온 번호 15개 중에서는 ${list(overlap)}(${overlap.length}개)이 포함됐어요.`
        : `${range} 동안 많이 나온 번호 15개와 겹치는 번호는 없었어요.`
    );
  }

  details.push('이 해설은 지난 결과를 정리한 것일 뿐이에요. 로또는 매번 완전히 무작위로 추첨되어 다음 회차 번호를 예측할 수는 없어요.');

  return { summary, details };
}
