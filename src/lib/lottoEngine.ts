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
  rank: 1 | 2 | 3 | 4 | 5 | 0; // 0은 낙첨
  matchedCount: number;
  bonusMatched: boolean;
  prize: number;
}

// 등수별 평균 당첨금 (고정 당첨금 + 1~3등 통계 평균치)
export const ESTIMATED_PRIZE: Record<0 | 1 | 2 | 3 | 4 | 5, number> = {
  0: 0,
  1: 2000000000, // 20억
  2: 55000000,   // 5,500만
  3: 1500000,    // 150만
  4: 50000,      // 5만
  5: 5000,       // 5천
};

// 번호 조합의 통계 지표(총합, 홀수 개수, 구간 분산도, 최대 연번, 끝수 중복) 계산
export function analyzeCombination(sorted: number[]) {
  const sum = sorted.reduce((acc, cur) => acc + cur, 0);
  const oddCount = sorted.filter((n) => n % 2 === 1).length;

  // 5개 구간(1-9, 10-19, 20-29, 30-39, 40-45) 분산 개수
  const sections = new Set(sorted.map((n) => Math.floor((n - 1) / 10)));
  const sectionCount = sections.size;

  // 최대 연속번호 길이 체크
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

  // 동일 끝수(일의 자리) 최대 중복 개수 체크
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

/**
 * 개선된 목표 등수별 번호 추출 엔진
 * - pastDraws: 반드시 "최신 회차 순(내림차순)"으로 정렬된 과거 데이터만 전달
 */
export function generateGamesFromHistory(
  pastDraws: DrawRecord[],
  targetRank: TargetRank,
  gameCount: number
): GeneratedGame[] {
  // 1. 기본 가중치 맵 초기화
  const baseWeight = new Map<number, number>();
  for (let i = 1; i <= 45; i++) baseWeight.set(i, 10);

  // 최근 100회차(또는 보유 데이터) 기반 출현 빈도 집계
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

  // 등수별 가중치 밸런싱 (극단적 쏠림 방지)
  const workingWeight = new Map<number, number>();
  for (let i = 1; i <= 45; i++) {
    const raw = baseWeight.get(i) || 10;
    if (targetRank === 1) {
      // 1등: 핫넘버와 최근 15회 미출현 이월수를 균형 있게 배합
      const isCold = !recent15Set.has(i);
      workingWeight.set(i, isCold ? Math.round(raw * 0.9) + 6 : raw);
    } else if (targetRank === 2) {
      workingWeight.set(i, raw);
    } else if (targetRank === 3) {
      // 3등: 상위 빈출 번호군 안정적 반영
      workingWeight.set(i, Math.min(raw, 45));
    } else {
      // 4·5등: 고른 커버리지를 위해 기본 가중치 편차 완화
      workingWeight.set(i, Math.min(raw, 35));
    }
  }

  const results: GeneratedGame[] = [];
  const usedSignatures = new Set<string>();

  for (let g = 0; g < gameCount; g++) {
    // 현재 게임용 가중치 풀 생성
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

      // 등수별 통계 필터 적용
      let pass = true;
      if (targetRank === 1) {
        // 1등 황금 구간: 합계 115~165, 홀짝 2:4~4:2, 최소 4개 구간 분산, 3연번 불가, 끝수 3중복 불가
        pass =
          stats.sum >= 115 &&
          stats.sum <= 165 &&
          stats.oddCount >= 2 &&
          stats.oddCount <= 4 &&
          stats.sectionCount >= 4 &&
          stats.maxConsecutive <= 2 &&
          stats.maxSameLastDigit <= 2;
      } else if (targetRank === 2 || targetRank === 3) {
        // 2·3등: 합계 105~175, 최소 3개 구간 분산, 3연번 불가
        pass =
          stats.sum >= 105 &&
          stats.sum <= 175 &&
          stats.sectionCount >= 3 &&
          stats.maxConsecutive <= 2;
      } else {
        // 4·5등: 극단적 쏠림(3연번, 동일 끝수 4개)만 제외
        pass = stats.maxConsecutive <= 2 && stats.maxSameLastDigit <= 3;
      }

      chosenSorted = sorted;
      chosenStats = stats;

      if (pass) break;
    }

    usedSignatures.add(chosenSorted.join(','));

    // ★ 핵심 개선: 게임 간 중복 감쇠(Coverage) 적용
    // 4·5등 전략은 뽑힌 번호의 다음 게임 가중치를 45%로 대폭 낮춰 전체 번호대 커버리지 극대화
    // 1~3등 전략도 75%로 완만하게 낮춰 동일 번호 과다 중복 방지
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

// 생성된 1게임과 실제 당첨번호 채점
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