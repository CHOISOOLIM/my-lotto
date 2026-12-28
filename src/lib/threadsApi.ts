import { createHash } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { VideoNotReadyError, waitForVideo } from './videoWait';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

// 공식 Threads API (https://developers.facebook.com/documentation/threads)
const GRAPH = 'https://graph.threads.com';
const VERSION = 'v1.0';
const DAY = 24 * 60 * 60 * 1000;

export interface ThreadsAuthRow {
  access_token: string;
  refreshed_at: string;
  expires_at: string | null;
  threads_user_id: string | null;
  last_posted_draw: number | null;
}

async function call(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, cache: 'no-store' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Threads API: ${msg}`);
  }
  return json;
}

export const tokenHash = (t: string) => createHash('sha256').update(t).digest('hex');

// 저장된 토큰을 읽는다. 처음이거나, Vercel 환경변수 THREADS_ACCESS_TOKEN을 새 토큰으로 바꿨으면
// 그 토큰으로 다시 저장한다 (비밀번호 변경 등으로 토큰이 끊겼을 때 환경변수만 바꾸면 되도록).
export async function loadAuth(supabase: Db): Promise<ThreadsAuthRow> {
  const { data, error } = await supabase
    .from('threads_auth')
    .select('access_token, refreshed_at, expires_at, threads_user_id, last_posted_draw, seed_hash')
    .eq('id', 1)
    .maybeSingle();
  if (error) throw new Error(`threads_auth 조회 실패: ${error.message}`);
  const envToken = process.env.THREADS_ACCESS_TOKEN?.trim();
  if (data && (!envToken || data.seed_hash === tokenHash(envToken))) return data as ThreadsAuthRow;

  let token = envToken;
  if (!token) throw new Error('THREADS_ACCESS_TOKEN 환경변수가 없습니다.');
  const seedHash = tokenHash(token);

  // 앱 시크릿이 있으면 단기 토큰을 60일짜리 장기 토큰으로 바꿔 본다 (이미 장기 토큰이면 실패해도 무시).
  let expiresAt: string | null = null;
  const secret = process.env.THREADS_APP_SECRET;
  if (secret) {
    try {
      const q = new URLSearchParams({ grant_type: 'th_exchange_token', client_secret: secret, access_token: token });
      const j = await call(`${GRAPH}/access_token?${q}`);
      token = j.access_token as string;
      expiresAt = new Date(Date.now() + Number(j.expires_in) * 1000).toISOString();
    } catch {
      // 이미 장기 토큰
    }
  }

  const me = await call(`${GRAPH}/${VERSION}/me?${new URLSearchParams({ fields: 'id,username', access_token: token })}`);
  const row = {
    id: 1,
    access_token: token,
    refreshed_at: new Date().toISOString(),
    expires_at: expiresAt,
    threads_user_id: String(me.id),
    last_posted_draw: data?.last_posted_draw ?? null,
    seed_hash: seedHash,
  };
  const { error: insErr } = await supabase.from('threads_auth').upsert(row);
  if (insErr) throw new Error(`threads_auth 저장 실패: ${insErr.message}`);
  return row;
}

// 장기 토큰은 60일 뒤 만료되므로 매주 갱신해 둔다 (발급 후 24시간이 지나야 갱신 가능).
export async function refreshIfNeeded(supabase: Db, auth: ThreadsAuthRow): Promise<ThreadsAuthRow> {
  if (Date.now() - new Date(auth.refreshed_at).getTime() < DAY) return auth;
  const q = new URLSearchParams({ grant_type: 'th_refresh_token', access_token: auth.access_token });
  const j = await call(`${GRAPH}/refresh_access_token?${q}`);
  const next = {
    ...auth,
    access_token: j.access_token as string,
    refreshed_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + Number(j.expires_in) * 1000).toISOString(),
  };
  const { error } = await supabase
    .from('threads_auth')
    .update({ access_token: next.access_token, refreshed_at: next.refreshed_at, expires_at: next.expires_at })
    .eq('id', 1);
  if (error) throw new Error(`토큰 갱신 저장 실패: ${error.message}`);
  return next;
}

// 글을 올리지 않고 토큰이 살아 있는지만 확인한다.
export async function checkThreadsToken(auth: ThreadsAuthRow): Promise<string> {
  const me = await call(`${GRAPH}/${VERSION}/me?${new URLSearchParams({ fields: 'id,username', access_token: auth.access_token })}`);
  return `@${me.username}`;
}

async function userId(auth: ThreadsAuthRow): Promise<string> {
  if (auth.threads_user_id) return auth.threads_user_id;
  const me = await call(`${GRAPH}/${VERSION}/me?${new URLSearchParams({ fields: 'id', access_token: auth.access_token })}`);
  return String(me.id);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 글 상자(컨테이너)를 만들고, 준비되면 게시한다. 게시된 글 id를 돌려준다.
export async function publishText(auth: ThreadsAuthRow, text: string, link: string): Promise<string> {
  const uid = await userId(auth);
  const body = new URLSearchParams({ media_type: 'TEXT', text, link_attachment: link, access_token: auth.access_token });
  const container = await call(`${GRAPH}/${VERSION}/${uid}/threads`, { method: 'POST', body });
  const creationId = String(container.id);

  for (let i = 0; i < 10; i++) {
    await sleep(3000);
    const s = await call(
      `${GRAPH}/${VERSION}/${creationId}?${new URLSearchParams({ fields: 'status,error_message', access_token: auth.access_token })}`
    );
    if (s.status === 'FINISHED') break;
    if (s.status === 'ERROR' || s.status === 'EXPIRED') {
      throw new Error(`Threads 글 준비 실패: ${s.error_message || s.status}`);
    }
  }

  const pub = await call(`${GRAPH}/${VERSION}/${uid}/threads_publish`, {
    method: 'POST',
    body: new URLSearchParams({ creation_id: creationId, access_token: auth.access_token }),
  });
  return String(pub.id);
}

// 영상(공개 mp4 주소) + 본문을 올린다. 준비 단계에서 실패하면 VideoNotReadyError를 던진다.
// (영상 글에는 링크 카드를 붙일 수 없어서 링크는 본문에 들어 있어야 한다)
export async function publishVideo(auth: ThreadsAuthRow, text: string, videoUrl: string): Promise<string> {
  const uid = await userId(auth);
  let creationId: string;
  try {
    const body = new URLSearchParams({ media_type: 'VIDEO', video_url: videoUrl, text, access_token: auth.access_token });
    const container = await call(`${GRAPH}/${VERSION}/${uid}/threads`, { method: 'POST', body });
    creationId = String(container.id);
    await waitForVideo(async () => {
      const s = await call(
        `${GRAPH}/${VERSION}/${creationId}?${new URLSearchParams({ fields: 'status,error_message', access_token: auth.access_token })}`
      );
      return { state: s.status, detail: s.error_message };
    });
  } catch (err) {
    throw new VideoNotReadyError(err instanceof Error ? err.message : '영상 준비 실패');
  }

  const pub = await call(`${GRAPH}/${VERSION}/${uid}/threads_publish`, {
    method: 'POST',
    body: new URLSearchParams({ creation_id: creationId, access_token: auth.access_token }),
  });
  return String(pub.id);
}

// 사진·영상 2~20개를 한 글로 묶어 올린다. 준비 단계에서 실패하면 VideoNotReadyError를 던진다.
export async function publishCarousel(
  auth: ThreadsAuthRow,
  text: string,
  items: { type: 'image' | 'video'; url: string }[]
): Promise<string> {
  const uid = await userId(auth);
  const create = async (fields: Record<string, string>) =>
    String(
      (
        await call(`${GRAPH}/${VERSION}/${uid}/threads`, {
          method: 'POST',
          body: new URLSearchParams({ ...fields, access_token: auth.access_token }),
        })
      ).id
    );
  const ready = (id: string) =>
    waitForVideo(async () => {
      const s = await call(
        `${GRAPH}/${VERSION}/${id}?${new URLSearchParams({ fields: 'status,error_message', access_token: auth.access_token })}`
      );
      return { state: s.status, detail: s.error_message };
    });
  let creationId: string;
  try {
    const children = await Promise.all(
      items.map((it) =>
        create(
          it.type === 'video'
            ? { media_type: 'VIDEO', video_url: it.url, is_carousel_item: 'true' }
            : { media_type: 'IMAGE', image_url: it.url, is_carousel_item: 'true' }
        )
      )
    );
    await Promise.all(children.map(ready));
    creationId = await create({ media_type: 'CAROUSEL', children: children.join(','), text });
    await ready(creationId);
  } catch (err) {
    throw new VideoNotReadyError(err instanceof Error ? err.message : '게시물 준비 실패');
  }

  const pub = await call(`${GRAPH}/${VERSION}/${uid}/threads_publish`, {
    method: 'POST',
    body: new URLSearchParams({ creation_id: creationId, access_token: auth.access_token }),
  });
  return String(pub.id);
}

// 저장된 토큰으로 실패하면, Vercel 환경변수 THREADS_ACCESS_TOKEN에 새 토큰이 들어 있는지 보고
// 다르면 그 토큰으로 바꿔 저장한 뒤 한 번 더 시도한다.
// (토큰이 만료됐을 때 Vercel에 새 토큰만 넣고 다시 배포하면 자동 게시가 되살아나게 하기 위함)
export async function withTokenFallback<T>(
  supabase: Db,
  auth: ThreadsAuthRow,
  run: (auth: ThreadsAuthRow) => Promise<T>
): Promise<T> {
  try {
    return await run(auth);
  } catch (firstErr) {
    const envToken = process.env.THREADS_ACCESS_TOKEN?.trim();
    if (!envToken || envToken === auth.access_token) throw firstErr;

    const me = await call(`${GRAPH}/${VERSION}/me?${new URLSearchParams({ fields: 'id', access_token: envToken })}`).catch(
      () => null
    );
    if (!me?.id) throw firstErr;

    const next: ThreadsAuthRow = {
      ...auth,
      access_token: envToken,
      refreshed_at: new Date().toISOString(),
      expires_at: null,
      threads_user_id: String(me.id),
    };
    const { error } = await supabase
      .from('threads_auth')
      .update({
        access_token: next.access_token,
        refreshed_at: next.refreshed_at,
        expires_at: null,
        threads_user_id: next.threads_user_id,
      })
      .eq('id', 1);
    if (error) console.warn('[threads] 새 토큰 저장 실패:', error.message);
    console.warn('[threads] 저장된 토큰이 안 돼서 Vercel 환경변수의 새 토큰으로 바꿨어요.');
    return run(next);
  }
}
