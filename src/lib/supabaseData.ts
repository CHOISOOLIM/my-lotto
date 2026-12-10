import { createClient } from '@supabase/supabase-js';
import type { DrawRecord } from './lottoEngine';

// 브라우저용(읽기 전용) Supabase 클라이언트 — 모든 화면이 함께 사용
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Supabase는 한 번 요청에 최대 1,000행까지만 돌려주므로 나눠서 모두 가져온다.
const PAGE_SIZE = 1000;

// 역대 전체 당첨번호 (최신 회차가 맨 앞)
export async function fetchAllDraws(): Promise<DrawRecord[]> {
  const all: DrawRecord[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('lotto_draws')
      .select('draw_no, draw_date, numbers, bonus_no')
      .order('draw_no', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...(data as DrawRecord[]));
    if (data.length < PAGE_SIZE) break;
  }
  return all;
}

// 판매점 데이터가 저장된 회차 번호 목록 (최신순, 중복 제거)
export async function fetchStoreDrawNos(): Promise<number[]> {
  const seen = new Set<number>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('winning_stores')
      .select('draw_no')
      .order('draw_no', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const row of data) seen.add(row.draw_no as number);
    if (data.length < PAGE_SIZE) break;
  }
  return Array.from(seen).sort((a, b) => b - a);
}
