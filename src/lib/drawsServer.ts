import { cacheLife } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import type { DrawRecord } from './lottoEngine';

// 서버에서만 쓰는 읽기 전용 조회 함수 (결과는 1시간 단위로 캐시)
function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );
}

const PAGE_SIZE = 1000;

export interface StoreRow {
  draw_no: number;
  rank: 1 | 2;
  store_name: string;
  method: string | null;
  address: string;
}

// 역대 전체 당첨번호 (최신 회차가 맨 앞)
export async function getAllDraws(): Promise<DrawRecord[]> {
  'use cache';
  cacheLife('hours');
  const supabase = getClient();
  const all: DrawRecord[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('lotto_draws')
      .select('draw_no, draw_date, numbers, bonus_no')
      .order('draw_no', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...(data as DrawRecord[]));
    if (data.length < PAGE_SIZE) break;
  }
  return all;
}

// 특정 회차의 1·2등 당첨 판매점
export async function getStoresForDraw(drawNo: number): Promise<StoreRow[]> {
  'use cache';
  cacheLife('hours');
  const { data, error } = await getClient()
    .from('winning_stores')
    .select('draw_no, rank, store_name, method, address')
    .eq('draw_no', drawNo)
    .order('rank', { ascending: true })
    .order('id', { ascending: true });
  if (error) return [];
  return (data as StoreRow[]) || [];
}
