import { NextResponse } from 'next/server';
import { fetchAllDraws } from '@/lib/supabaseData';
import { buildLottoCard, isDate, kstDate } from '@/lib/dailyNews';

// 카드뉴스 마지막 장(로또 통계)에 들어갈 내용. GitHub Actions가 읽어 간다 (공개 정보만).
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get('date');
  const draws = await fetchAllDraws();
  if (draws.length === 0) return NextResponse.json({ error: 'no data' }, { status: 404 });
  return NextResponse.json(buildLottoCard(draws, isDate(date) ? date : kstDate()), { headers: { 'Cache-Control': 'no-store' } });
}
