import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 회차별 당첨번호 조회 (읽기 전용)
// 누구나 부를 수 있는 주소이므로 DB에는 쓰지 않는다.
// 새 회차 저장은 매주 자동 실행되는 /api/cron/update-lotto 가 담당한다.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const drwNo = Number(searchParams.get('drwNo'));

  if (!Number.isInteger(drwNo) || drwNo < 1) {
    return NextResponse.json({ error: '유효하지 않은 회차입니다.' }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: dbRow, error } = await supabase
    .from('lotto_draws')
    .select('draw_no, draw_date, numbers, bonus_no')
    .eq('draw_no', drwNo)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: '조회 중 오류가 발생했습니다.' }, { status: 500 });
  }

  if (!dbRow) {
    return NextResponse.json({ error: '해당 회차 데이터를 찾을 수 없습니다.' }, { status: 404 });
  }

  return NextResponse.json({
    drawNo: dbRow.draw_no,
    drawDate: dbRow.draw_date,
    numbers: dbRow.numbers,
    bonus: dbRow.bonus_no,
  });
}
