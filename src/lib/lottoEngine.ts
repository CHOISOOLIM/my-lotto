export type TargetRank = 1 | 2 | 3 | 4 | 5;

export interface DrawRecord {
  draw_no: number;
  draw_date?: string;
  numbers: number[];
  bonus_no: number;
}

export interface GeneratedGame {
  numbers: number[];
  sum: number;
  oddCount: number;
  sectionCount: number;
}

export interface SimResult {
  rank: 1 | 2 | 3 | 4 | 5 | 0;
  matchedCount: number;
  bonusMatched: boolean;
  prize: number;
}

export const ESTIMATED_PRIZE: Record<0 | 1 | 2 | 3 | 4 | 5, number> = {
  0: 0,
  1: 2000000000,
  2: 55000000,
  3: 1500000,
  4: 50000,
  5: 5000,
};

export function analyzeCombination(sorted: number[]) {
  const sum = sorted.reduce((acc, cur) => acc + cur, 0);
  const oddCount = sorted.filter((n) => n % 2 === 1).length;

  const sections = new Set(sorted.map((n) => Math.floor((n - 1) / 10)));
  const sectionCount = sections.size;

  let maxConsecutive = 1;
  let curConsecutive = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      curConsecutive++;
      if (curConsecutive > maxConsecutive) maxConsecutive = curConsecutive;
    } else {
      curConsecutive = 1;
    }
  }

  const lastDigits = new Map<number, number>();
  let maxSameLastDigit = 0;
  for (const n of sorted) {
    const d = n % 10;
    const cnt = (lastDigits.get(d) || 0) + 1;
    lastDigits.set(d, cnt);
    if (cnt > maxSameLastDigit) maxSameLastDigit = cnt;
  }

  return {
    sum,
    oddCount,
    sectionCount,
    maxConsecutive,
    maxSameLastDigit,
  };
}

export function generateGamesFromHistory(
  pastDraws: DrawRecord[],
  targetRank: TargetRank,
  gameCount: number
): GeneratedGame[] {
  const baseWeight = new Map<number, number>();
  for (let i = 1; i <= 45; i++) baseWeight.set(i, 10);

  const sampleDraws = pastDraws.slice(0, 100);
  const recent15Set = new Set<number>();

  sampleDraws.forEach((row, idx) => {
    const recencyBoost = idx < 15 ? 3 : 1;
    row.numbers.forEach((n) => {
      if (idx < 15) recent15Set.add(n);
      baseWeight.set(n, (baseWeight.get(n) || 10) + recencyBoost);
    });
    if (targetRank === 2 && row.bonus_no) {
      baseWeight.set(row.bonus_no, (baseWeight.get(row.bonus_no) || 10) + 5);
    }
  });

  const workingWeight = new Map<number, number>();
  for (let i = 1; i <= 45; i++) {
    const raw = baseWeight.get(i) || 10;
    if (targetRank === 1) {
      const isCold = !recent15Set.has(i);
      workingWeight.set(i, isCold ? Math.round(raw * 0.9) + 6 : raw);
    } else if (targetRank === 2) {
      workingWeight.set(i, raw);
    } else if (targetRank === 3) {
      workingWeight.set(i, Math.min(raw, 45));
    } else {
      workingWeight.set(i, Math.min(raw, 35));
    }
  }

  const results: GeneratedGame[] = [];
  const usedSignatures = new Set<string>();

  for (let g = 0; g < gameCount; g++) {
    const pool: number[] = [];
    workingWeight.forEach((w, num) => {
      const tickets = Math.max(2, Math.round(w));
      for (let k = 0; k < tickets; k++) pool.push(num);
    });

    let chosenSorted: number[] = [];
    let chosenStats = { sum: 0, oddCount: 0, sectionCount: 0 };

    for (let attempt = 0; attempt < 80; attempt++) {
      const picked = new Set<number>();
      while (picked.size < 6) {
        const randNum = pool[Math.floor(Math.random() * pool.length)];
        picked.add(randNum);
      }

      const sorted = Array.from(picked).sort((a, b) => a - b);
      const sig = sorted.join(',');
      if (usedSignatures.has(sig)) continue;

      const stats = analyzeCombination(sorted);

      let pass = true;
      if (targetRank === 1) {
        pass =
          stats.sum >= 115 &&
          stats.sum <= 165 &&
          stats.oddCount >= 2 &&
          stats.oddCount <= 4 &&
          stats.sectionCount >= 4 &&
          stats.maxConsecutive <= 2 &&
          stats.maxSameLastDigit <= 2;
      } else if (targetRank === 2 || targetRank === 3) {
        pass =
          stats.sum >= 105 &&
          stats.sum <= 175 &&
          stats.sectionCount >= 3 &&
          stats.maxConsecutive <= 2;
      } else {
        pass = stats.maxConsecutive <= 2 && stats.maxSameLastDigit <= 3;
      }

      chosenSorted = sorted;
      chosenStats = stats;

      if (pass) break;
    }

    usedSignatures.add(chosenSorted.join(','));

    const decayFactor = targetRank >= 4 ? 0.45 : 0.75;
    for (const num of chosenSorted) {
      const cur = workingWeight.get(num) || 10;
      workingWeight.set(num, Math.max(2, cur * decayFactor));
    }

    results.push({
      numbers: chosenSorted,
      sum: chosenStats.sum,
      oddCount: chosenStats.oddCount,
      sectionCount: chosenStats.sectionCount,
    });
  }

  return results;
}

export function evaluateGame(
  gameNumbers: number[],
  actualDraw: DrawRecord
): SimResult {
  const winSet = new Set(actualDraw.numbers);
  let matchedCount = 0;
  for (const n of gameNumbers) {
    if (winSet.has(n)) matchedCount++;
  }
  const bonusMatched = gameNumbers.includes(actualDraw.bonus_no);

  let rank: 0 | 1 | 2 | 3 | 4 | 5 = 0;
  if (matchedCount === 6) rank = 1;
  else if (matchedCount === 5 && bonusMatched) rank = 2;
  else if (matchedCount === 5) rank = 3;
  else if (matchedCount === 4) rank = 4;
  else if (matchedCount === 3) rank = 5;

  return {
    rank,
    matchedCount,
    bonusMatched,
    prize: ESTIMATED_PRIZE[rank],
  };
}