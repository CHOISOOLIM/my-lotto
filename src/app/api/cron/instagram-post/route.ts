import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchAllDraws } from '@/lib/supabaseData';
import { buildThreadsPost } from '@/lib/threadsPost';
import { SITE_URL } from '@/lib/site';
import { loadInstagramAuth, publishInstagramImage, refreshInstagramIfNeeded } from '@/lib/instagramApi';

// 매주 금요일 17시(KST)쯤 Vercel 크론이 호출 → 인스타에 번호 이미지 + 글을 올린다.
// ?dry=1 : 올리지 않고 글·이미지 주소만 미리 보기 / ?force=1 : 이번 회차에 이미 올렸어도 다시 올리기
export const maxDuration = 60;

async function notifyTelegram(text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch {
    // 알림 실패는 무시
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const params = new URL(request.url).searchParams;
  const dry = params.get('dry') === '1';
  const force = params.get('force') === '1';

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  try {
    const draws = await fetchAllDraws();
    if (draws.length === 0) throw new Error('당첨번호 데이터가 없습니다.');
    const post = buildThreadsPost(draws, 'instagram');
    const imageUrl = `${SITE_URL}/api/social-image?draw=${post.nextDrawNo - 1}`;
    if (dry) return NextResponse.json({ ok: true, dry: true, imageUrl, ...post });

    let auth = await loadInstagramAuth(supabase);
    if (!force && auth.last_posted_draw === post.nextDrawNo) {
      return NextResponse.json({ ok: true, skipped: `${post.nextDrawNo}회 글은 이미 올렸어요.` });
    }

    let refreshNote = 'ok';
    try {
      auth = await refreshInstagramIfNeeded(supabase, auth);
    } catch (e) {
      refreshNote = e instanceof Error ? e.message : 'refresh failed';
    }

    const postId = await publishInstagramImage(auth, imageUrl, post.text);
    await supabase
      .from('instagram_auth')
      .update({ last_posted_draw: post.nextDrawNo, last_posted_at: new Date().toISOString(), last_post_id: postId })
      .eq('id', 1);

    return NextResponse.json({ ok: true, postId, nextDrawNo: post.nextDrawNo, refresh: refreshNote });
  } catch (err) {
    const message = err instanceof Error ? err.message : '인스타 게시 중 오류';
    console.error('[instagram-post] 실패:', message);
    await notifyTelegram(`[로또 사이트] 인스타 자동 게시 실패: ${message}`);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
