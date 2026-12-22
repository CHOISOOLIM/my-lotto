import { NextResponse } from 'next/server';
import { fetchAllDraws } from '@/lib/supabaseData';
import { buildReelData } from '@/lib/reelData';

// 홍보 영상을 만드는 GitHub Actions가 읽어 가는 최신 회차 문구·통계 (공개 정보만 담는다)
// ?draw=1254 : 그 회차까지의 데이터로 계산
export async function GET(request: Request) {
  const want = Number(new URL(request.url).searchParams.get('draw')) || Infinity;
  const all = (await fetchAllDraws()).filter((d) => d.draw_no <= want);
  if (all.length === 0) return NextResponse.json({ error: 'no data' }, { status: 404 });
  return NextResponse.json(buildReelData(all), { headers: { 'Cache-Control': 'no-store' } });
}
