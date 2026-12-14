'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { fetchAllDraws as loadAllDraws } from '../lib/supabaseData';
import LottoChecker from '../components/LottoChecker';
import WinningStoresFinder from '../components/WinningStoresFinder';
import {
  TargetRank,
  DrawRecord,
  GeneratedGame,
  MonopolyGrade,
  generateGamesFromHistory,
  evaluateGame,
} from '../lib/lottoEngine';
import {
  buildGamesShareText,
  shareOrCopyText,
  downloadTicketImage,
} from '../lib/shareUtils';


const STORAGE_KEY = 'my_lotto_saved_tickets_v3';

interface SavedTicket {
  id: string;
  targetDrawNo: number;
  numbers: number[];
  rankLabel: string;
  monopolyGrade: MonopolyGrade;
}

interface RankConfig {
  rank: TargetRank;
  title: string;
  badge: string;
  subtitle: string;
  detail: string;
  filterNote: string;
}

const RANK_CONFIGS: Record<TargetRank, RankConfig> = {
  1: {
    rank: 1,
    title: '1등',
    badge: '덜 나눠 갖기',
    subtitle: '1등 스타일: 당첨되면 덜 나눠 갖는 조합',
    detail: '많은 사람이 고르는 생일 숫자(1~31)와 인기 패턴을 피하고 32~45번을 2개 이상 넣어요. 역대 통계(60%)와 최근 20회 흐름(40%)을 섞어 번호를 골라요.',
    filterNote: '필터: 합계 115~165 · 홀짝 2:4~4:2 · 4구간 분산 · 고번호 2개+ · 3연번 제외',
  },
  2: {
    rank: 2,
    title: '2등',
    badge: '보너스 번호 반영',
    subtitle: '2등 스타일: 보너스 번호 통계를 더한 조합',
    detail: '최근 100회 보너스 번호로 자주 나온 번호에 가중치를 더하고, 역대·최근 통계를 함께 반영해요.',
    filterNote: '필터: 합계 105~175 · 3구간 이상 분산 · 3연번 제외',
  },
  3: {
    rank: 3,
    title: '3등',
    badge: '균형형',
    subtitle: '3등 스타일: 한쪽으로 쏠리지 않는 균형 조합',
    detail: '자주 나온 번호만 몰리지 않도록 상한을 두고, 게임마다 번호가 조금씩 달라지게 해요.',
    filterNote: '필터: 3구간 이상 분산 · 동일 번호 과다 중복 억제',
  },
  4: {
    rank: 4,
    title: '4등',
    badge: '여러 게임용',
    subtitle: '4등 스타일: 여러 게임끼리 겹치지 않게',
    detail: '한 번 뽑힌 번호는 다음 게임에서 덜 나오게 해서, 여러 게임을 만들 때 번호가 넓게 퍼지게 해요.',
    filterNote: '필터: 게임 간 번호 겹침 최소화 커버리지 알고리즘 적용',
  },
  5: {
    rank: 5,
    title: '5등',
    badge: '최대 분산',
    subtitle: '5등 스타일: 최대한 다양한 번호로 넓게',
    detail: '5~10게임 전체에 1~45번이 최대한 고르게 들어가도록 번호를 나눠 담아요.',
    filterNote: '필터: 특정 번호 쏠림 차단 · 전 번호대 고르게 분산',
  },
};

const AFFILIATE_ITEMS = [
  {
    tag: '개발자 추천템 01',
    title: '제주삼다수 그린 생수 (로켓배송)',
    desc: '매일 마시는 필수 생수, 로켓배송으로 편하게 받아보세요',
    url: 'https://link.coupang.com/a/iVFBkwn06S',
    badge: '생필품 필수',
  },
  {
    tag: '개발자 추천템 02',
    title: '삼양 불닭볶음면 (로켓프레시)',
    desc: '스트레스 풀리는 화끈한 매운맛, 간편하게 주문하세요',
    url: 'https://link.coupang.com/a/iVFNf2jg5Y',
    badge: '인기 간편식',
  },
];

function getBallColor(num: number): string {
  if (num <= 10) return 'bg-amber-400 text-slate-950';
  if (num <= 20) return 'bg-sky-400 text-slate-950';
  if (num <= 30) return 'bg-rose-400 text-white';
  if (num <= 40) return 'bg-slate-400 text-slate-950';
  return 'bg-emerald-400 text-slate-950';
}

function getGradeBadgeStyle(grade: MonopolyGrade): string {
  if (grade === 'S') return 'bg-amber-400/20 text-amber-300 border-amber-400/40';
  if (grade === 'A') return 'bg-sky-400/20 text-sky-300 border-sky-400/40';
  return 'bg-slate-800 text-slate-400 border-slate-700';
}

export default function Home() {
  const [selectedRank, setSelectedRank] = useState<TargetRank>(1);
  const [gameCount, setGameCount] = useState<number>(5);
  const [generatedGames, setGeneratedGames] = useState<GeneratedGame[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [showMonopolyGuide, setShowMonopolyGuide] = useState<boolean>(false);

  const [allDraws, setAllDraws] = useState<DrawRecord[]>([]);
  const [latestDraw, setLatestDraw] = useState<DrawRecord | null>(null);

  const [showCustomPanel, setShowCustomPanel] = useState<boolean>(false);
  const [pickMode, setPickMode] = useState<'fixed' | 'excluded'>('fixed');
  const [fixedNumbers, setFixedNumbers] = useState<number[]>([]);
  const [excludedNumbers, setExcludedNumbers] = useState<number[]>([]);

  const [savedTickets, setSavedTickets] = useState<SavedTicket[]>([]);

  const currentConfig = RANK_CONFIGS[selectedRank];

  useEffect(() => {
    async function fetchAllDraws() {
      let records: DrawRecord[] = [];
      try {
        records = await loadAllDraws();
      } catch {
        // 불러오기 실패 시 버튼을 누를 때 다시 시도
      }

      if (records.length > 0) {
        setAllDraws(records);
        setLatestDraw(records[0]);
      }
    }
    fetchAllDraws();

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setSavedTickets(JSON.parse(raw));
      }
    } catch {
      // ignore storage error
    }
  }, []);

  function persistTickets(next: SavedTicket[]) {
    setSavedTickets(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  }

  function toggleCustomNumber(num: number) {
    if (pickMode === 'fixed') {
      if (fixedNumbers.includes(num)) {
        setFixedNumbers(fixedNumbers.filter((n) => n !== num));
      } else if (fixedNumbers.length < 3) {
        setExcludedNumbers(excludedNumbers.filter((n) => n !== num));
        setFixedNumbers([...fixedNumbers, num].sort((a, b) => a - b));
      }
    } else {
      if (excludedNumbers.includes(num)) {
        setExcludedNumbers(excludedNumbers.filter((n) => n !== num));
      } else if (excludedNumbers.length < 10) {
        setFixedNumbers(fixedNumbers.filter((n) => n !== num));
        setExcludedNumbers([...excludedNumbers, num].sort((a, b) => a - b));
      }
    }
  }

  async function handleGenerate() {
    setIsLoading(true);
    setCopiedIdx(null);
    setShareFeedback('');

    try {
      let history = allDraws;
      if (history.length === 0) {
        history = await loadAllDraws();
        setAllDraws(history);
        if (history[0]) setLatestDraw(history[0]);
      }

      const games = generateGamesFromHistory(history, selectedRank, gameCount, {
        fixedNumbers,
        excludedNumbers,
      });
      setGeneratedGames(games);
    } finally {
      setIsLoading(false);
    }
  }

  function handleCopyGame(nums: number[], idx: number) {
    navigator.clipboard.writeText(nums.join(', '));
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  function handleSaveGame(game: GeneratedGame) {
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : 1;
    const newTicket: SavedTicket = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      targetDrawNo: nextDrawNo,
      numbers: game.numbers,
      rankLabel: `${selectedRank}등 스타일`,
      monopolyGrade: game.monopolyGrade,
    };
    persistTickets([newTicket, ...savedTickets].slice(0, 30));
  }

  function handleSaveAll() {
    if (generatedGames.length === 0) return;
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : 1;
    const newItems: SavedTicket[] = generatedGames.map((g, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      targetDrawNo: nextDrawNo,
      numbers: g.numbers,
      rankLabel: `${selectedRank}등 스타일`,
      monopolyGrade: g.monopolyGrade,
    }));
    persistTickets([...newItems, ...savedTickets].slice(0, 30));
  }

  function handleDeleteTicket(id: string) {
    persistTickets(savedTickets.filter((t) => t.id !== id));
  }

  async function handleShareGenerated() {
    if (generatedGames.length === 0) return;
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : undefined;
    const text = buildGamesShareText(generatedGames, selectedRank, nextDrawNo);
    const result = await shareOrCopyText('로또 번호 조합', text);
    if (result === 'copied') {
      setShareFeedback('공유 문구가 복사되었습니다! 카톡·카페에 붙여넣기 하세요.');
      setTimeout(() => setShareFeedback(''), 2500);
    }
  }

  function handleDownloadCard() {
    if (generatedGames.length === 0) return;
    const nextDrawNo = latestDraw ? latestDraw.draw_no + 1 : undefined;
    downloadTicketImage(generatedGames, selectedRank, nextDrawNo);
  }

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="text-center space-y-2.5">
          <div className="inline-block px-3.5 py-1 rounded-full bg-indigo-950/90 border border-indigo-500/30 text-indigo-300 text-xs font-semibold">
            {latestDraw
              ? `역대 1~${latestDraw.draw_no}회차 당첨번호 통계`
              : '역대 당첨번호 통계'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-400">
            목표 등수 선택형 로또 통계 분석기
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            역대 당첨번호 통계로 번호 조합을 재미있게 만들어 보는 무료 도구입니다.
          </p>
        </header>

        {latestDraw && (
          <section className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-amber-400/30 rounded-2xl p-4 sm:p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-0.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 text-[11px] font-bold">
                    직전 회차 1등 당첨번호
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {latestDraw.draw_date} 추첨
                  </span>
                </div>
                <div className="text-base sm:text-lg font-extrabold text-white">
                  제 <span className="text-amber-400">{latestDraw.draw_no}회</span> 당첨결과
                </div>
                <div className="text-[11px] space-x-2">
                  <Link href={`/draw/${latestDraw.draw_no}`} className="text-amber-300 hover:underline">
                    번호 분석 보기
                  </Link>
                  <Link href="/draw" className="text-slate-400 hover:underline">
                    지난 회차 전체
                  </Link>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {latestDraw.numbers.map((num) => (
                  <span
                    key={num}
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold shadow-md ${getBallColor(
                      num
                    )}`}
                  >
                    {num}
                  </span>
                ))}
                <span className="text-slate-400 font-bold text-sm px-0.5">+</span>
                <span
                  title="보너스 번호"
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold shadow-md ring-2 ring-amber-400/60 ${getBallColor(
                    latestDraw.bonus_no
                  )}`}
                >
                  {latestDraw.bonus_no}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* 많이 나온 번호 페이지로 가는 대표 버튼 */}
        <Link
          href="/hot-numbers"
          className="block bg-gradient-to-r from-orange-500 to-amber-400 hover:from-orange-400 hover:to-amber-300 text-slate-950 rounded-2xl px-5 py-4 shadow-lg shadow-orange-500/25 transition"
        >
          <span className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-base sm:text-lg font-extrabold">🔥 최근 100회 많이 나온 번호 보기</span>
              <span className="block text-xs font-semibold text-slate-900/80 mt-0.5">
                TOP 15 확인하고, 그 번호로 추천 조합까지 받기
              </span>
            </span>
            <span className="text-2xl font-extrabold shrink-0">›</span>
          </span>
        </Link>

        {/* 1. 목표 등수 선택 및 반자동 추출 */}
        <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">1. 목표 등수 선택</h2>
            <span className="text-xs font-semibold text-amber-400">
              {currentConfig.badge}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {([1, 2, 3, 4, 5] as TargetRank[]).map((rank) => (
              <button
                key={rank}
                type="button"
                onClick={() => setSelectedRank(rank)}
                className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all border ${
                  selectedRank === rank
                    ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                {rank}등
              </button>
            ))}
          </div>

          <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-1.5">
            <div className="text-sm font-bold text-indigo-300">
              {currentConfig.subtitle}
            </div>
            <p className="text-xs text-slate-300">{currentConfig.detail}</p>
            <p className="text-[11px] text-slate-500 pt-0.5">
              {currentConfig.filterNote}
            </p>
            <p className="text-[11px] text-slate-400 pt-0.5">
              ※ 어떤 스타일을 골라도 당첨 확률은 같아요. 번호를 고르는 방식만 달라집니다.
            </p>
          </div>

          {/* 반자동(고정수/제외수) 토글 패널 */}
          <div className="border border-indigo-500/40 rounded-xl overflow-hidden bg-indigo-950/20">
            <button
              type="button"
              onClick={() => setShowCustomPanel(!showCustomPanel)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-sm sm:text-base font-bold text-indigo-200 hover:bg-indigo-950/40 transition"
            >
              <span>
                🎯 반자동 옵션{' '}
                <span className="text-xs sm:text-sm font-semibold text-amber-300 ml-1">
                  (고정 {fixedNumbers.length}/3 · 제외 {excludedNumbers.length}/10)
                </span>
              </span>
              <span className="text-xs sm:text-sm text-indigo-300 shrink-0 ml-2">
                {showCustomPanel ? '접기 ▲' : '펼치기 ▼'}
              </span>
            </button>

            {showCustomPanel && (
              <div className="p-4 border-t border-indigo-500/30 space-y-3.5 bg-slate-950/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPickMode('fixed')}
                      className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        pickMode === 'fixed'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      고정수 선택 (최대 3)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickMode('excluded')}
                      className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition ${
                        pickMode === 'excluded'
                          ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      제외수 선택 (최대 10)
                    </button>
                  </div>

                  {(fixedNumbers.length > 0 || excludedNumbers.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFixedNumbers([]);
                        setExcludedNumbers([]);
                      }}
                      className="text-xs sm:text-sm text-slate-400 hover:text-white underline font-medium"
                    >
                      초기화
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-7 sm:grid-cols-9 gap-2">
                  {Array.from({ length: 45 }, (_, i) => i + 1).map((num) => {
                    const isFixed = fixedNumbers.includes(num);
                    const isExcluded = excludedNumbers.includes(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => toggleCustomNumber(num)}
                        className={`h-10 sm:h-9 rounded-xl text-sm font-extrabold transition border ${
                          isFixed
                            ? 'bg-emerald-500 border-emerald-300 text-slate-950 shadow'
                            : isExcluded
                            ? 'bg-rose-500/30 border-rose-500 text-rose-300 line-through'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <select
              value={gameCount}
              onChange={(e) => setGameCount(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-3 text-xs sm:text-sm text-white font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value={1}>1게임 (1,000원)</option>
              <option value={3}>3게임 (3,000원)</option>
              <option value={5}>5게임 (5,000원 · 1장)</option>
              <option value={10}>10게임 (10,000원 · 2장)</option>
            </select>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isLoading}
              className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm py-3 px-5 rounded-xl shadow-lg shadow-amber-500/25 transition-all"
            >
              {isLoading
                ? '역대 전체 데이터 분석 중...'
                : `${selectedRank}등 스타일로 ${gameCount}게임 만들기`}
            </button>
          </div>

          {generatedGames.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-800">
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
                    className="hidden md:inline-flex items-center text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold transition"
                  >
                    🖼️ 이미지 저장
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    className="hidden md:inline-flex items-center text-[11px] px-2.5 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 font-bold transition"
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

        {/* 내 번호 보관함 (자동 채점) */}
        {savedTickets.length > 0 && (
          <section className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  📌 내 번호 보관함 (자동 채점)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  저장한 번호는 해당 회차 추첨 결과가 등록되면 자동으로 당첨 여부가 표시됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => persistTickets([])}
                className="text-[11px] text-slate-500 hover:text-rose-400"
              >
                전체 삭제
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {savedTickets.map((ticket) => {
                const matchedDraw = allDraws.find((d) => d.draw_no === ticket.targetDrawNo);
                const evalRes = matchedDraw
                  ? evaluateGame(ticket.numbers, matchedDraw)
                  : null;
                const winSet = matchedDraw ? new Set(matchedDraw.numbers) : null;

                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-300">
                        제 {ticket.targetDrawNo}회
                      </span>
                      {evalRes ? (
                        evalRes.rank > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                            🎉 {evalRes.rank}등 당첨!
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-bold">
                            낙첨 ({evalRes.matchedCount}개)
                          </span>
                        )
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
                          추첨 대기중
                        </span>
                      )}

                      <div className="flex gap-1">
                        {ticket.numbers.map((n) => {
                          const isHit = winSet ? winSet.has(n) : false;
                          const isBonus =
                            matchedDraw && !isHit && n === matchedDraw.bonus_no;
                          return (
                            <span
                              key={n}
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                                winSet
                                  ? isHit
                                    ? `${getBallColor(n)} ring-2 ring-emerald-400`
                                    : isBonus
                                    ? `${getBallColor(n)} ring-2 ring-amber-400`
                                    : 'bg-slate-800 text-slate-500'
                                  : getBallColor(n)
                              }`}
                            >
                              {n}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(ticket.id)}
                      className="text-[11px] text-slate-500 hover:text-rose-400 self-end sm:self-center"
                    >
                      삭제
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. 회차별 당첨 번호 조회 & QR / 내 번호 대조기 */}
        <LottoChecker />

        {/* 3. 1·2등 당첨 판매점 조회 */}
        <WinningStoresFinder latestDrawNo={latestDraw?.draw_no} />

        {/* 4. 하단 수익화 / 쿠팡 파트너스 개발자 후원 슬롯 */}
        <section className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 space-y-3 shadow-lg">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400">
                ☕ 무료 서비스 유지를 위한 개발자 후원하기
              </span>
              <span className="text-[10px] text-slate-500">제휴 후원</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              아래 링크를 통해 쿠팡에서 평소 필요한 상품을 구매하시면 추가 비용 없이 개발자의 서버 운영에 큰 도움이 됩니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AFFILIATE_ITEMS.map((item, idx) => (
              <a
                key={idx}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="group block bg-slate-950/90 hover:bg-slate-800/90 border border-slate-800 hover:border-amber-400/50 rounded-xl p-3.5 transition-all"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-semibold text-indigo-300">
                    {item.tag}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                    {item.badge}
                  </span>
                </div>
                <div className="font-bold text-sm text-white group-hover:text-amber-300 transition-colors">
                  {item.title}
                </div>
                <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
              </a>
            ))}
          </div>

          <p className="text-[10px] text-slate-500 text-center pt-1">
            이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
          </p>
        </section>
      </div>
    </main>
  );
}