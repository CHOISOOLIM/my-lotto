export type TargetRank = 1 | 2 | 3 | 4 | 5;
export type MonopolyGrade = 'S' | 'A' | 'B';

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
  monopolyGrade: MonopolyGrade;
  monopolyScore: number;
}

export interface GenerateOptions {
  fixedNumbers?: number[];
  excludedNumbers?: number[];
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

  // 독식 배당 지수 (Anti-Crowd Score, 100점 만점)
  // 32~45번(생일 외 구간) 포함 개수, 5의 배수 과다 방지, 단번대(1~10) 과밀 방지
  const highNumCount = sorted.filter((n) => n >= 32).length;
  const lowNumCount = sorted.filter((n) => n <= 10).length;
  const mult5Count = sorted.filter((n) => n % 5 === 0).length;

  let monopolyScore = 60;
  if (highNumCount >= 3) monopolyScore += 25;
  else if (highNumCount === 2) monopolyScore += 18;
  else if (highNumCount === 1) monopolyScore += 5;
  else monopolyScore -= 15;

  if (sectionCount >= 4) monopolyScore += 10;
  if (mult5Count >= 3) monopolyScore -= 20;
  if (lowNumCount >= 3) monopolyScore -= 15;
  if (maxConsecutive >= 3) monopolyScore -= 10;

  monopolyScore = Math.max(10, Math.min(100, monopolyScore));
  const monopolyGrade: MonopolyGrade =
    monopolyScore >= 82 ? 'S' : monopolyScore >= 65 ? 'A' : 'B';

  return {
    sum,
    oddCount,
    sectionCount,
    maxConsecutive,
    maxSameLastDigit,
    highNumCount,
    monopolyScore,
    monopolyGrade,
  };
}

export function generateGamesFromHistory(
  pastDraws: DrawRecord[],
  targetRank: TargetRank,
  gameCount: number,
  options?: GenerateOptions
): GeneratedGame[] {
  const fixed = Array.from(
    new Set((options?.fixedNumbers || []).filter((n) => n >= 1 && n <= 45))
  ).slice(0, 3);
  const excludedSet = new Set(
    (options?.excludedNumbers || []).filter(
      (n) => n >= 1 && n <= 45 && !fixed.includes(n)
    )
  );

  // 장기(전체 회차) + 단기(최근 20회차) 이중 통계 가중치 계산
  const longCount = new Map<number, number>();
  const shortCount = new Map<number, number>();
  const bonusCount = new Map<number, number>();
  const recent15Set = new Set<number>();
  // 번호별로 마지막으로 나온 뒤 몇 회차가 지났는지 (0 = 직전 회차에 나옴)
  const lastSeenGap = new Map<number, number>();

  for (let i = 1; i <= 45; i++) {
    longCount.set(i, 0);
    shortCount.set(i, 0);
    bonusCount.set(i, 0);
  }

  const totalLen = Math.max(1, pastDraws.length);
  const shortLen = Math.min(20, totalLen);

  pastDraws.forEach((row, idx) => {
    row.numbers.forEach((n) => {
      longCount.set(n, (longCount.get(n) || 0) + 1);
      if (idx < shortLen) {
        shortCount.set(n, (shortCount.get(n) || 0) + 1);
      }
      if (idx < 15) {
        recent15Set.add(n);
      }
      if (!lastSeenGap.has(n)) lastSeenGap.set(n, idx);
    });
    if (idx < 100 && row.bonus_no) {
      bonusCount.set(row.bonus_no, (bonusCount.get(row.bonus_no) || 0) + 1);
    }
  });

  const workingWeight = new Map<number, number>();
  for (let i = 1; i <= 45; i++) {
    if (excludedSet.has(i)) {
      workingWeight.set(i, 0);
      continue;
    }

    const longRate = (longCount.get(i) || 0) / totalLen;
    const shortRate = (shortCount.get(i) || 0) / shortLen;
    // 장기 60% + 단기 40% 정규화 점수
    let score = 10 + longRate * 90 * 0.6 + shortRate * 90 * 0.4;

    if (targetRank === 1) {
      // 1등: 미출현 이월수 소폭 보정 + 32~45 고번호 독식 배당 가점
      if (!recent15Set.has(i)) score += 4;
      if (i >= 32) score += 3;
    } else if (targetRank === 2) {
      score += (bonusCount.get(i) || 0) * 1.5;
    } else if (targetRank === 3) {
      score = Math.min(score, 40);
    } else if (targetRank === 4) {
      score = Math.min(score, 32);
    } else {
      // 5등 스타일: 최근에 오래 안 나온 번호일수록 가중치 (최대 30회까지 반영)
      const gap = Math.min(lastSeenGap.get(i) ?? 30, 30);
      score = 6 + gap * 2.2;
    }

    workingWeight.set(i, Math.max(2, score));
  }

  const results: GeneratedGame[] = [];
  const usedSignatures = new Set<string>();

  for (let g = 0; g < gameCount; g++) {
    const pool: number[] = [];
    workingWeight.forEach((w, num) => {
      if (w <= 0 || fixed.includes(num)) return;
      const tickets = Math.max(1, Math.round(w));
      for (let k = 0; k < tickets; k++) pool.push(num);
    });

    let chosenSorted: number[] = [];
    let chosenStats = analyzeCombination([1, 10, 20, 30, 40, 45]);

    for (let attempt = 0; attempt < 100; attempt++) {
      const picked = new Set<number>(fixed);
      let safety = 0;
      while (picked.size < 6 && safety < 200) {
        safety++;
        const randNum = pool[Math.floor(Math.random() * pool.length)];
        if (randNum) picked.add(randNum);
      }

      const sorted = Array.from(picked).sort((a, b) => a - b);
      if (sorted.length < 6) continue;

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
          stats.maxSameLastDigit <= 2 &&
          stats.highNumCount >= 2;
      } else if (targetRank === 2 || targetRank === 3) {
        pass =
          stats.sum >= 105 &&
          stats.sum <= 175 &&
          stats.sectionCount >= 3 &&
          stats.maxConsecutive <= 2;
      } else if (targetRank === 5) {
        pass = stats.maxConsecutive <= 2 && stats.sectionCount >= 3;
      } else {
        pass = stats.maxConsecutive <= 2 && stats.maxSameLastDigit <= 3;
      }

      chosenSorted = sorted;
      chosenStats = stats;

      if (pass) break;
    }

    usedSignatures.add(chosenSorted.join(','));

    const decayFactor = targetRank === 4 ? 0.45 : 0.72;
    for (const num of chosenSorted) {
      if (fixed.includes(num)) continue;
      const cur = workingWeight.get(num) || 10;
      workingWeight.set(num, Math.max(2, cur * decayFactor));
    }

    results.push({
      numbers: chosenSorted,
      sum: chosenStats.sum,
      oddCount: chosenStats.oddCount,
      sectionCount: chosenStats.sectionCount,
      monopolyGrade: chosenStats.monopolyGrade,
      monopolyScore: chosenStats.monopolyScore,
    });
  }

  return results;
}

export function generateRandomGames(gameCount: number): GeneratedGame[] {
  const results: GeneratedGame[] = [];
  for (let g = 0; g < gameCount; g++) {
    const picked = new Set<number>();
    while (picked.size < 6) {
      picked.add(Math.floor(Math.random() * 45) + 1);
    }
    const sorted = Array.from(picked).sort((a, b) => a - b);
    const stats = analyzeCombination(sorted);
    results.push({
      numbers: sorted,
      sum: stats.sum,
      oddCount: stats.oddCount,
      sectionCount: stats.sectionCount,
      monopolyGrade: stats.monopolyGrade,
      monopolyScore: stats.monopolyScore,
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