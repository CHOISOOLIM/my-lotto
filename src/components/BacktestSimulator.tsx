'use client';

import React, { useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  TargetRank,
  DrawRecord,
  generateGamesFromHistory,
  generateRandomGames,
  evaluateGame,
} from '../lib/lottoEngine';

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

interface ModeStats {
  totalPrize: number;
  roi: number;
  hitCount: number;
  rankCounts: Record<1 | 2 | 3 | 4 | 5, number>;
}

interface BacktestSummary {
  testedDraws: number;
  gamesPerDraw: number;
  totalGames: number;
  totalSpent: number;
  ai: ModeStats;
  random: ModeStats;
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
      const { data, error } = await supabase
        .from('lotto_draws')
        .select('draw_no, draw_date, numbers, bonus_no')
        .order('draw_no', { ascending: false })
        .limit(1500);

      if (error || !data || data.length < drawSpan + 10) {
        alert('시뮬레이션을 위한 과거 당첨 데이터가 부족합니다.');
        return;
      }

      const allDraws = data as DrawRecord[];
      const aiCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      const randCounts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      const hits: HitDetail[] = [];
      let aiPrize = 0;
      let randPrize = 0;
      let randHitCount = 0;

      for (let i = 0; i < drawSpan; i++) {
        const targetDraw = allDraws[i];
        const strictlyPastDraws = allDraws.slice(i + 1);

        const aiGames = generateGamesFromHistory(strictlyPastDraws, targetRank, gamesPerDraw);
        const randGames = generateRandomGames(gamesPerDraw);

        for (const game of aiGames) {
          const res = evaluateGame(game.numbers, targetDraw);
          if (res.rank > 0) {
            const r = res.rank as 1 | 2 | 3 | 4 | 5;
            aiCounts[r]++;
            aiPrize += res.prize;
            hits.push({
              drawNo: targetDraw.draw_no,
              drawDate: targetDraw.draw_date || '',
              rank: r,
              gameNumbers: game.numbers,
              actualNumbers: targetDraw.numbers,
              bonusNo: targetDraw.bonus_no,
              prize: res.prize,
            });
          }
        }

        for (const game of randGames) {
          const res = evaluateGame(game.numbers, targetDraw);
          if (res.rank > 0) {
            const r = res.rank as 1 | 2 | 3 | 4 | 5;
            randCounts[r]++;
            randPrize += res.prize;
            randHitCount++;
          }
        }
      }

      const totalGames = drawSpan * gamesPerDraw;
      const totalSpent = totalGames * 1000;

      hits.sort((a, b) => a.rank - b.rank || b.drawNo - a.drawNo);

      setSummary({
        testedDraws: drawSpan,
        gamesPerDraw,
        totalGames,
        totalSpent,
        ai: {
          totalPrize: aiPrize,
          roi: totalSpent > 0 ? (aiPrize / totalSpent) * 100 : 0,
          hitCount: hits.length,
          rankCounts: aiCounts,
        },
        random: {
          totalPrize: randPrize,
          roi: totalSpent > 0 ? (randPrize / totalSpent) * 100 : 0,
          hitCount: randHitCount,
          rankCounts: randCounts,
        },
        hits,
      });
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section className="bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
      <div>
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <span>2. AI v3 vs 완전 자동 모의 대결 시뮬레이터</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
            투명 백테스트
          </span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          동일한 과거 회차에 AI v3 전략과 완전 무작위(자동)를 동시 투입해 성적을 투명하게 비교합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">검증할 AI v3 전략</label>
          <select
            value={targetRank}
            onChange={(e) => setTargetRank(Number(e.target.value) as TargetRank)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none"
          >
            <option value={1}>1등 전략 (독식 배당·분산)</option>
            <option value={2}>2등 전략 (보너스 집중)</option>
            <option value={3}>3등 전략 (빈출 밸런스)</option>
            <option value={4}>4등 전략 (중복 감쇠 커버)</option>
            <option value={5}>5등 전략 (최대 커버리지)</option>
          </select>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">검증 기간 (최근 회차)</label>
          <select
            value={drawSpan}
            onChange={(e) => setDrawSpan(Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none"
          >
            <option value={10}>최근 10주</option>
            <option value={20}>최근 20주</option>
            <option value={30}>최근 30주</option>
            <option value={50}>최근 50주</option>
          </select>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <label className="block text-[10px] text-slate-400 mb-1">매주 모의 구매 게임 수</label>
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
          ? `최근 ${drawSpan}회차(${drawSpan * gamesPerDraw}게임) AI vs 자동 대결 중...`
          : `최근 ${drawSpan}회차 × 매주 ${gamesPerDraw}게임 AI vs 자동 맞대결 실행`}
      </button>

      {summary && (
        <div className="space-y-3 pt-2 border-t border-slate-800">
          {/* AI vs 무작위 비교 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-indigo-950/40 border border-indigo-500/40 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-indigo-300">AI v3 전략 결과</span>
                <span className="text-[11px] font-bold text-amber-400">
                  ROI {summary.ai.roi.toFixed(1)}%
                </span>
              </div>
              <div className="text-base font-extrabold text-white">
                {summary.ai.totalPrize.toLocaleString()}원
                <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                  ({summary.ai.hitCount}건 당첨 / 투자 {summary.totalSpent.toLocaleString()}원)
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                1등 {summary.ai.rankCounts[1]} · 2등 {summary.ai.rankCounts[2]} · 3등 {summary.ai.rankCounts[3]} · 4등 {summary.ai.rankCounts[4]} · 5등 {summary.ai.rankCounts[5]}
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-400">완전 무작위(자동) 대조군</span>
                <span className="text-[11px] font-bold text-slate-400">
                  ROI {summary.random.roi.toFixed(1)}%
                </span>
              </div>
              <div className="text-base font-extrabold text-slate-200">
                {summary.random.totalPrize.toLocaleString()}원
                <span className="text-[11px] font-normal text-slate-500 ml-1.5">
                  ({summary.random.hitCount}건 당첨)
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                1등 {summary.random.rankCounts[1]} · 2등 {summary.random.rankCounts[2]} · 3등 {summary.random.rankCounts[3]} · 4등 {summary.random.rankCounts[4]} · 5등 {summary.random.rankCounts[5]}
              </div>
            </div>
          </div>

          <p className="text-[10px] text-slate-500 text-center">
            * 추정 고정 당첨금(1등 20억, 2등 5,500만, 3등 150만, 4등 5만, 5등 5천원) 기준 모의 계산이며, 로또 추첨은 매회 독립 시행입니다.
          </p>

          {/* AI v3 당첨 내역 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">
                AI v3 모의실험 당첨 내역 ({summary.hits.length}건)
              </span>
              <span className="text-[11px] text-slate-500">초록 테두리 = 적중 번호</span>
            </div>

            {summary.hits.length === 0 ? (
              <div className="text-center py-5 text-xs text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800">
                해당 구간에서는 5등 이상 당첨이 나오지 않았습니다.
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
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
                        <span className="text-xs font-bold text-slate-300">제 {hit.drawNo}회</span>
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
                                  ? `${getBallColor(n)} ring-2 ring-emerald-400` : isBonus ? `${getBallColor(n)} ring-2 ring-amber-400`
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