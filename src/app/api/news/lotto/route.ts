import { NextResponse } from 'next/server';
import { fetchAllDraws } from '@/lib/supabaseData';
import { findNewDraws } from '@/lib/drawSync';
import { buildLottoCard, isDate, isSaturday, kstDate } from '@/lib/dailyNews';

// 카드뉴스 마지막 장(로또 통계)에 들어갈 내용. GitHub Actions가 읽어 간다 (공개 정보만).
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get('date');
  const date = isDate(asked) ? asked : kstDate();
  const draws = await fetchAllDraws();
  if (draws.length === 0) return NextResponse.json({ error: 'no data' }, { status: 404 });
  // 토요일 추첨(20:35) 뒤, 사이트에 아직 저장되지 않은 오늘 번호를 바로 찾아본다 (여기서는 저장하지 않음)
  const drawn = Date.now() >= Date.parse(`${date}T20:35:00+09:00`);
  if (isSaturday(date) && date === kstDate() && drawn && draws[0].draw_date !== date) {
    const { rows } = await findNewDraws(draws[0].draw_no);
    draws.unshift(...rows.reverse());
  }
  return NextResponse.json(buildLottoCard(draws, date), { headers: { 'Cache-Control': 'no-store' } });
}
