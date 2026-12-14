'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchAllDraws } from '../lib/supabaseData';
import { DrawRecord, GeneratedGame, TargetRank, generateGamesFromHistory } from '../lib/lottoEngine';
import { buildGamesShareText, shareOrCopyText, downloadTicketImage } from '../lib/shareUtils';
import {
  RANK_CONFIGS,
  SavedTicket,
  getBallColor,
  getGradeBadgeStyle,
  loadSavedTickets,
  storeSavedTickets,
} from '../lib/rankConfigs';

function parseNums(raw: string | null, max: number): number[] {
  if (!raw) return [];
  const nums = raw
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 45);
  return Array.from(new Set(nums)).slice(0, max);
}

function makeGames(
  draws: DrawRecord[],
  rank: TargetRank,
  count: number,
  fixedKey: string | null,
  excludedKey: string | null
): GeneratedGame[] {
  const fixed = parseNums(fixedKey, 3);
  const excluded = parseNums(excludedKey, 10).filter((n) => !fixed.includes(n));
  return generateGamesFromHistory(draws, rank, count, { fixedNumbers: fixed, excludedNumbers: excluded });
}

function makeTicket(game: GeneratedGame, idx: number, rank: TargetRank, latestDraw?: DrawRecord): SavedTicket {
  return {
    id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    targetDrawNo: latestDraw ? latestDraw.draw_no + 1 : 1,
    numbers: game.numbers,
    rankLabel: `${rank}등 스타일`,
    monopolyGrade: game.monopolyGrade,
  };
}

export default function PicksView() {
  const params = useSearchParams();
  const rankParam = Number(params.get('rank'));
  const selectedRank = ([1, 2, 3, 4, 5].includes(rankParam) ? rankParam : 1) as TargetRank;
  const gamesParam = Number(params.get('games'));
  const gameCount = [1, 3, 5, 10].includes(gamesParam) ? gamesParam : 5;
  const fixedKey = params.get('fixed');
  const excludedKey = params.get('ex');
  const config = RANK_CONFIGS[selectedRank];

  const [history, setHistory] = useState<DrawRecord[]>([]);
  const [generatedGames, setGeneratedGames] = useState<GeneratedGame[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [showMonopolyGuide, setShowMonopolyGuide] = useState<boolean>(false);

  const fixedNumbers = parseNums(fixedKey, 3);
  const excludedNumbers = parseNums(excludedKey, 10).filter((n) => !fixedNumbers.includes(n));
  const latestDraw = history[0];

  function regenerate() {
    setGeneratedGames(makeGames(history, selectedRank, gameCount, fixedKey, excludedKey));
    setCopiedIdx(null);
    setShareFeedback('');
  }

  useEffect(() => {
    let alive = true;
    fetchAllDraws()
      .then((draws) => {
        if (!alive) return;
        setHistory(draws);
        setGeneratedGames(makeGames(draws, selectedRank, gameCount, fixedKey, excludedKey));
      })
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, [selectedRank, gameCount, fixedKey, excludedKey]);

  function flash(msg: string) {
    setShareFeedback(msg);
    setTimeout(() => setShareFeedback(''), 2500);
  }

  function handleSaveGame(game: GeneratedGame) {
    storeSavedTickets([makeTicket(game, 0, selectedRank, latestDraw), ...loadSavedTickets()]);
    flash('보관함에 저장했어요. 첫 화면에서 추첨 후 자동 채점돼요.');
  }

  function handleSaveAll() {
    if (generatedGames.length === 0) return;
    storeSavedTickets([...generatedGames.map((g, i) => makeTicket(g, i, selectedRank, latestDraw)), ...loadSavedTickets()]);
    flash('전체 조합을 보관함에 저장했어요.');
  }

  function handleCopyGame(nums: number[], idx: number) {
    navigator.clipboard.writeText(nums.join(', '));
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  async function handleShareGenerated() {
    if (generatedGames.length === 0) return;
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : undefined;
    const text = buildGamesShareText(generatedGames, selectedRank, nextDrawNo);
    const result = await shareOrCopyText('로또 번호 조합', text);
    if (result === 'copied') flash('공유 문구가 복사되었습니다! 카톡·카페에 붙여넣기 하세요.');
  }

  function handleDownloadCard() {
    if (generatedGames.length === 0) return;
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : undefined;
    downloadTicketImage(generatedGames, selectedRank, nextDrawNo);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-extrabold text-white">
          {latestDraw ? `제 ${latestDraw.draw_no + 1}회 ` : ''}
          {selectedRank}등 스타일 조합 {gameCount}게임
        </h1>
        <p className="text-xs text-slate-300">{config.detail}</p>
        {(fixedNumbers.length > 0 || excludedNumbers.length > 0) && (
          <p className="text-[11px] text-slate-400">
            {fixedNumbers.length > 0 && `고정 ${fixedNumbers.join(', ')}`}
            {fixedNumbers.length > 0 && excludedNumbers.length > 0 && ' · '}
            {excludedNumbers.length > 0 && `제외 ${excludedNumbers.join(', ')}`}
          </p>
        )}
      </div>

      <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-xl">
        {loadError ? (
          <p className="text-sm text-slate-400 text-center py-6">당첨 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
        ) : generatedGames.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">역대 당첨번호로 조합을 만드는 중...</p>
        ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => setShowMonopolyGuide(!showMonopolyGuide)}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-300/90 hover:text-amber-300 underline underline-offset-2 font-medium transition"
                >
                  <span>💡 독식 등급(S/A/B)이란?</span>
                  <span className="text-[10px]">{showMonopolyGuide ? '▲' : '▼'}</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleShareGenerated}
                    className="text-[11px] px-2.5 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 font-bold transition"
                  >
                    📤 카톡·친구 공유
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCard}
                    className="inline-flex items-center text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold transition"
                  >
                    🖼️ 이미지 저장
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    className="inline-flex items-center text-[11px] px-2.5 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-bold transition"
                  >
                    📌 전체 보관함
                  </button>
                </div>
              </div>

              {showMonopolyGuide && (
                <div className="bg-slate-950/90 border border-amber-400/30 rounded-xl p-3.5 text-xs text-slate-300 space-y-2 leading-relaxed">
                  <p>
                    1등에 당첨돼도 같은 번호를 고른 사람이 많으면 당첨금을 나눠 가져요.{' '}
                    <strong className="text-amber-300">독식 등급</strong>은 많은 사람이 고르는 번호 패턴(생일 숫자 1~31, 연속 번호 등)을 얼마나 피했는지 보여주는 참고 지표예요. 당첨 확률과는 관계없어요.
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-400">
                    <li>
                      <strong className="text-amber-300">• S등급:</strong> 인기 패턴을 많이 피한 조합 (당첨되면 나눠 가질 가능성이 낮은 편)
                    </li>
                    <li>
                      <strong className="text-sky-300">• A등급:</strong> 인기 패턴을 어느 정도 피한 조합
                    </li>
                    <li>
                      <strong className="text-slate-300">• B등급:</strong> 1~31번 비중이 높아 당첨되면 나눠 가질 가능성이 높은 편
                    </li>
                  </ul>
                </div>
              )}

              {shareFeedback && (
                <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3 py-1.5 text-center">
                  {shareFeedback}
                </div>
              )}

              {generatedGames.map((game, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-500 w-4">
                      {String.fromCharCode(65 + (idx % 26))}
                    </span>
                    <div className="flex gap-1.5">
                      {game.numbers.map((num) => (
                        <span
                          key={num}
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs font-extrabold shadow ${getBallColor(
                            num
                          )}`}
                        >
                          {num}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 pl-6 sm:pl-0">
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${getGradeBadgeStyle(
                        game.monopolyGrade
                      )}`}
                    >
                      독식 {game.monopolyGrade}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      합{game.sum} · {game.oddCount}:{6 - game.oddCount} · {game.sectionCount}구간
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSaveGame(game)}
                      className="text-[11px] px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 font-medium transition"
                    >
                      저장
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyGame(game.numbers, idx)}
                      className="text-[11px] px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition"
                    >
                      {copiedIdx === idx ? '복사됨' : '복사'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
        )}
      </section>

      {generatedGames.length > 0 && (
        <button
          type="button"
          onClick={regenerate}
          className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base py-3.5 rounded-2xl shadow-lg shadow-amber-500/25 transition"
        >
          🔄 다시 뽑기
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold">
        <Link href="/" className="bg-slate-900 border border-slate-800 rounded-xl py-3 text-slate-200 hover:border-slate-600">
          ← 다른 스타일 고르기
        </Link>
        <Link href="/hot-numbers" className="bg-slate-900 border border-slate-800 rounded-xl py-3 text-slate-200 hover:border-slate-600">
          🔥 많이 나온 번호 보기
        </Link>
      </div>

      <p className="text-[11px] text-slate-500">
        ※ 어떤 스타일을 골라도 당첨 확률은 같아요. 재미와 참고용으로만 즐겨 주세요.
      </p>
    </div>
  );
}
