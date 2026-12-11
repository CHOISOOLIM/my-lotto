'use client';

import React, { useMemo } from 'react';
import { DrawRecord } from '../lib/lottoEngine';
import LottoBall from './LottoBall';

const RECENT_COUNT = 100;
const TOP_N = 10;

interface HotNumber {
  num: number;
  count: number;
}

export function computeHotNumbers(draws: DrawRecord[], recent = RECENT_COUNT, topN = TOP_N): HotNumber[] {
  const sorted = [...draws].sort((a, b) => b.draw_no - a.draw_no).slice(0, recent);
  const counts = new Map<number, number>();
  for (const d of sorted) {
    for (const n of d.numbers) counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  return Array.from(counts, ([num, count]) => ({ num, count }))
    .sort((a, b) => b.count - a.count || a.num - b.num)
    .slice(0, topN);
}

export default function HotNumbers({ draws }: { draws: DrawRecord[] }) {
  const recent = useMemo(
    () => [...draws].sort((a, b) => b.draw_no - a.draw_no).slice(0, RECENT_COUNT),
    [draws]
  );
  const hot = useMemo(() => computeHotNumbers(recent), [recent]);
  const maxCount = hot[0]?.count ?? 1;
  const from = recent[recent.length - 1]?.draw_no;
  const to = recent[0]?.draw_no;

  return (
    <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-white">🔥 최근 100회 많이 나온 번호 TOP 10</h2>
        <p className="text-xs text-slate-300">
          {from && to
            ? `제 ${from}회 ~ 제 ${to}회 당첨번호 6개 기준 (보너스 번호 제외)`
            : '당첨번호 6개 기준 (보너스 번호 제외)'}
        </p>
      </div>

      {hot.length === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">당첨 데이터를 불러오는 중입니다...</p>
      ) : (
        <ol className="space-y-2">
          {hot.map((h, idx) => (
            <li
              key={h.num}
              className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5"
            >
              <span className="w-8 shrink-0 whitespace-nowrap text-xs font-bold text-amber-300 text-right">{idx + 1}위</span>
              <LottoBall num={h.num} size="sm" />
              <div className="flex-1 h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full"
                  style={{ width: `${Math.round((h.count / maxCount) * 100)}%` }}
                />
              </div>
              <span className="w-12 text-right text-sm font-extrabold text-white">{h.count}번</span>
            </li>
          ))}
        </ol>
      )}

      <p className="text-[11px] text-slate-400">
        ※ 과거 통계일 뿐이며, 매 회차 추첨은 독립적이라 다음 당첨을 보장하지 않습니다.
      </p>
    </section>
  );
}
