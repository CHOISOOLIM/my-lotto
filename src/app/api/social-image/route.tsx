import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { fetchAllDraws } from '@/lib/supabaseData';
import { computeHotStats, RECENT_COUNT } from '@/lib/hotNumbers';
import { SITE_NAME } from '@/lib/site';
import { buildDrawStory } from '@/lib/drawStory';
import { computeStats, statsTopicFor, type StatsTopic } from '@/lib/socialPosts';
import type { DrawRecord } from '@/lib/lottoEngine';

// 매주 SNS(인스타)에 올릴 번호 이미지 (1080x1350 JPEG). 인스타는 JPEG만 받는다.
// ?draw=1254 : 그 회차까지의 데이터로 그림 (없으면 최신 회차)
// ?type=weekly(기본, 금요일) | result(일요일 당첨번호) | stats(수요일 재미 통계, &topic=을 주면 그 주제로)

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

const NOTE = '재미로 보는 참고용 통계예요 · 번호마다 당첨 확률은 같아요';

function Frame({ children }: { children: React.ReactNode }) {
  return (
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
      {children}
      <div style={{ fontSize: 30, color: '#94a3b8', marginBottom: 18 }}>{NOTE}</div>
      <div style={{ fontSize: 34, color: '#a5b4fc' }}>{SITE_NAME}</div>
    </div>
  );
}

function Balls({ d, size }: { d: DrawRecord; size: number }) {
  const nums = [...d.numbers].sort((a, b) => a - b);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      {nums.map((n) => (
        <Ball key={n} n={n} size={size} />
      ))}
      <div style={{ fontSize: 56, color: '#94a3b8', margin: '0 6px' }}>+</div>
      <Ball n={d.bonus_no} size={size} />
    </div>
  );
}

function weekly(all: DrawRecord[]): { node: React.ReactElement; text: string } {
  const latest = all[0];
  const hot = computeHotStats(all, RECENT_COUNT, 5).hot;
  const t = {
    top: `내일은 로또 ${latest.draw_no + 1}회 추첨`,
    last: `지난 ${latest.draw_no}회 당첨번호`,
    hot: `최근 ${RECENT_COUNT}회 많이 나온 번호 TOP 5`,
  };
  const node = (
    <Frame>
      <div style={{ fontSize: 40, color: '#fbbf24', marginBottom: 70 }}>{t.top}</div>
      <div style={{ fontSize: 56, marginBottom: 40 }}>{t.last}</div>
      <div style={{ display: 'flex', marginBottom: 110 }}>
        <Balls d={latest} size={118} />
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
    </Frame>
  );
  return { node, text: Object.values(t).join('') };
}

function result(all: DrawRecord[]): { node: React.ReactElement; text: string } {
  const d = all[0];
  // 괄호 앞에서 줄이 끊기도록 띄어 쓴다 (예: 평균 (138))
  const story = (buildDrawStory(d, all).summary[0] ?? '').replace(/(\S)\(/g, '$1 (');
  const t = {
    top: d.draw_date ? `${d.draw_date.replaceAll('-', '.')} 추첨` : '이번 주 추첨 결과',
    title: `로또 ${d.draw_no}회 당첨번호`,
    bonus: '보너스',
  };
  const node = (
    <Frame>
      <div style={{ fontSize: 40, color: '#fbbf24', marginBottom: 40 }}>{t.top}</div>
      <div style={{ fontSize: 76, marginBottom: 80 }}>{t.title}</div>
      <div style={{ display: 'flex', marginBottom: 90 }}>
        <Balls d={d} size={110} />
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: 38,
          lineHeight: 1.5,
          color: '#e2e8f0',
          textAlign: 'center',
          maxWidth: 900,
          wordBreak: 'keep-all',
          justifyContent: 'center',
          marginBottom: 130,
        }}
      >
        {story}
      </div>
    </Frame>
  );
  return { node, text: Object.values(t).join('') + story };
}

function stats(all: DrawRecord[], topic?: StatsTopic): { node: React.ReactElement; text: string } {
  const s = computeStats(all, topic ?? statsTopicFor(all[0].draw_no + 1));
  const top = topic ? '오늘의 재미 통계' : '수요일 재미 통계';
  const node = (
    <Frame>
      <div style={{ fontSize: 40, color: '#fbbf24', marginBottom: 40 }}>{top}</div>
      <div style={{ fontSize: 64, marginBottom: 70 }}>{s.title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26, width: 820, marginBottom: 110 }}>
        {s.rows.map((r) => (
          <div
            key={r.label}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(148,163,184,0.12)',
              borderRadius: 28,
              padding: '22px 40px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 28, fontSize: 46 }}>
              {s.topic === 'cold' && r.ball ? <Ball n={r.ball} size={96} /> : null}
              {r.label}
            </div>
            <div style={{ fontSize: 46, color: '#fbbf24' }}>{r.value}</div>
          </div>
        ))}
      </div>
    </Frame>
  );
  return { node, text: top + s.title + s.rows.map((r) => r.label + r.value).join('') };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const want = Number(params.get('draw')) || Infinity;
  const type = params.get('type') ?? 'weekly';
  const topic = (['cold', 'oddEven', 'range'] as const).find((t) => t === params.get('topic'));
  const all = (await fetchAllDraws()).filter((d) => d.draw_no <= want);
  if (all.length === 0) return new Response('no data', { status: 404 });

  const { node, text } = type === 'result' ? result(all) : type === 'stats' ? stats(all, topic) : weekly(all);
  const font = await loadFont(text + NOTE + SITE_NAME + '0123456789회번·+.~:');

  const png = new ImageResponse(node, {
    width: W,
    height: H,
    fonts: [{ name: 'NotoKR', data: font, weight: 900, style: 'normal' }],
  });

  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' },
  });
}
