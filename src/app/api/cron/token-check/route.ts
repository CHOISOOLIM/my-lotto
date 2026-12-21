import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkThreadsToken, loadAuth, refreshIfNeeded } from '@/lib/threadsApi';
import { checkInstagramToken, loadInstagramAuth } from '@/lib/instagramApi';
import { notifyTelegram } from '@/lib/socialCron';

// 매일 오후 4시(KST)쯤: 글은 올리지 않고 스레드·인스타 토큰이 살아 있는지만 확인한다.
// 결과는 social_health 표에 남기고, 끊긴 토큰이 있으면 텔레그램으로 알린다.
// (비밀번호를 바꾸면 Meta가 토큰을 끊는 경우가 있어서, 게시일 전에 미리 알기 위함)
export const maxDuration = 30;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  const checks: Record<string, () => Promise<string>> = {
    threads: async () => {
      let auth = await loadAuth(supabase);
      try {
        auth = await refreshIfNeeded(supabase, auth); // 60일 만료를 막기 위한 갱신도 같이
      } catch {
        // 아래 확인에서 걸러진다
      }
      return checkThreadsToken(auth);
    },
    instagram: async () => checkInstagramToken(await loadInstagramAuth(supabase)),
  };

  const results: Record<string, { ok: boolean; detail: string }> = {};
  for (const [platform, check] of Object.entries(checks)) {
    try {
      results[platform] = { ok: true, detail: await check() };
    } catch (err) {
      results[platform] = { ok: false, detail: err instanceof Error ? err.message : '확인 실패' };
      console.error(`[token-check] ${platform}:`, results[platform].detail);
    }
    await supabase
      .from('social_health')
      .upsert({ platform, ok: results[platform].ok, detail: results[platform].detail, checked_at: new Date().toISOString() });
  }

  const bad = Object.entries(results).filter(([, r]) => !r.ok);
  if (bad.length > 0) {
    await notifyTelegram(
      `[로또 사이트] SNS 토큰 확인 실패 (새 토큰을 Vercel에 넣어야 해요)\n${bad.map(([p, r]) => `${p}: ${r.detail}`).join('\n')}`
    );
  }
  return NextResponse.json({ ok: bad.length === 0, results });
}
