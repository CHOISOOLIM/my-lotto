import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { fetchAllDraws } from '@/lib/supabaseData';
import { computeHotStats, RECENT_COUNT } from '@/lib/hotNumbers';
import { SITE_NAME } from '@/lib/site';

// 매주 SNS(인스타)에 올릴 번호 이미지 (1080x1350 JPEG). 인스타는 JPEG만 받는다.
// ?draw=1254 : 그 회차까지의 데이터로 그림 (없으면 최신 회차)

const W = 1080;
const H = 1350;

function ballBg(n: number): [string, string] {
  if (n <= 10) return ['#fbbf24', '#020617'];
  if (n <= 20) return ['#38bdf8', '#020617'];
  if (n <= 30) return ['#fb7185', '#ffffff'];
  if (n <= 40) return ['#94a3b8', '#020617'];
  return ['#34d399', '#020617'];
}

function Ball({ n, size }: { n: number; size: number }) {
  const [bg, fg] = ballBg(n);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        background: bg,
        color: fg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size * 0.42,
        fontWeight: 900,
      }}
    >
      {n}
    </div>
  );
}

// 필요한 글자만 담긴 한글 폰트를 구글 폰트에서 받아 온다 (ttf).
async function loadFont(text: string): Promise<ArrayBuffer> {
  const css = await (
    await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@900&text=${encodeURIComponent(text)}`)
  ).text();
  const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error('font not found');
  return (await fetch(url)).arrayBuffer();
}

export async function GET(request: Request) {
  const want = Number(new URL(request.url).searchParams.get('draw')) || Infinity;
  const all = (await fetchAllDraws()).filter((d) => d.draw_no <= want);
  if (all.length === 0) return new Response('no data', { status: 404 });
  const latest = all[0];
  const nums = [...latest.numbers].sort((a, b) => a - b);
  const hot = computeHotStats(all, RECENT_COUNT, 5).hot;

  const t = {
    top: `내일은 로또 ${latest.draw_no + 1}회 추첨`,
    last: `지난 ${latest.draw_no}회 당첨번호`,
    bonus: '보너스',
    hot: `최근 ${RECENT_COUNT}회 많이 나온 번호 TOP 5`,
    note: '재미로 보는 참고용 통계예요 · 번호마다 당첨 확률은 같아요',
    name: SITE_NAME,
  };
  const font = await loadFont(Object.values(t).join('') + '0123456789회·+');

  const png = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #1e293b 0%, #020617 100%)',
          color: '#f8fafc',
          fontFamily: 'NotoKR',
          padding: 60,
        }}
      >
        <div style={{ fontSize: 40, color: '#fbbf24', marginBottom: 70 }}>{t.top}</div>

        <div style={{ fontSize: 56, marginBottom: 40 }}>{t.last}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 110 }}>
          {nums.map((n) => (
            <Ball key={n} n={n} size={118} />
          ))}
          <div style={{ fontSize: 56, color: '#94a3b8', margin: '0 6px' }}>+</div>
          <Ball n={latest.bonus_no} size={118} />
        </div>

        <div style={{ fontSize: 50, marginBottom: 40 }}>{t.hot}</div>
        <div style={{ display: 'flex', gap: 34, marginBottom: 120 }}>
          {hot.map((h) => (
            <div key={h.num} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <Ball n={h.num} size={130} />
              <div style={{ fontSize: 36, color: '#cbd5e1' }}>{`${h.count}회`}</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 30, color: '#94a3b8', marginBottom: 18 }}>{t.note}</div>
        <div style={{ fontSize: 34, color: '#a5b4fc' }}>{t.name}</div>
      </div>
    ),
    { width: W, height: H, fonts: [{ name: 'NotoKR', data: font, weight: 900, style: 'normal' }] }
  );

  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' },
  });
}
