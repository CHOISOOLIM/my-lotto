import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchAllDraws } from '@/lib/supabaseData';
import { syncNewDraws } from '@/lib/drawSync';
import { notifyTelegram } from '@/lib/socialCron';
import { SITE_URL } from '@/lib/site';
import { loadAuth, publishCarousel, refreshIfNeeded, withTokenFallback } from '@/lib/threadsApi';
import { loadInstagramAuth, publishInstagramCarousel, refreshInstagramIfNeeded } from '@/lib/instagramApi';
import { VideoNotReadyError } from '@/lib/videoWait';
import type { Platform } from '@/lib/socialPosts';

// 1257회 당첨번호 특별 게시 (2027-01-03 새벽 한 번만). 게시가 끝나면 이 파일과 크론을 지운다.
// 일요일 영상(kind=result)과 기록을 따로 두어 서로 막지 않는다.
export const maxDuration = 300;

const KIND = 'special';
const DRAW = { no: 1257, date: '2027-01-02', numbers: [3, 6, 15, 25, 35, 42], bonus: 21 };
const UNTIL = Date.parse('2027-01-03T06:00:00+09:00');

function caption(platform: Platform) {
  return [
    `로또 ${DRAW.no}회 당첨번호 (1월 2일 토요일 추첨)`,
    '',
    `${DRAW.numbers.join(', ')} + 보너스 ${DRAW.bonus}`,
    '',
    '1등은 10명, 한 명당 31억 7,115만 원이에요 (세금 떼기 전).',
    '15번은 지난주에 이어 두 번 연속 나왔어요.',
    '',
    '몇 개 맞으셨어요? 댓글로 알려 주세요.',
    '',
    platform === 'instagram' ? '회차별 통계는 프로필 링크에 있어요.' : `회차별 통계 ${SITE_URL}/draw/${DRAW.no}`,
    '재미로 보는 통계예요. 번호마다 당첨 확률은 같아요.',
    platform === 'instagram' ? `#로또 #로또${DRAW.no}회 #로또당첨번호 #로또통계` : '#로또당첨번호',
  ].join('\n');
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (Date.now() > UNTIL) return NextResponse.json({ ok: true, closed: true });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const fail = async (platform: Platform, message: string) => {
    console.error('[special-post]', platform, message);
    await supabase
      .from('social_health')
      .upsert({ platform, ok: false, detail: `특별 게시 실패: ${message}`.slice(0, 500), checked_at: new Date().toISOString() });
    await notifyTelegram(`[로또 사이트] ${DRAW.no}회 특별 게시 실패\n${platform}: ${message}`);
    return { platform, error: message };
  };

  // 사이트가 직접 받은 번호와 카드의 번호가 같을 때만 올린다
  try {
    await syncNewDraws(supabase);
    const d = (await fetchAllDraws()).find((x) => x.draw_no === DRAW.no);
    const same =
      d && d.draw_date === DRAW.date && d.bonus_no === DRAW.bonus && [...d.numbers].sort((a, b) => a - b).join() === DRAW.numbers.join();
    if (!same) throw new Error(d ? '저장된 번호가 카드와 달라요.' : '사이트에 아직 번호가 없어요.');
  } catch (e) {
    return NextResponse.json(await fail('instagram', e instanceof Error ? e.message : '번호 확인 실패'), { status: 500 });
  }

  const items = [1, 2].map((n) => ({ type: 'image' as const, url: `${SITE_URL}/special/${DRAW.no}-${n}.jpg` }));
  const post = async (platform: Platform) => {
    // 먼저 자리를 맡아 두어(기본 키) 두 번 올라가지 않게 한다
    const row = { platform, kind: KIND, ref: DRAW.no, post_id: 'unknown', posted_at: new Date().toISOString() };
    const claim = await supabase.from('social_posts').insert(row);
    if (claim.error) return claim.error.code === '23505' ? { platform, skipped: true } : fail(platform, claim.error.message);
    try {
      let id: string;
      if (platform === 'threads') {
        let auth = await loadAuth(supabase);
        auth = await refreshIfNeeded(supabase, auth).catch(() => auth);
        id = await withTokenFallback(supabase, auth, (a) => publishCarousel(a, caption(platform), items));
      } else {
        let auth = await loadInstagramAuth(supabase);
        auth = await refreshInstagramIfNeeded(supabase, auth).catch(() => auth);
        id = await publishInstagramCarousel(auth, items, caption(platform));
      }
      await supabase.from('social_posts').upsert({ ...row, post_id: id, posted_at: new Date().toISOString() });
      return { platform, id };
    } catch (e) {
      // 게시 전 단계의 실패만 자리를 비워 다음 시도에 맡긴다
      if (e instanceof VideoNotReadyError) {
        await supabase.from('social_posts').delete().eq('platform', platform).eq('kind', KIND).eq('ref', DRAW.no).eq('post_id', 'unknown');
      }
      return fail(platform, e instanceof Error ? e.message : '게시 오류');
    }
  };
  const done = await Promise.all((['threads', 'instagram'] as Platform[]).map(post));
  return NextResponse.json({ done });
}
