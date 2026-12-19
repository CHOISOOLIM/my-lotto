import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import type { DrawRecord } from '@/lib/lottoEngine';
import { buildThreadsPost } from '@/lib/threadsPost';
import { loadAuth, publishText, refreshIfNeeded, withTokenFallback } from '@/lib/threadsApi';

// 매주 금요일 17시(KST)쯤 Vercel 크론이 호출 → Threads에 이번 주 글을 올린다.
// ?dry=1 : 올리지 않고 글 내용만 미리 보기
// ?force=1 : 이번 회차에 이미 올렸어도 다시 올리기
export const maxDuration = 60;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchAllDraws(supabase: any): Promise<DrawRecord[]> {
  const all: DrawRecord[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('lotto_draws')
      .select('draw_no, draw_date, numbers, bonus_no')
      .order('draw_no', { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...(data as DrawRecord[]));
    if (data.length < 1000) break;
  }
  return all;
}

// 실패하면 문의함과 같은 텔레그램으로 알려 준다.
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

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  try {
    const draws = await fetchAllDraws(supabase);
    if (draws.length === 0) throw new Error('당첨번호 데이터가 없습니다.');
    const post = buildThreadsPost(draws);
    if (dry) return NextResponse.json({ ok: true, dry: true, length: post.text.length, ...post });

    let auth = await loadAuth(supabase);
    if (!force && auth.last_posted_draw === post.nextDrawNo) {
      return NextResponse.json({ ok: true, skipped: `${post.nextDrawNo}회 글은 이미 올렸어요.` });
    }

    // 60일 만료를 막기 위해 매주 토큰을 갱신 (실패해도 기존 토큰으로 계속 진행)
    let refreshNote = 'ok';
    try {
      auth = await refreshIfNeeded(supabase, auth);
    } catch (e) {
      refreshNote = e instanceof Error ? e.message : 'refresh failed';
      console.warn('[threads-post] 토큰 갱신 실패:', refreshNote);
    }

    const postId = await withTokenFallback(supabase, auth, (a) => publishText(a, post.text, post.link));
    await supabase
      .from('threads_auth')
      .update({ last_posted_draw: post.nextDrawNo, last_posted_at: new Date().toISOString(), last_post_id: postId })
      .eq('id', 1);

    return NextResponse.json({ ok: true, postId, nextDrawNo: post.nextDrawNo, refresh: refreshNote });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Threads 게시 중 오류';
    console.error('[threads-post] 실패:', message);
    if (!dry) await notifyTelegram(`[로또 사이트] Threads 자동 게시 실패: ${message}`);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
