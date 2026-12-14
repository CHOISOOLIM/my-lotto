import type { MonopolyGrade, TargetRank } from './lottoEngine';

// 목표 등수(스타일)별 설명 + 내 번호 보관함 저장 형식 — 홈과 결과 페이지가 함께 사용

export const STORAGE_KEY = 'my_lotto_saved_tickets_v3';

export interface SavedTicket {
  id: string;
  targetDrawNo: number;
  numbers: number[];
  rankLabel: string;
  monopolyGrade: MonopolyGrade;
}

export interface RankConfig {
  rank: TargetRank;
  title: string;
  badge: string;
  subtitle: string;
  detail: string;
  filterNote: string;
}

export const RANK_CONFIGS: Record<TargetRank, RankConfig> = {
  1: {
    rank: 1,
    title: '1등',
    badge: '덜 나눠 갖기',
    subtitle: '1등 스타일: 당첨되면 덜 나눠 갖는 조합',
    detail: '많은 사람이 고르는 생일 숫자(1~31)와 인기 패턴을 피하고 32~45번을 2개 이상 넣어요. 역대 통계(60%)와 최근 20회 흐름(40%)을 섞어 번호를 골라요.',
    filterNote: '필터: 합계 115~165 · 홀짝 2:4~4:2 · 4구간 분산 · 고번호 2개+ · 3연번 제외',
  },
  2: {
    rank: 2,
    title: '2등',
    badge: '보너스 번호 반영',
    subtitle: '2등 스타일: 보너스 번호 통계를 더한 조합',
    detail: '최근 100회 보너스 번호로 자주 나온 번호에 가중치를 더하고, 역대·최근 통계를 함께 반영해요.',
    filterNote: '필터: 합계 105~175 · 3구간 이상 분산 · 3연번 제외',
  },
  3: {
    rank: 3,
    title: '3등',
    badge: '균형형',
    subtitle: '3등 스타일: 한쪽으로 쏠리지 않는 균형 조합',
    detail: '자주 나온 번호만 몰리지 않도록 상한을 두고, 게임마다 번호가 조금씩 달라지게 해요.',
    filterNote: '필터: 3구간 이상 분산 · 동일 번호 과다 중복 억제',
  },
  4: {
    rank: 4,
    title: '4등',
    badge: '여러 게임용',
    subtitle: '4등 스타일: 여러 게임끼리 겹치지 않게',
    detail: '한 번 뽑힌 번호는 다음 게임에서 덜 나오게 해서, 여러 게임을 만들 때 번호가 넓게 퍼지게 해요.',
    filterNote: '필터: 게임 간 번호 겹침 최소화 커버리지 알고리즘 적용',
  },
  5: {
    rank: 5,
    title: '5등',
    badge: '오래 쉰 번호',
    subtitle: '5등 스타일: 최근에 안 나온 번호 위주',
    detail: '최근 회차에 오래 나오지 않은 번호일수록 더 자주 뽑히게 해요. 많이 나온 번호 위주인 다른 스타일과 반대 방식이에요.',
    filterNote: '필터: 3구간 이상 분산 · 3연번 제외',
  },
};

export function getBallColor(num: number): string {
  if (num <= 10) return 'bg-amber-400 text-slate-950';
  if (num <= 20) return 'bg-sky-400 text-slate-950';
  if (num <= 30) return 'bg-rose-400 text-white';
  if (num <= 40) return 'bg-slate-400 text-slate-950';
  return 'bg-emerald-400 text-slate-950';
}

export function getGradeBadgeStyle(grade: MonopolyGrade): string {
  if (grade === 'S') return 'bg-amber-400/20 text-amber-300 border-amber-400/40';
  if (grade === 'A') return 'bg-sky-400/20 text-sky-300 border-sky-400/40';
  return 'bg-slate-800 text-slate-400 border-slate-700';
}

export function loadSavedTickets(): SavedTicket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedTicket[]) : [];
  } catch {
    return [];
  }
}

export function storeSavedTickets(next: SavedTicket[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 30)));
  } catch {
    // ignore storage error
  }
}
