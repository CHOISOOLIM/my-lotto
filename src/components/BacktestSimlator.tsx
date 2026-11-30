'use client';

import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  TargetRank,
  DrawRecord,
  generateGamesFromHistory,
  evaluateGame,
} from '@/lib/lottoEngine';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface HitDetail {
  drawNo: number;
  drawDate: string;
  rank: 1 | 2 | 3 | 4 | 5;
  gameNumbers: number[];
  actualNumbers: number[];
  bonusNo: number;
  prize: number;
}

interface BacktestSummary {
  testedDraws: number;
  gamesPerDraw: number;
  totalGames: number;
  totalSpent: number;
  totalPrize: number;
  roi: number;
  rankCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  hits: HitDetail[];
}

function getBallColor(num: number): string {
  if (num <= 10) return 'bg-amber-400 text-slate-950';
  if (num <= 20) return 'bg-sky-400 text-slate-950';
  if (num <= 30) return 'bg-rose-400 text-white';
  if (num <= 40) return 'bg-slate-400 text-slate-950';
  return 'bg-emerald-400 text-slate-950';
}

export default function BacktestSimulator() {
  const [targetRank, setTargetRank] = useState<TargetRank>(5);
  const [drawSpan, setDrawSpan] = useState<number>(20);
  const [gamesPerDraw, setGamesPerDraw] = useState<number>(10);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [summary, setSummary] = useState<BacktestSummary | null>(null);

  async function runBacktest() {
    setIsRunning(true);
    try {
      // 검증 대상 회차(drawSpan) + 직전 100회차 통계용 데이터 함께 조회
      const fetchLimit = drawSpan + 105;
      const { data, error } = await supabase
        .from('lotto_draws')
        .select('draw_no, draw_date, numbers, bonus_no')
        .order('draw_no', { ascending: false })
        .limit(fetchLimit);

      if (error || !data || data.length < drawSpan + 10) {
        alert('시뮬레이션을 위한 과거 당첨 데이터가 부족합니다.');
        return;
      }

      const allDraws = data as DrawRecord[];
      const rankCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      };
      const hits: HitDetail[] = [];
      let totalPrize = 0;

      // 최근 drawSpan개 회차를 순회하며 "해당 회차 이전 데이터만"으로 번호 생성 후 채점
      for (let i = 0; i < drawSpan; i++) {
        const targetDraw = allDraws[i];
        const strictlyPastDraws = allDraws.slice(i + 1); // 미래 참조 차단

        const generated = generateGamesFromHistory(
          strictlyPastDraws,
          targetRank,
          gamesPerDraw
        );

        for (const game of generated) {
          const evalRes = evaluateGame(game.numbers, targetDraw);
          if (evalRes.rank > 0) {
            const r = evalRes.rank as 1 | 2 | 3 | 4 | 5;
            rankCounts[r]++;
            totalPrize += evalRes.prize;
            hits.push({
              drawNo: targetDraw.draw_no,
              drawDate: targetDraw.draw_date || '',
              rank: r,
              gameNumbers: game.numbers,
              actualNumbers: targetDraw.numbers,
              bonusNo: targetDraw.bonus_no,
              prize: evalRes.prize,
            });
          }
        }
      }

      const totalGames = drawSpan * gamesPerDraw;
      const totalSpent = totalGames * 1000;
      const roi = totalSpent > 0 ? (totalPrize / totalSpent) * 100 : 0;

      // 높은 등수(1등 -> 5등), 최신 회차 순으로 당첨 내역 정렬
      hits.sort((a, b) => a.rank - b.rank || b.drawNo - a.drawNo);

      setSummary({
        testedDraws: drawSpan,
        gamesPerDraw,
        totalGames,
        totalSpent,
        totalPrize,
        roi,
        rankCounts,
        hits,
      });
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span>2. 과거 회차 모의 당첨률 시뮬레이터</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
              백테스트 검증
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            실제 구매 전, 과거 회차 데이터를 기준으로 알고리즘의 당첨 횟수와 회수율을 검증합니다.
          </p>
        </div>
      </div>

      {/* 시뮬레이션 조건 설정 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">
            검증할 알고리즘 전략
          </label>
          <select
            value={targetRank}
            onChange={(e) => setTargetRank(Number(e.target.value) as TargetRank)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none"
          >
            <option value={1}>1등 전략 (황금구간·분산)</option>
            <option value={2}>2등 전략 (보너스 집중)</option>
            <option value={3}>3등 전략 (빈출 밸런스)</option>
            <option value={4}>4등 전략 (중복 감쇠 커버)</option>
            <option value={5}>5등 전략 (최대 커버리지)</option>
          </select>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">
            검증 기간 (최근 회차 수)
          </label>
          <select
            value={drawSpan}
            onChange={(e) => setDrawSpan(Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none"
          >
            <option value={10}>최근 10주 (10개 회차)</option>
            <option value={20}>최근 20주 (20개 회차)</option>
            <option value={30}>최근 30주 (30개 회차)</option>
            <option value={50}>최근 50주 (50개 회차)</option>
          </select>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">
            매주 모의 구매 게임 수
          </label>
          <select
            value={gamesPerDraw}
            onChange={(e) => setGamesPerDraw(Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none"
          >
            <option value={5}>매주 5게임 (5,000원)</option>
            <option value={10}>매주 10게임 (10,000원)</option>
            <option value={20}>매주 20게임 (20,000원)</option>
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={runBacktest}
        disabled={isRunning}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow-lg shadow-indigo-600/25 transition"
      >
        {isRunning
          ? `최근 ${drawSpan}회차(${drawSpan * gamesPerDraw}게임) 모의 추첨 대조 중...`
          : `최근 ${drawSpan}회차 × 매주 ${gamesPerDraw}게임 모의실험 실행하기`}
      </button>

      {/* 시뮬레이션 결과 대시보드 */}
      {summary && (
        <div className="space-y-3 pt-2 border-t border-slate-800">
          {/* 핵심 요약 카드 3종 */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">총 모의 투자금</div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-200 mt-0.5">
                {summary.totalSpent.toLocaleString()}원
              </div>
              <div className="text-[10px] text-slate-500">
                총 {summary.totalGames}게임
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">누적 모의 당첨금</div>
              <div className="text-xs sm:text-sm font-extrabold text-amber-400 mt-0.5">
                {summary.totalPrize.toLocaleString()}원
              </div>
              <div className="text-[10px] text-slate-500">
                총 {summary.hits.length}게임 당첨
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[10px] text-slate-400">원금 회수율 (ROI)</div>
              <div
                className={`text-xs sm:text-sm font-extrabold mt-0.5 ${
                  summary.roi >= 100
                    ? 'text-emerald-400'
                    : summary.roi >= 30
                    ? 'text-sky-400'
                    : 'text-rose-400'
                }`}
              >
                {summary.roi.toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500">
                일반 무작위 평균 ~24%
              </div>
            </div>
          </div>

          {/* 등수별 당첨 횟수 표 */}
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {([1, 2, 3, 4, 5] as const).map((r) => (
              <div
                key={r}
                className={`rounded-xl py-2 px-1 border ${
                  summary.rankCounts[r] > 0
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                    : 'bg-slate-950/70 border-slate-800/80 text-slate-500'
                }`}
              >
                <div className="text-[11px] font-bold">{r}등</div>
                <div className="text-sm font-extrabold mt-0.5">
                  {summary.rankCounts[r]}회
                </div>
              </div>
            ))}
          </div>

          {/* 실제 당첨된 게임 상세 내역 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">
                모의실험 당첨 내역 ({summary.hits.length}건)
              </span>
              <span className="text-[11px] text-slate-500">
                초록 테두리 = 적중 번호
              </span>
            </div>

            {summary.hits.length === 0 ? (
              <div className="text-center py-5 text-xs text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800">
                해당 구간 모의실험에서는 5등 이상 당첨이 나오지 않았습니다.
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {summary.hits.map((hit, idx) => {
                  const winSet = new Set(hit.actualNumbers);
                  return (
                    <div
                      key={idx}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                            hit.rank <= 3
                              ? 'bg-amber-400 text-slate-950'
                              : hit.rank === 4
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          }`}
                        >
                          {hit.rank}등
                        </span>
                        <span className="text-xs font-bold text-slate-300">
                          제 {hit.drawNo}회
                        </span>
                        <span className="text-[11px] text-amber-400 font-semibold">
                          +{hit.prize.toLocaleString()}원
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {hit.gameNumbers.map((n) => {
                          const isHit = winSet.has(n);
                          const isBonus = !isHit && n === hit.bonusNo;
                          return (
                            <span
                              key={n}
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                                isHit
                                  ? `${getBallColor(n)} ring-2 ring-emerald-400`
                                  : isBonus
                                  ? `${getBallColor(n)} ring-2 ring-amber-400`
                                  : 'bg-slate-800 text-slate-500'
                              }`}
                            >
                              {n}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}