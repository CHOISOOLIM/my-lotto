import { reelSourceUrl } from '@/lib/reelData';

// 인스타·스레드가 영상을 가져가는 주소. GitHub에 보관된 mp4를 video/mp4 형식으로 전달한다.
export const maxDuration = 60;

async function serve(request: Request, method: 'GET' | 'HEAD') {
  const draw = Number(new URL(request.url).searchParams.get('draw'));
  if (!Number.isInteger(draw) || draw < 1) return new Response('bad draw', { status: 400 });

  const range = request.headers.get('range');
  const src = await fetch(reelSourceUrl(draw), { method, cache: 'no-store', headers: range ? { Range: range } : {} });
  if (!src.ok) return new Response('not found', { status: 404 });

  const headers = new Headers({ 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' });
  for (const h of ['content-length', 'content-range']) {
    const v = src.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(method === 'HEAD' ? null : src.body, { status: src.status, headers });
}

export const GET = (request: Request) => serve(request, 'GET');
export const HEAD = (request: Request) => serve(request, 'HEAD');
