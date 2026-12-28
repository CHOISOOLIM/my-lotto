import { isDate, newsSourceUrl } from '@/lib/dailyNews';

// 인스타·스레드가 카드뉴스 영상과 사진을 가져가는 주소. GitHub에 보관된 파일을 알맞은 형식으로 전달한다.
export const maxDuration = 60;

async function serve(request: Request, method: 'GET' | 'HEAD') {
  const params = new URL(request.url).searchParams;
  const date = params.get('date');
  const file = params.get('f') ?? '';
  if (!isDate(date) || !/^(1\.mp4|[2-5]\.jpg)$/.test(file)) return new Response('bad request', { status: 400 });

  const range = request.headers.get('range');
  const src = await fetch(newsSourceUrl(date, file), { method, cache: 'no-store', headers: range ? { Range: range } : {} });
  if (!src.ok) return new Response('not found', { status: 404 });

  const headers = new Headers({ 'Content-Type': file.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg', 'Accept-Ranges': 'bytes' });
  for (const h of ['content-length', 'content-range']) {
    const v = src.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(method === 'HEAD' ? null : src.body, { status: src.status, headers });
}

export const GET = (request: Request) => serve(request, 'GET');
export const HEAD = (request: Request) => serve(request, 'HEAD');
