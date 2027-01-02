import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchAllDraws } from '@/lib/supabaseData';
import { notifyTelegram } from '@/lib/socialCron';
import { buildFallback, buildNewsText, buildTodayResult, dateRef, isDate, isSaturday, kstDate, loadNews, newsItems } from '@/lib/dailyNews';
import { syncNewDraws } from '@/lib/drawSync';
import { loadAuth, publishCarousel, publishText, refreshIfNeeded, withTokenFallback } from '@/lib/threadsApi';
import { loadInstagramAuth, publishInstagramCarousel, publishInstagramImage, refreshInstagramIfNeeded } from '@/lib/instagramApi';
import { VideoNotReadyError } from '@/lib/videoWait';
import type { Platform } from '@/lib/socialPosts';

// 카드뉴스 "어제의 숫자"를 스레드·인스타에 올린다.
// 월~금: 낮 12시(KST)쯤. 카드가 아직 없거나 준비에 실패하면 14시에 다시 시도하고, 18시(?final=1)에는 로또 통계 카드라도 올린다.
// 토: 추첨(20:35)이 끝난 뒤 21시·22시·23시(?final=1)대. 오늘 당첨번호가 담긴 카드가 준비됐을 때만 올리고,
//     마지막까지 카드가 없으면 당첨번호 사진으로, 번호 자체가 없으면 이슈 카드만(지난주 번호 없이) 올린다.
// ?dry=1 : 올리지 않고 미리 보기 (이때만 &date=YYYY-MM-DD 가능)
export const maxDuration = 300;

const KIND = 'daily';
const START = '2026-12-29'; // 첫 게시일. 이전 날짜의 시험 자료는 올리지 않는다

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const params = new URL(request.url).searchParams;
  const dry = params.get('dry') === '1';
  const final = params.get('final') === '1';
  const asked = params.get('date');
  const date = dry && isDate(asked) ? asked : kstDate();
  const news = await loadNews(date);
  const platforms: Platform[] = ['threads', 'instagram'];

  if (dry) {
    const draws = await fetchAllDraws();
    return NextResponse.json({
      date,
      ready: !!news,
      items: news && newsItems(news),
      posts: platforms.map((p) => ({ platform: p, news: news && buildNewsText(news, p), fallback: buildFallback(draws, date, p) })),
    });
  }
  if (date < START) return NextResponse.json({ ok: true, waiting: START });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const saturday = isSaturday(date);
  if (saturday) {
    // 글에서 안내하는 사이트에도 오늘 번호가 보이도록 먼저 저장한다
    try {
      const { notes } = await syncNewDraws(supabase);
      if (notes.length > 0) console.warn('[daily-post]', notes.join(' | '));
    } catch (e) {
      console.warn('[daily-post] 번호 받기 실패:', e instanceof Error ? e.message : e);
    }
  }
  const complete = !!news && (!saturday || !!news.lotto.today); // 오늘 올릴 카드가 다 갖춰졌는지
  if (!complete && !final) {
    console.warn(`[daily-post] ${date} 카드가 아직 없어 다음 시도로 미뤄요.`);
    return NextResponse.json({ ok: true, waiting: date });
  }

  const ref = dateRef(date);

  const post = async (platform: Platform): Promise<{ result: string; note?: string; error?: string }> => {
    const { data, error: readErr } = await supabase
      .from('social_posts')
      .select('post_id')
      .eq('platform', platform)
      .eq('kind', KIND)
      .eq('ref', ref)
      .maybeSingle();
    if (readErr) return { result: 'error', error: `게시 기록 조회 실패: ${readErr.message}` };
    if (data) return { result: 'skipped' };

    const save = async (postId: string) => {
      const row = { platform, kind: KIND, ref, post_id: postId, posted_at: new Date().toISOString() };
      let saved = await supabase.from('social_posts').upsert(row);
      if (saved.error) saved = await supabase.from('social_posts').upsert(row);
      return saved.error ? `게시 기록 저장 실패 (중복 게시 주의): ${saved.error.message}` : undefined;
    };

    let note: string | undefined;
    // 카드뉴스로 올리되, 마지막 시도에서 준비가 안 되면 통계 카드로 대신한다.
    const withFallback = async (carousel: () => Promise<string>, plain: () => Promise<string>) => {
      if (!useNews) return plain();
      try {
        return await carousel();
      } catch (e) {
        if (!final || !(e instanceof VideoNotReadyError)) throw e;
        note = `카드뉴스 준비 실패로 ${result ? '당첨번호 사진' : '로또 통계 카드'}로 올렸어요: ${e.message}`;
        return plain();
      }
    };

    let useNews = !!news;
    let result: ReturnType<typeof buildTodayResult> = null;
    try {
      const draws = await fetchAllDraws();
      result = saturday ? buildTodayResult(draws, date, platform) : null;
      if (result && !complete) useNews = false;
      const fb = result ?? buildFallback(draws, date, platform);
      if (!useNews) note = result ? '카드뉴스가 준비되지 않아 오늘 당첨번호 사진으로 올렸어요.' : '오늘 이슈 카드가 없어 로또 통계 카드로 올렸어요.';
      else if (!complete) note = '오늘 당첨번호가 아직 나오지 않아 이슈 카드만 올렸어요.';
      let id: string;
      if (platform === 'threads') {
        let auth = await loadAuth(supabase);
        auth = await refreshIfNeeded(supabase, auth).catch(() => auth);
        id = await withTokenFallback(supabase, auth, (a) =>
          withFallback(
            () => publishCarousel(a, buildNewsText(news!, platform), newsItems(news!)),
            () => publishText(a, fb.text, fb.link)
          )
        );
      } else {
        let auth = await loadInstagramAuth(supabase);
        auth = await refreshInstagramIfNeeded(supabase, auth).catch(() => auth);
        id = await withFallback(
          () => publishInstagramCarousel(auth, newsItems(news!), buildNewsText(news!, platform)),
          () => publishInstagramImage(auth, fb.imageUrl, fb.text)
        );
      }
      return { result: id, note, error: await save(id) };
    } catch (e) {
      const message = e instanceof Error ? e.message : '게시 오류';
      if (e instanceof VideoNotReadyError) return { result: 'error', error: `${message}${final ? '' : ' (잠시 뒤 다시 시도해요)'}` };
      // 게시 단계의 오류는 실제로 올라갔을 수도 있어, 두 번 올라가지 않도록 오늘은 다시 시도하지 않는다.
      if (useNews) await save('unknown');
      return { result: 'error', error: `${message} (올라갔는지 확인해 주세요)` };
    }
  };

  const done = await Promise.all(platforms.map(async (p) => ({ platform: p, ...(await post(p)) })));
  const problems = done.flatMap((d) => [d.note, d.error].filter(Boolean).map((m) => `${d.platform}: ${m}`));
  if (problems.length > 0) {
    console.error('[daily-post]', problems.join(' | '));
    // Vercel 로그는 1시간쯤 뒤 사라지므로, 오류 문구를 social_health 표에도 남긴다 (다음 token-check가 덮어쓴다)
    for (const d of done) {
      if (!d.error) continue;
      await supabase
        .from('social_health')
        .upsert({ platform: d.platform, ok: false, detail: `게시 실패 ${date}: ${d.error}`.slice(0, 500), checked_at: new Date().toISOString() });
    }
    await notifyTelegram(`[로또 사이트] ${date} 카드뉴스 알림\n${problems.join('\n')}`);
  }
  return NextResponse.json({ ok: !done.some((d) => d.error), done }, { status: done.some((d) => d.error) ? 500 : 200 });
}
