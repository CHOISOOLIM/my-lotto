import type { SupabaseClient } from '@supabase/supabase-js';
import { tokenHash } from './threadsApi';
import { VideoNotReadyError, waitForVideo } from './videoWait';

// 공식 Instagram API (Instagram 로그인 방식)
// https://developers.facebook.com/documentation/instagram-platform/content-publishing
// 토큰 종류에 따라 주소가 다르다.
//  - IG로 시작: Instagram 로그인 토큰 -> graph.instagram.com (60일, 매주 갱신)
//  - EAA로 시작: 통합 로그인/시스템 사용자 토큰 -> graph.facebook.com (만료 없음, 갱신 불필요)
const GRAPH = 'https://graph.instagram.com';
const FB_GRAPH = 'https://graph.facebook.com';
const VERSION = 'v26.0';
// @mylotto_kr 인스타 계정 id (앱 대시보드에 표시된 값). 환경변수로 바꿀 수 있다.
const DEFAULT_IG_USER_ID = '17841480779216583';

const isFbToken = (token: string) => token.startsWith('EAA');
const hostFor = (token: string) => (isFbToken(token) ? FB_GRAPH : GRAPH);
const DAY = 24 * 60 * 60 * 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

export interface InstagramAuthRow {
  access_token: string;
  refreshed_at: string;
  expires_at: string | null;
  ig_user_id: string | null;
  last_posted_draw: number | null;
}

async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, cache: 'no-store' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Instagram API: ${msg}`);
  }
  return json;
}

// 저장된 토큰을 읽는다. 처음이거나 Vercel 환경변수 INSTAGRAM_ACCESS_TOKEN을 새 토큰으로 바꿨으면 다시 저장한다.
export async function loadInstagramAuth(supabase: Db): Promise<InstagramAuthRow> {
  const { data, error } = await supabase
    .from('instagram_auth')
    .select('access_token, refreshed_at, expires_at, ig_user_id, last_posted_draw, seed_hash')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw new Error(`instagram_auth 조회 실패: ${error.message}`);
  const envToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (data && (!envToken || data.seed_hash === tokenHash(envToken))) return data as InstagramAuthRow;

  const token = envToken;
  if (!token) throw new Error('INSTAGRAM_ACCESS_TOKEN 환경변수가 없습니다.');
  let igUserId = process.env.INSTAGRAM_USER_ID || DEFAULT_IG_USER_ID;
  if (!isFbToken(token)) {
    const me = await call(`${GRAPH}/${VERSION}/me?${new URLSearchParams({ fields: 'user_id,username', access_token: token })}`);
    igUserId = String(me.user_id);
  }
  const row = {
    id: 1,
    access_token: token,
    refreshed_at: new Date().toISOString(),
    expires_at: null,
    ig_user_id: igUserId,
    last_posted_draw: data?.last_posted_draw ?? null,
    seed_hash: tokenHash(token),
  };
  const { error: insErr } = await supabase.from('instagram_auth').upsert(row);
  if (insErr) throw new Error(`instagram_auth 저장 실패: ${insErr.message}`);
  return row;
}

// 60일 만료를 막기 위해 매주 갱신 (발급 후 24시간이 지나야 갱신 가능)
export async function refreshInstagramIfNeeded(supabase: Db, auth: InstagramAuthRow): Promise<InstagramAuthRow> {
  if (isFbToken(auth.access_token)) return auth; // 시스템 사용자 토큰은 만료되지 않음
  if (Date.now() - new Date(auth.refreshed_at).getTime() < DAY) return auth;
  const q = new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: auth.access_token });
  const j = await call(`${GRAPH}/refresh_access_token?${q}`);
  const next = {
    ...auth,
    access_token: j.access_token as string,
    refreshed_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + Number(j.expires_in) * 1000).toISOString(),
  };
  const { error } = await supabase
    .from('instagram_auth')
    .update({ access_token: next.access_token, refreshed_at: next.refreshed_at, expires_at: next.expires_at })
    .eq('id', 1);
  if (error) throw new Error(`토큰 갱신 저장 실패: ${error.message}`);
  return next;
}

// 글을 올리지 않고 토큰이 살아 있는지만 확인한다.
export async function checkInstagramToken(auth: InstagramAuthRow): Promise<string> {
  const host = hostFor(auth.access_token);
  const j = await call(`${host}/${VERSION}/${auth.ig_user_id}?fields=username`, {
    headers: { Authorization: `Bearer ${auth.access_token}` },
  });
  return `@${j.username}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 이미지(공개 JPEG 주소) + 본문으로 피드 게시물을 올린다. 게시된 글 id를 돌려준다.
export async function publishInstagramImage(auth: InstagramAuthRow, imageUrl: string, caption: string): Promise<string> {
  const uid = auth.ig_user_id;
  if (!uid) throw new Error('인스타 계정 id가 없습니다.');
  const host = hostFor(auth.access_token);
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.access_token}` };
  const container = await call(`${host}/${VERSION}/${uid}/media`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ image_url: imageUrl, caption }),
  });
  const creationId = String(container.id);

  for (let i = 0; i < 8; i++) {
    await sleep(5000);
    const s = await call(`${host}/${VERSION}/${creationId}?fields=status_code`, { headers });
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`인스타 이미지 준비 실패: ${s.status_code}`);
  }

  const pub = await call(`${host}/${VERSION}/${uid}/media_publish`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ creation_id: creationId }),
  });
  return String(pub.id);
}

// 세로 영상(공개 mp4 주소)을 릴스로 올린다. 준비 단계에서 실패하면 VideoNotReadyError를 던진다 (아직 게시 전이라 사진으로 대신 올려도 안전).
export async function publishInstagramReel(
  auth: InstagramAuthRow,
  videoUrl: string,
  caption: string,
  coverMs: number
): Promise<string> {
  const uid = auth.ig_user_id;
  if (!uid) throw new Error('인스타 계정 id가 없습니다.');
  const host = hostFor(auth.access_token);
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.access_token}` };
  let creationId: string;
  try {
    const container = await call(`${host}/${VERSION}/${uid}/media`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: true, thumb_offset: coverMs }),
    });
    creationId = String(container.id);
    await waitForVideo(async () => {
      const s = await call(`${host}/${VERSION}/${creationId}?fields=status_code,status`, { headers });
      return { state: s.status_code, detail: s.status };
    });
  } catch (err) {
    throw new VideoNotReadyError(err instanceof Error ? err.message : '영상 준비 실패');
  }

  const pub = await call(`${host}/${VERSION}/${uid}/media_publish`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ creation_id: creationId }),
  });
  return String(pub.id);
}

export interface CarouselItem {
  type: 'image' | 'video';
  url: string; // 공개 주소 (사진은 JPEG만)
}

// 사진·영상 2~10개를 한 게시물로 묶어 올린다. 모두 첫 장의 비율로 잘리므로 크기를 맞춰 둬야 한다.
// 준비 단계에서 실패하면 VideoNotReadyError를 던진다 (아직 게시 전이라 다른 글로 대신 올려도 안전).
export async function publishInstagramCarousel(auth: InstagramAuthRow, items: CarouselItem[], caption: string): Promise<string> {
  const uid = auth.ig_user_id;
  if (!uid) throw new Error('인스타 계정 id가 없습니다.');
  const host = hostFor(auth.access_token);
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.access_token}` };
  const create = async (body: object) =>
    String((await call(`${host}/${VERSION}/${uid}/media`, { method: 'POST', headers, body: JSON.stringify(body) })).id);
  const ready = (id: string) =>
    waitForVideo(async () => {
      const s = await call(`${host}/${VERSION}/${id}?fields=status_code,status`, { headers });
      return { state: s.status_code, detail: s.status };
    });
  let creationId: string;
  try {
    const children = await Promise.all(
      items.map((it) =>
        create(
          it.type === 'video'
            ? { media_type: 'VIDEO', video_url: it.url, is_carousel_item: true }
            : { image_url: it.url, is_carousel_item: true }
        )
      )
    );
    await Promise.all(children.map(ready));
    creationId = await create({ media_type: 'CAROUSEL', children: children.join(','), caption });
    await ready(creationId);
  } catch (err) {
    throw new VideoNotReadyError(err instanceof Error ? err.message : '게시물 준비 실패');
  }

  const pub = await call(`${host}/${VERSION}/${uid}/media_publish`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ creation_id: creationId }),
  });
  return String(pub.id);
}
