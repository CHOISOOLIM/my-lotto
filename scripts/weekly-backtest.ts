// 매주 추천 20게임 방식 검증 (사이트에는 반영하지 않는 실험용 스크립트)
//
// 실행: npx tsx scripts/weekly-backtest.ts [시험할 회차 수=200] [all.json 경로]
//
// 공정하게 시험하려고 "그 주에 실제로 알 수 있었던 정보"만 쓴다:
//   각 회차 t마다 t 이전 100회로 가중치를 다시 고르고(=매주 학습), t 이전 번호로 20게임을 만든 뒤
//   t회 실제 당첨번호와 대조한다. 비교 대상은
//   B) 가중치 없이 모양 필터만 쓴 20게임,  C) 완전 무작위 20게임 (2,000번 반복해 분포 확인)
import { readFileSync } from 'node:fs';
import type { DrawRecord } from '../src/lib/lottoEngine';
import {
  BACKTEST_WINDOW,
  FEATURES,
  allWeightSets,
  featureMatrix,
  gradeGames,
  pickGames,
  probabilities,
} from '../src/lib/weeklyModel';

const PRIZE: Record<number, number> = { 1: 2_000_000_000, 2: 55_000_000, 3: 1_500_000, 4: 50_000, 5: 5_000, 0: 0 };
const PENALTY = 0.02;

async function loadDraws(path?: string): Promise<DrawRecord[]> {
  const raw = path
    ? JSON.parse(readFileSync(path, 'utf8'))
    : await (await fetch('https://raw.githubusercontent.com/smok95/lotto/main/results/all.json')).json();
  return (raw as { draw_no: number; numbers: number[]; bonus_no: number }[])
    .map((d) => ({ draw_no: d.draw_no, numbers: [...d.numbers].sort((a, b) => a - b), bonus_no: d.bonus_no }))
    .sort((a, b) => a.draw_no - b.draw_no);
}

interface Tally {
  games: number;
  matched: number;
  hit: Record<number, number>; // 맞힌 개수별 게임 수
  prize: number;
}
const newTally = (): Tally => ({ games: 0, matched: 0, hit: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }, prize: 0 });
function add(t: Tally, games: number[][], draw: DrawRecord) {
  const r = gradeGames(games, draw);
  for (const g of r.games) {
    t.games++;
    t.matched += g.matched;
    t.hit[g.matched]++;
    t.prize += PRIZE[g.rank];
  }
}

function randomGames(rand: () => number, n = 20): number[][] {
  const out: number[][] = [];
  while (out.length < n) {
    const s = new Set<number>();
    while (s.size < 6) s.add(1 + Math.floor(rand() * 45));
    out.push([...s].sort((a, b) => a - b));
  }
  return out;
}

async function main() {
  const K = Number(process.argv[2] || 200);
  const asc = await loadDraws(process.argv[3]);
  const N = asc.length;
  const first = N - K; // 시험 시작 인덱스
  const W = BACKTEST_WINDOW;

  // 번호 특징: featCache[n] = n회까지 본 특징 (n번째 인덱스 회차를 맞히는 데 사용)
  const featCache = new Map<number, number[][]>();
  for (let n = first - W; n < N; n++) featCache.set(n, featureMatrix(asc, n));

  // 가중치 조합별, 회차별 로그우도 미리 계산 → 매주 직전 100회 합으로 고른다
  const sets = allWeightSets();
  const ll: Float64Array[] = sets.map((w) => {
    const arr = new Float64Array(N);
    for (let n = first - W; n < N; n++) {
      const p = probabilities(featCache.get(n)!, w);
      arr[n] = asc[n].numbers.reduce((s, x) => s + Math.log(p[x - 1]), 0);
    }
    return arr;
  });

  const model = newTally();
  const filterOnly = newTally();
  const chosen = new Map<string, number>();
  const zero = FEATURES.map(() => 0);
  for (let t = first; t < N; t++) {
    let best = 0;
    let bestScore = -Infinity;
    for (let k = 0; k < sets.length; k++) {
      let s = 0;
      for (let n = t - W; n < t; n++) s += ll[k][n];
      s = s / W - PENALTY * sets[k].reduce((a, v) => a + Math.abs(v), 0);
      if (s > bestScore) {
        bestScore = s;
        best = k;
      }
    }
    const key = FEATURES.map((f, i) => `${f}:${sets[best][i]}`).join(' ');
    chosen.set(key, (chosen.get(key) ?? 0) + 1);
    const feat = featCache.get(t)!;
    add(model, pickGames(probabilities(feat, sets[best]), asc[t].draw_no), asc[t]);
    add(filterOnly, pickGames(probabilities(feat, zero), asc[t].draw_no), asc[t]);
  }

  // 무작위 20게임 2,000번 반복
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x80000000;
  };
  const TRIALS = 2000;
  const randomRuns: Tally[] = [];
  for (let r = 0; r < TRIALS; r++) {
    const tally = newTally();
    for (let t = first; t < N; t++) add(tally, randomGames(rand), asc[t]);
    randomRuns.push(tally);
  }
  const pctl = (f: (x: Tally) => number, v: number) =>
    Math.round((randomRuns.filter((x) => f(x) < v).length / TRIALS) * 100);
  const mean = (f: (x: Tally) => number) => randomRuns.reduce((s, x) => s + f(x), 0) / TRIALS;
  const three = (x: Tally) => x.hit[3] + x.hit[4] + x.hit[5] + x.hit[6];

  const show = (name: string, x: Tally) => ({
    name,
    게임수: x.games,
    평균맞힌개수: +(x.matched / x.games).toFixed(3),
    '3개이상(5등+)': three(x),
    '4개이상(4등+)': x.hit[4] + x.hit[5] + x.hit[6],
    '5개이상': x.hit[5] + x.hit[6],
    '6개(1등)': x.hit[6],
    구매액: x.games * 1000,
    당첨금: x.prize,
  });

  console.log(`시험 회차: ${asc[first].draw_no}~${asc[N - 1].draw_no}회 (${K}주 × 20게임)`);
  console.table([
    show('A) 학습한 20게임', model),
    show('B) 모양 필터만', filterOnly),
    {
      name: `C) 무작위 평균(${TRIALS}회)`,
      게임수: model.games,
      평균맞힌개수: +(mean((x) => x.matched) / model.games).toFixed(3),
      '3개이상(5등+)': +mean(three).toFixed(1),
      '4개이상(4등+)': +mean((x) => x.hit[4] + x.hit[5] + x.hit[6]).toFixed(2),
      '5개이상': +mean((x) => x.hit[5] + x.hit[6]).toFixed(3),
      '6개(1등)': +mean((x) => x.hit[6]).toFixed(4),
      구매액: model.games * 1000,
      당첨금: Math.round(mean((x) => x.prize)),
    },
  ]);
  console.log(`A가 무작위보다 나은 비율: 맞힌 개수 ${pctl((x) => x.matched, model.matched)}% · 3개 이상 ${pctl(three, three(model))}%`);
  console.log(`B가 무작위보다 나은 비율: 맞힌 개수 ${pctl((x) => x.matched, filterOnly.matched)}% · 3개 이상 ${pctl(three, three(filterOnly))}%`);
  console.log('매주 고른 가중치 (횟수):');
  for (const [k, v] of [...chosen].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${v}주  ${k}`);
}

main();
