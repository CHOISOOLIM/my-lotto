import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import HotNumbers from '../../components/HotNumbers';
import HotComboPicker from '../../components/HotComboPicker';
import LottoBall from '../../components/LottoBall';
import { getAllDraws } from '../../lib/drawsServer';
import { computeHotStats, HOT_TOP_N, RECENT_COUNT } from '../../lib/hotNumbers';
import { SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `로또 최근 100회 많이 나온 번호 TOP ${HOT_TOP_N} & 추천 조합 | ${SITE_NAME}`,
  description: `로또 6/45 최근 ${RECENT_COUNT}회 1등 당첨번호에서 가장 많이 나온 번호 TOP ${HOT_TOP_N}와 1~45번 전체 출현 횟수를 확인하고, 그 번호들로 6개 추천 조합을 무료로 받아보세요.`,
  alternates: { canonical: '/hot-numbers' },
};

async function HotContent() {
  let stats;
  try {
    stats = computeHotStats(await getAllDraws());
  } catch {
    return <p className="text-sm text-slate-400">당첨번호를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>;
  }
  const { hot, all, from, to } = stats;

  return (
    <>
      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-white">🔥 많이 나온 번호 TOP {HOT_TOP_N}</h2>
          <p className="text-xs text-slate-300">
            {from && to ? `제 ${from}회 ~ 제 ${to}회 ` : ''}당첨번호 6개 기준 (보너스 번호 제외)
          </p>
        </div>
        <HotNumbers hot={hot} />
      </section>

      <HotComboPicker pool={hot} />

      <details className="bg-slate-900/80 border border-slate-800 rounded-2xl px-4 py-3 group">
        <summary className="text-sm font-bold text-slate-200 cursor-pointer list-none flex justify-between">
          <span>1~45번 전체 출현 횟수 보기</span>
          <span className="text-xs text-slate-400 group-open:hidden">펼치기 ▼</span>
          <span className="text-xs text-slate-400 hidden group-open:inline">접기 ▲</span>
        </summary>
        <ul className="grid grid-cols-5 sm:grid-cols-9 gap-x-1 gap-y-2.5 pt-3">
          {all.map((h) => (
            <li key={h.num} className="flex flex-col items-center gap-1">
              <LottoBall num={h.num} size="sm" />
              <span className="text-[10px] text-slate-300 leading-none">{h.count}번</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

export default function HotNumbersPage() {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-4">
        <Link href="/" className="text-xs text-amber-400 hover:underline">
          ← 로또 분석기로 돌아가기
        </Link>
        <h1 className="text-2xl font-extrabold text-white">로또 최근 100회 많이 나온 번호</h1>
        <p className="text-sm text-slate-400">
          최근 {RECENT_COUNT}회 동안 1등 당첨번호에 가장 자주 나온 번호들입니다. 아래 버튼을 누르면 이 번호들로 6개
          조합 5줄을 바로 뽑아 드려요.
        </p>
        <Suspense fallback={<p className="text-sm text-slate-400">불러오는 중...</p>}>
          <HotContent />
        </Suspense>
        <p className="text-[11px] text-slate-500">
          ※ 과거 통계일 뿐이며, 매 회차 추첨은 독립적이라 다음 당첨을 보장하지 않습니다.
        </p>
      </div>
    </main>
  );
}
