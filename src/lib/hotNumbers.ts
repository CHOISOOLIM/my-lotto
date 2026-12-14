import type { DrawRecord } from './lottoEngine';

export const RECENT_COUNT = 100;
export const HOT_TOP_N = 15;

export interface HotNumber {
  num: number;
  count: number;
}

export interface HotStats {
  hot: HotNumber[]; // 많이 나온 순 상위 N개
  all: HotNumber[]; // 1~45번 전체 (번호 순)
  from?: number; // 집계 시작 회차
  to?: number; // 집계 마지막 회차
}

// 최근 N회 당첨번호 6개(보너스 제외) 기준 번호별 출현 횟수
export function computeHotStats(draws: DrawRecord[], recent = RECENT_COUNT, topN = HOT_TOP_N): HotStats {
  const sorted = [...draws].sort((a, b) => b.draw_no - a.draw_no).slice(0, recent);
  const counts = new Map<number, number>();
  for (let n = 1; n <= 45; n++) counts.set(n, 0);
  for (const d of sorted) {
    for (const n of d.numbers) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  const all = Array.from(counts, ([num, count]) => ({ num, count }));
  const hot = [...all]
    .filter((h) => h.count > 0)
    .sort((a, b) => b.count - a.count || a.num - b.num)
    .slice(0, topN);
  return { hot, all, from: sorted[sorted.length - 1]?.draw_no, to: sorted[0]?.draw_no };
}

// 많이 나온 번호들 안에서 6개 조합을 뽑는다 (많이 나온 번호일수록 조금 더 자주 뽑힘)
function pickOne(pool: HotNumber[]): number[] {
  const left = [...pool];
  const picked: number[] = [];
  while (picked.length < 6 && left.length > 0) {
    const total = left.reduce((s, h) => s + h.count, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (; idx < left.length - 1; idx++) {
      r -= left[idx].count;
      if (r < 0) break;
    }
    picked.push(left[idx].num);
    left.splice(idx, 1);
  }
  return picked.sort((a, b) => a - b);
}

export function pickHotCombos(pool: HotNumber[], games = 5): number[][] {
  const result: number[][] = [];
  const seen = new Set<string>();
  for (let tries = 0; result.length < games && tries < 200; tries++) {
    const combo = pickOne(pool);
    const key = combo.join(',');
    if (combo.length === 6 && !seen.has(key)) {
      seen.add(key);
      result.push(combo);
    }
  }
  return result;
}
