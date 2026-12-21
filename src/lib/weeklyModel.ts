import { analyzeCombination, evaluateGame, type DrawRecord } from './lottoEngine';

// 매주 추천 20게임 만들기 + 지난 회차로 가중치 다시 고르기(백테스트)
//
// 1) 번호마다 5가지 특징 점수를 낸다 (그 회차 "이전" 당첨번호만 사용)
// 2) 특징마다 가중치를 곱해 더한 값으로 번호별 비중을 만든다
// 3) 여러 가중치 조합을 최근 BACKTEST_WINDOW회에 시험해서, 실제 당첨번호에
//    가장 높은 비중을 줬던 조합을 고른다 → 매주 새 결과가 들어오면 다시 고른다
// 4) 고른 가중치로 조합 후보를 많이 만들고, 점수가 높은 20게임을 고른다
//
// ※ 로또는 매 회차 독립 추첨이라 어떤 조합도 1등 확률은 같다.
//    백테스트 점수는 "이 방식이 과거와 얼마나 비슷했나"를 보여 줄 뿐이다.

export const WEEKLY_GAMES = 20;
export const BACKTEST_WINDOW = 100;

export const FEATURES = ['long', 'recent100', 'recent20', 'gap', 'prev'] as const;
export type Feature = (typeof FEATURES)[number];
export type Weights = Record<Feature, number>;

export const FEATURE_LABEL: Record<Feature, string> = {
  long: '역대 전체에서 많이 나온 번호',
  recent100: '최근 100회에 많이 나온 번호',
  recent20: '최근 20회에 많이 나온 번호',
  gap: '오래 안 나온 번호',
  prev: '직전 회차에 나온 번호',
};

const GRID = [-0.3, -0.15, 0, 0.15, 0.3];
// 가중치가 클수록 아주 조금 손해를 줘서, 우연히 맞은 극단적인 조합보다 무난한 조합을 고르게 한다
const PENALTY = 0.02;

export interface WeeklyBacktest {
  window: number; // 시험한 회차 수
  from: number;
  to: number;
  tested: number; // 시험한 가중치 조합 수
  avgMatch: number; // 이 방식 20게임의 게임당 평균 맞힌 개수
  randomAvg: number; // 아무렇게나 고를 때 이론 평균 (36/45 = 0.8)
  best: number; // 시험 기간 중 한 게임 최고 맞힌 개수
  rank5plus: number; // 시험 기간 중 3개 이상 맞힌 게임 수 (전체 window×20게임 중)
  rank5random: number; // 같은 게임 수를 무작위로 샀을 때 3개 이상 기대 개수
}

export interface WeeklyPlan {
  drawNo: number; // 이 20게임이 겨냥하는 회차
  basedOn: number; // 마지막으로 반영한 회차
  weights: Weights;
  games: number[][];
  backtest: WeeklyBacktest;
}

export interface GameResult {
  matched: number;
  bonus: boolean;
  rank: number; // 0 = 낙첨
}

export interface WeeklyResult {
  games: GameResult[];
  best: number;
  rank5plus: number; // 3개 이상 맞힌 게임 수
  avgMatch: number;
}

// 시드가 같으면 항상 같은 결과가 나오는 난수 (같은 회차엔 누구에게나 같은 20게임)
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function zscore(values: number[]): number[] {
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length) || 1;
  return values.map((v) => (v - mean) / sd);
}

// asc: 오래된 회차 → 최신 회차 순. 앞에서 n개(= n회까지)만 보고 번호 1~45의 특징을 만든다.
export function featureMatrix(asc: DrawRecord[], n: number): number[][] {
  const long = new Array(46).fill(0);
  const r100 = new Array(46).fill(0);
  const r20 = new Array(46).fill(0);
  const lastSeen = new Array(46).fill(-1);
  for (let i = 0; i < n; i++) {
    for (const num of asc[i].numbers) {
      long[num]++;
      if (i >= n - 100) r100[num]++;
      if (i >= n - 20) r20[num]++;
      lastSeen[num] = i;
    }
  }
  const prev = new Set(n > 0 ? asc[n - 1].numbers : []);
  const nums = Array.from({ length: 45 }, (_, k) => k + 1);
  const cols = [
    zscore(nums.map((x) => long[x])),
    zscore(nums.map((x) => r100[x])),
    zscore(nums.map((x) => r20[x])),
    zscore(nums.map((x) => Math.min(lastSeen[x] < 0 ? 30 : n - 1 - lastSeen[x], 30))),
    zscore(nums.map((x) => (prev.has(x) ? 1 : 0))),
  ];
  // 행: 번호(0..44), 열: 특징
  return nums.map((_, k) => cols.map((c) => c[k]));
}

export function probabilities(feat: number[][], w: number[]): number[] {
  const raw = feat.map((f) => Math.exp(f.reduce((s, v, j) => s + v * w[j], 0)));
  const total = raw.reduce((s, v) => s + v, 0);
  return raw.map((v) => v / total);
}

export function allWeightSets(): number[][] {
  const out: number[][] = [];
  const rec = (cur: number[]) => {
    if (cur.length === FEATURES.length) {
      out.push(cur);
      return;
    }
    for (const g of GRID) rec([...cur, g]);
  };
  rec([]);
  return out;
}

function toWeights(w: number[]): Weights {
  return Object.fromEntries(FEATURES.map((f, i) => [f, w[i]])) as Weights;
}

// 번호 비중(p)으로 조합 후보를 많이 만든 뒤 점수 높은 순으로, 서로 너무 겹치지 않게 20게임을 고른다
export function pickGames(p: number[], seed: number, count = WEEKLY_GAMES): number[][] {
  const rand = mulberry32(seed);
  const logp = p.map((v) => Math.log(v));
  const seen = new Set<string>();
  const candidates: { combo: number[]; score: number }[] = [];
  for (let t = 0; t < 4000 && candidates.length < 1500; t++) {
    const left = p.map((v, k) => ({ num: k + 1, v }));
    const combo: number[] = [];
    while (combo.length < 6) {
      const total = left.reduce((s, x) => s + x.v, 0);
      let r = rand() * total;
      let idx = 0;
      for (; idx < left.length - 1; idx++) {
        r -= left[idx].v;
        if (r < 0) break;
      }
      combo.push(left[idx].num);
      left.splice(idx, 1);
    }
    combo.sort((a, b) => a - b);
    const key = combo.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const s = analyzeCombination(combo);
    // 역대 당첨번호에서 흔한 모양만 남긴다 (합계·홀짝·구간·연번)
    if (s.sum < 100 || s.sum > 175 || s.oddCount < 2 || s.oddCount > 4 || s.sectionCount < 3 || s.maxConsecutive > 2) {
      continue;
    }
    candidates.push({ combo, score: combo.reduce((acc, n) => acc + logp[n - 1], 0) });
  }
  candidates.sort((a, b) => b.score - a.score);

  const picked: number[][] = [];
  const used = new Array(46).fill(0);
  const tryPick = (maxOverlap: number, maxUse: number) => {
    for (const c of candidates) {
      if (picked.length >= count) return;
      if (picked.some((g) => g.join(',') === c.combo.join(','))) continue;
      if (c.combo.some((n) => used[n] >= maxUse)) continue;
      if (picked.some((g) => g.filter((n) => c.combo.includes(n)).length > maxOverlap)) continue;
      picked.push(c.combo);
      for (const n of c.combo) used[n]++;
    }
  };
  tryPick(2, 5); // 게임끼리 3개 이상 겹치지 않게, 한 번호는 최대 5게임
  tryPick(3, 7); // 모자라면 조건을 조금 풀어서 채운다
  tryPick(6, 20);
  return picked;
}

export function gradeGames(games: number[][], draw: DrawRecord): WeeklyResult {
  const results = games.map((g) => {
    const r = evaluateGame(g, draw);
    return { matched: r.matchedCount, bonus: r.bonusMatched, rank: r.rank };
  });
  return {
    games: results,
    best: Math.max(0, ...results.map((r) => r.matched)),
    rank5plus: results.filter((r) => r.matched >= 3).length,
    avgMatch: Math.round((results.reduce((s, r) => s + r.matched, 0) / Math.max(1, results.length)) * 100) / 100,
  };
}

// 시험 기간(feats[i] → 실제 당첨번호 winners[i])에 실제 번호에 가장 높은 비중을 줬던 가중치
export function chooseWeights(feats: number[][][], winners: number[][], sets = allWeightSets()): number[] {
  let bestW = sets[0];
  let bestScore = -Infinity;
  for (const w of sets) {
    let ll = 0;
    for (let i = 0; i < feats.length; i++) {
      const p = probabilities(feats[i], w);
      for (const num of winners[i]) ll += Math.log(p[num - 1]);
    }
    const score = ll / feats.length - PENALTY * w.reduce((s, v) => s + Math.abs(v), 0);
    if (score > bestScore) {
      bestScore = score;
      bestW = w;
    }
  }
  return bestW;
}

// 6개 중 3개 이상 맞을 이론 확률 (무작위 한 게임)
function chooseN(n: number, k: number) {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}
const P_3PLUS = [3, 4, 5, 6].reduce((s, m) => s + chooseN(6, m) * chooseN(39, 6 - m), 0) / chooseN(45, 6);

// draws: 최신 회차가 맨 앞이든 뒤든 상관없다. 마지막 회차 다음 회차의 20게임을 만든다.
export function buildWeeklyPlan(draws: DrawRecord[], window = BACKTEST_WINDOW): WeeklyPlan {
  const asc = [...draws].sort((a, b) => a.draw_no - b.draw_no);
  const N = asc.length;
  const W = Math.min(window, N - 101);
  const start = N - W;

  // 시험 기간 각 회차마다 "그 이전 회차까지"의 특징을 미리 계산
  const feats: number[][][] = [];
  for (let t = start; t < N; t++) feats.push(featureMatrix(asc, t));

  const sets = allWeightSets();
  const bestW = chooseWeights(feats, asc.slice(start).map((d) => d.numbers), sets);

  // 고른 가중치로 시험 기간 동안 매주 20게임을 샀다고 치고 채점
  let totalMatch = 0;
  let games = 0;
  let best = 0;
  let rank5plus = 0;
  for (let i = 0; i < W; i++) {
    const draw = asc[start + i];
    const g = pickGames(probabilities(feats[i], bestW), draw.draw_no);
    const r = gradeGames(g, draw);
    totalMatch += r.games.reduce((s, x) => s + x.matched, 0);
    games += g.length;
    best = Math.max(best, r.best);
    rank5plus += r.rank5plus;
  }

  const drawNo = asc[N - 1].draw_no + 1;
  const p = probabilities(featureMatrix(asc, N), bestW);
  return {
    drawNo,
    basedOn: asc[N - 1].draw_no,
    weights: toWeights(bestW),
    games: pickGames(p, drawNo),
    backtest: {
      window: W,
      from: asc[start].draw_no,
      to: asc[N - 1].draw_no,
      tested: sets.length,
      avgMatch: Math.round((totalMatch / Math.max(1, games)) * 100) / 100,
      randomAvg: 0.8,
      best,
      rank5plus,
      rank5random: Math.round(games * P_3PLUS * 10) / 10,
    },
  };
}
