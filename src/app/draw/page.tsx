import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import LottoBall from '../../components/LottoBall';
import { getAllDraws } from '../../lib/drawsServer';
import { SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `로또 회차별 당첨번호 전체 조회 (1회~최신) | ${SITE_NAME}`,
  description: '로또 6/45 1회부터 최신 회차까지 모든 1등 당첨번호와 보너스 번호를 한눈에 확인하세요. 회차를 누르면 번호 분석과 당첨 판매점을 볼 수 있습니다.',
  alternates: { canonical: '/draw' },
};

async function DrawList() {
  let all: Awaited<ReturnType<typeof getAllDraws>> = [];
  try {
    all = await getAllDraws();
  } catch {
    return <p className="text-sm text-slate-400">당첨번호를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  return (
    <ul className="divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900/80">
      {all.map((d) => (
        <li key={d.draw_no}>
          <Link
            href={`/draw/${d.draw_no}`}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 hover:bg-slate-800/60"
          >
            <span className="text-sm font-bold text-white">
              {d.draw_no}회 <span className="text-xs font-normal text-slate-400">{d.draw_date}</span>
            </span>
            <span className="flex items-center gap-1">
              {d.numbers.map((n) => (
                <LottoBall key={n} num={n} size="sm" />
              ))}
              <span className="text-slate-500 text-xs px-0.5">+</span>
              <LottoBall num={d.bonus_no} size="sm" bonus />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function DrawIndexPage() {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-4">
        <Link href="/" className="text-xs text-amber-400 hover:underline">
          ← 로또 분석기로 돌아가기
        </Link>
        <h1 className="text-2xl font-extrabold text-white">로또 회차별 당첨번호</h1>
        <p className="text-sm text-slate-400">
          1회부터 최신 회차까지의 1등 당첨번호입니다. 회차를 누르면 번호 분석과 당첨 판매점을 볼 수 있어요.
        </p>
        <Suspense fallback={<p className="text-sm text-slate-400">불러오는 중...</p>}>
          <DrawList />
        </Suspense>
      </div>
    </main>
  );
}
