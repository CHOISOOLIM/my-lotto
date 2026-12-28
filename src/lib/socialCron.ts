import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchAllDraws } from './supabaseData';
import { syncNewDraws } from './drawSync';
import { SITE_URL } from './site';
import { buildResultPost, buildStatsPost, isFreshDraw, type Platform, type SocialKind } from './socialPosts';
import { loadAuth, publishText, publishVideo, refreshIfNeeded, withTokenFallback } from './threadsApi';
import { loadInstagramAuth, publishInstagramImage, publishInstagramReel, refreshInstagramIfNeeded } from './instagramApi';
import { hasReel, REEL_COVER_MS } from './reelData';
import { VideoNotReadyError } from './videoWait';

// 일요일(당첨번호)·수요일(재미 통계) 글을 스레드와 인스타에 함께 올린다.
// ?dry=1 : 올리지 않고 미리 보기 / ?force=1 : 이미 올렸어도 다시 / ?only=threads|instagram
// 일요일 글은 이번 회차 영상(reel/ 폴더, GitHub Actions가 새벽에 만듦)이 있으면 영상으로, 없으면 사진·글로 올린다.
// 일요일 글은 하루에 여러 번 시도한다. 영상이 아직이면 다음 시도로 미루고, 마지막 시도(?final=1)에서는 사진·글로라도 올린다.
// 중복 게시는 social_posts 표(플랫폼·종류·회차)로 막는다.

const LABEL: Record<SocialKind, string> = { result: '일요일 당첨번호', stats: '수요일 통계' };

export async function notifyTelegram(text: string) {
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

export async function runSocialPost(request: Request, kind: SocialKind) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const params = new URL(request.url).searchParams;
  const dry = params.get('dry') === '1';
  const force = params.get('force') === '1';
  const only = params.get('only');
  const willRetry = kind === 'result' && params.get('final') !== '1';
  const retryNote = willRetry ? '\n잠시 뒤 자동으로 다시 시도해요.' : '';
  const platforms: Platform[] = only === 'threads' || only === 'instagram' ? [only] : ['threads', 'instagram'];

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const build = kind === 'result' ? buildResultPost : buildStatsPost;

  let draws;
  try {
    draws = await fetchAllDraws();
    if (draws.length === 0) throw new Error('당첨번호 데이터가 없습니다.');
    // 이번 주 번호가 아직 없으면 게시 전에 한 번 더 받아 본다 (토요일 밤 업데이트를 놓친 경우 대비).
    if (!isFreshDraw(draws[0]) && !dry) {
      try {
        const { added, notes } = await syncNewDraws(supabase);
        if (notes.length > 0) console.warn(`[${kind}-post]`, notes.join(' | '));
        if (added.length > 0) draws = await fetchAllDraws();
      } catch (e) {
        console.warn(`[${kind}-post] 번호 다시 받기 실패:`, e instanceof Error ? e.message : e);
      }
    }
    if (kind === 'result' && !isFreshDraw(draws[0]) && !force) {
      throw new Error(`이번 주 당첨번호가 아직 저장되지 않았어요 (마지막 ${draws[0].draw_no}회). 번호 자동 업데이트를 확인해 주세요.`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : '데이터 오류';
    console.error(`[${kind}-post] 실패:`, message);
    if (!dry) await notifyTelegram(`[로또 사이트] ${LABEL[kind]} 자동 게시 실패: ${message}${retryNote}`);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }

  const videoUrl =
    kind === 'result' && (await hasReel(draws[0].draw_no)) ? `${SITE_URL}/api/reel/video?draw=${draws[0].draw_no}` : null;

  if (dry) {
    return NextResponse.json({
      ok: true,
      dry: true,
      videoUrl,
      posts: platforms.map((p) => {
        const post = build(draws, p);
        return { platform: p, length: post.text.length, imageUrl: `${SITE_URL}${post.imagePath}`, ...post };
      }),
    });
  }

  if (kind === 'result' && !videoUrl && willRetry && !force) {
    console.warn(`[${kind}-post] ${draws[0].draw_no}회 영상이 아직 없어 다음 시도로 미뤄요.`);
    return NextResponse.json({ ok: true, waiting: `${draws[0].draw_no}회 영상` });
  }

  const results: Record<string, unknown> = {};
  const errors: string[] = [];
  const notes: string[] = [];
  // 영상으로 올리되, 영상 준비에 실패하면 사진·글로 대신 올린다.
  const withVideo = async (platform: Platform, video: (url: string) => Promise<string>, plain: () => Promise<string>) => {
    if (!videoUrl) return plain();
    try {
      return await video(videoUrl);
    } catch (e) {
      if (!(e instanceof VideoNotReadyError)) throw e;
      notes.push(`${platform}: ${e.message}`);
      return plain();
    }
  };
  for (const platform of platforms) {
    const post = build(draws, platform);
    try {
      if (!force) {
        const { data } = await supabase
          .from('social_posts')
          .select('post_id')
          .eq('platform', platform)
          .eq('kind', kind)
          .eq('ref', post.ref)
          .maybeSingle();
        if (data) {
          results[platform] = `skipped: ${post.ref}회 글은 이미 올렸어요.`;
          continue;
        }
      }

      let postId: string;
      if (platform === 'threads') {
        let auth = await loadAuth(supabase);
        try {
          auth = await refreshIfNeeded(supabase, auth);
        } catch (e) {
          // 갱신 실패해도 기존 토큰으로 계속
          console.warn(`[${kind}-post] 스레드 토큰 갱신 실패:`, e instanceof Error ? e.message : e);
        }
        postId = await withTokenFallback(supabase, auth, (a) =>
          withVideo(
            platform,
            (url) => publishVideo(a, post.text, url),
            () => publishText(a, post.text, post.link)
          )
        );
      } else {
        let auth = await loadInstagramAuth(supabase);
        try {
          auth = await refreshInstagramIfNeeded(supabase, auth);
        } catch {
          // 갱신 실패해도 기존 토큰으로 계속
        }
        postId = await withVideo(
          platform,
          (url) => publishInstagramReel(auth, url, post.text, REEL_COVER_MS),
          () => publishInstagramImage(auth, `${SITE_URL}${post.imagePath}`, post.text)
        );
      }

      // 기록이 없으면 다음 시도 때 같은 글이 또 올라가므로, 저장에 실패하면 한 번 더 해 보고 알린다.
      const record = { platform, kind, ref: post.ref, post_id: postId, posted_at: new Date().toISOString() };
      let saved = await supabase.from('social_posts').upsert(record);
      if (saved.error) saved = await supabase.from('social_posts').upsert(record);
      if (saved.error) await notifyTelegram(`[로또 사이트] ${platform} 게시 기록 저장 실패 (중복 게시 주의): ${saved.error.message}`);
      results[platform] = postId;
      if (kind === 'result' && !videoUrl) notes.push(`${platform}: 이번 회차 영상이 없음`);
    } catch (err) {
      const message = err instanceof Error ? err.message : '게시 오류';
      errors.push(`${platform}: ${message}`);
      results[platform] = `error: ${message}`;
    }
  }

  if (notes.length > 0) {
    console.warn(`[${kind}-post] 영상 대신 사진·글로 게시:`, notes.join(' | '));
    await notifyTelegram(`[로또 사이트] ${LABEL[kind]}를 영상 대신 사진·글로 올렸어요\n${notes.join('\n')}`);
  }
  if (errors.length > 0) {
    console.error(`[${kind}-post] 실패:`, errors.join(' | '));
    await notifyTelegram(`[로또 사이트] ${LABEL[kind]} 자동 게시 실패\n${errors.join('\n')}${retryNote}`);
    return NextResponse.json({ ok: false, results }, { status: 500 });
  }
  return NextResponse.json({ ok: true, results });
}
