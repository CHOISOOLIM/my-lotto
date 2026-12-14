import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import LottoBall from '../../../components/LottoBall';
import { getAllDraws, getStoresForDraw } from '../../../lib/drawsServer';
import { SITE_NAME } from '../../../lib/site';
import { buildDrawStory } from '../../../lib/drawStory';
import type { DrawRecord } from '../../../lib/lottoEngine';

type Props = { params: Promise<{ no: string }> };

function formatDate(date?: string): string {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

function parseNo(raw: string): number | null {
  if (!/^\d{1,5}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 ? n : null;
}

async function findDraw(raw: string) {
  const no = parseNo(raw);
  if (!no) return null;
  let all: DrawRecord[] = [];
  try {
    all = await getAllDraws();
  } catch {
    return null;
  }
  const draw = all.find((d) => d.draw_no === no);
  if (!draw) return null;
  return { draw, all };
}

// 빌드할 때 모든 회차 페이지를 미리 만들어 둔다.
// 빌드 이후 추가된 회차는 첫 방문 때 만들어져 저장된다.
export async function generateStaticParams() {
  try {
    const all = await getAllDraws();
    if (all.length > 0) return all.map((d) => ({ no: String(d.draw_no) }));
  } catch {
    // 빌드 중 DB 연결 실패 시 방문할 때 페이지를 만든다
  }
  return [{ no: '1' }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { no } = await params;
  const found = await findDraw(no);
  if (!found) return { title: `로또 당첨번호 | ${SITE_NAME}` };
  const { draw } = found;
  const nums = draw.numbers.join(', ');
  const title = `로또 ${draw.draw_no}회 당첨번호 (${formatDate(draw.draw_date)}) ${nums} + 보너스 ${draw.bonus_no}`;
  const description = `로또 6/45 제${draw.draw_no}회(${formatDate(draw.draw_date)} 추첨) 1등 당첨번호는 ${nums}, 보너스 번호는 ${draw.bonus_no}입니다. 번호 합계·홀짝·구간 분석과 1·2등 당첨 판매점을 확인하세요.`;
  return {
    title,
    description,
    alternates: { canonical: `/draw/${draw.draw_no}` },
    openGraph: { title, description, url: `/draw/${draw.draw_no}`, type: 'article', locale: 'ko_KR' },
  };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-center">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm font-bold text-white mt-0.5">{value}</div>
    </div>
  );
}

async function DrawContent({ params }: Props) {
  const { no } = await params;
  const found = await findDraw(no);
  if (!found) notFound();
  const { draw, all } = found;
  const nums = draw.numbers;

  const sum = nums.reduce((a, b) => a + b, 0);
  const odd = nums.filter((n) => n % 2 === 1).length;
  const low = nums.filter((n) => n <= 22).length;
  const ranges = [
    { label: '1~10', count: nums.filter((n) => n <= 10).length },
    { label: '11~20', count: nums.filter((n) => n >= 11 && n <= 20).length },
    { label: '21~30', count: nums.filter((n) => n >= 21 && n <= 30).length },
    { label: '31~40', count: nums.filter((n) => n >= 31 && n <= 40).length },
    { label: '41~45', count: nums.filter((n) => n >= 41).length },
  ];
  const consecutive = nums.filter((n, i) => i > 0 && n - nums[i - 1] === 1).length;

  const prev = all.find((d) => d.draw_no === draw.draw_no - 1);
  const next = all.find((d) => d.draw_no === draw.draw_no + 1);

  // 이 회차까지(포함) 각 번호가 1등 번호로 나온 횟수
  const upTo = all.filter((d) => d.draw_no <= draw.draw_no);
  const freq = nums.map((n) => ({ n, count: upTo.filter((d) => d.numbers.includes(n)).length }));

  const story = buildDrawStory(draw, all);

  const stores = await getStoresForDraw(draw.draw_no);
  const firstStores = stores.filter((s) => s.rank === 1);
  const secondStores = stores.filter((s) => s.rank === 2);

  return (
    <article className="space-y-5">
      <header className="space-y-1">
        <Link href="/draw" className="text-xs text-amber-400 hover:underline">
          ← 회차별 당첨번호 전체 보기
        </Link>
        <h1 className="text-2xl font-extrabold text-white">로또 {draw.draw_no}회 당첨번호</h1>
        <p className="text-sm text-slate-400">{formatDate(draw.draw_date)} 추첨</p>
      </header>

      <section className="bg-slate-900/90 border border-amber-400/30 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {nums.map((n) => (
            <LottoBall key={n} num={n} />
          ))}
          <span className="text-slate-400 font-bold">+</span>
          <LottoBall num={draw.bonus_no} bonus />
        </div>
        <p className="text-sm text-slate-300 text-center">
          제{draw.draw_no}회 로또 1등 당첨번호는 <strong className="text-white">{nums.join(', ')}</strong>이고,
          2등을 가르는 보너스 번호는 <strong className="text-white">{draw.bonus_no}</strong>입니다.
        </p>
      </section>

      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-bold text-white">{draw.draw_no}회 번호 분석</h2>
        <div className="text-sm text-slate-300 leading-relaxed space-y-1">
          {story.summary.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </div>
        <details className="group text-sm text-slate-300">
          <summary className="cursor-pointer list-none text-xs text-amber-400 select-none">
            <span className="group-open:hidden">해설 더 보기 ▾</span>
            <span className="hidden group-open:inline">해설 접기 ▴</span>
          </summary>
          <div className="mt-2 space-y-1.5 leading-relaxed">
            {story.details.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </div>
        </details>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="번호 합계" value={String(sum)} />
          <Stat label="홀 : 짝" value={`${odd} : ${6 - odd}`} />
          <Stat label="저(1~22) : 고(23~45)" value={`${low} : ${6 - low}`} />
          <Stat label="연속 번호" value={consecutive > 0 ? `${consecutive}쌍` : '없음'} />
        </div>
        <div className="text-sm text-slate-300 space-y-1">
          <p>
            구간별 개수:{' '}
            {ranges.map((r) => `${r.label}번 ${r.count}개`).join(' · ')}
          </p>
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white">번호별 역대 출현 횟수 (1~{draw.draw_no}회 기준)</h3>
          <ul className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs text-slate-300">
            {freq.map((f) => (
              <li key={f.n} className="bg-slate-950/70 border border-slate-800 rounded-lg py-2">
                <div className="font-bold text-white">{f.n}번</div>
                <div>{f.count}회</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-bold text-white">{draw.draw_no}회 1·2등 당첨 판매점</h2>
        {stores.length === 0 ? (
          <p className="text-sm text-slate-400">이 회차의 판매점 정보는 아직 준비되지 않았습니다.</p>
        ) : (
          <>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-amber-300">1등 판매점 ({firstStores.length}곳)</h3>
              <ul className="text-sm text-slate-300 space-y-1">
                {firstStores.map((s, i) => (
                  <li key={i}>
                    <strong className="text-white">{s.store_name}</strong>
                    {s.method ? ` (${s.method})` : ''} · {s.address}
                  </li>
                ))}
              </ul>
            </div>
            {secondStores.length > 0 && (
              <p className="text-sm text-slate-400">
                2등 판매점은 {secondStores.length}곳입니다. 지역별 검색은{' '}
                <Link href="/" className="text-amber-400 underline">메인 화면의 판매점 조회</Link>에서 할 수 있어요.
              </p>
            )}
          </>
        )}
      </section>

      <section className="bg-indigo-950/40 border border-indigo-400/30 rounded-2xl p-5 text-center space-y-2">
        <p className="text-sm text-slate-200">다음 회차 번호가 고민된다면 역대 통계로 조합을 만들어 보세요.</p>
        <Link href="/" className="inline-block bg-amber-400 text-slate-950 font-bold text-sm rounded-xl px-4 py-2">
          번호 조합 만들기
        </Link>
      </section>

      <p className="text-center text-xs text-slate-500">
        <Link href="/guide" className="hover:text-slate-300 underline underline-offset-2">
          당첨 확률·당첨금 세금 등 로또 안내 글 보기
        </Link>
      </p>

      <nav className="flex justify-between text-sm">
        {prev ? (
          <Link href={`/draw/${prev.draw_no}`} className="text-amber-400 hover:underline">
            ← {prev.draw_no}회 당첨번호
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/draw/${next.draw_no}`} className="text-amber-400 hover:underline">
            {next.draw_no}회 당첨번호 →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}

export default function DrawPage({ params }: Props) {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Suspense fallback={<p className="text-sm text-slate-400">당첨번호를 불러오는 중입니다...</p>}>
          <DrawContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
