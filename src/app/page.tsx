'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { fetchAllDraws as loadAllDraws } from '../lib/supabaseData';
import LottoChecker from '../components/LottoChecker';
import WinningStoresFinder from '../components/WinningStoresFinder';
import { useRouter } from 'next/navigation';
import { computeHotStats } from '../lib/hotNumbers';
import { TargetRank, DrawRecord, evaluateGame } from '../lib/lottoEngine';
import {
  RANK_CONFIGS,
  SavedTicket,
  getBallColor,
  loadSavedTickets,
  storeSavedTickets,
} from '../lib/rankConfigs';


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

export default function Home() {
  const router = useRouter();
  const [selectedRank, setSelectedRank] = useState<TargetRank>(1);
  const [gameCount, setGameCount] = useState<number>(5);

  const [allDraws, setAllDraws] = useState<DrawRecord[]>([]);
  const [latestDraw, setLatestDraw] = useState<DrawRecord | null>(null);

  const [showCustomPanel, setShowCustomPanel] = useState<boolean>(false);
  const [pickMode, setPickMode] = useState<'fixed' | 'excluded'>('fixed');
  const [fixedNumbers, setFixedNumbers] = useState<number[]>([]);
  const [excludedNumbers, setExcludedNumbers] = useState<number[]>([]);

  const [savedTickets, setSavedTickets] = useState<SavedTicket[]>([]);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const currentConfig = RANK_CONFIGS[selectedRank];
  // 최근 100회 당첨번호 6개 기준 번호별 출현 횟수 (직전 회차 공 아래 표시)
  const recentCounts = useMemo(
    () => new Map(computeHotStats(allDraws).all.map((h) => [h.num, h.count])),
    [allDraws]
  );

  useEffect(() => {
    async function fetchAllDraws() {
      let records: DrawRecord[] = [];
      try {
        records = await loadAllDraws();
      } catch {
        // 불러오기 실패 시 직전 회차 박스만 숨김
      }

      if (records.length > 0) {
        setAllDraws(records);
        setLatestDraw(records[0]);
      }
    }
    fetchAllDraws();

    setSavedTickets(loadSavedTickets());
  }, []);

  function persistTickets(next: SavedTicket[]) {
    setSavedTickets(next);
    storeSavedTickets(next);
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

  // 결과는 별도 페이지(/picks)에서 보여준다 — 첫 화면을 깔끔하게 유지
  function handleGenerate() {
    const q = new URLSearchParams({ rank: String(selectedRank), games: String(gameCount) });
    if (fixedNumbers.length > 0) q.set('fixed', fixedNumbers.join(','));
    if (excludedNumbers.length > 0) q.set('ex', excludedNumbers.join(','));
    router.push(`/picks?${q.toString()}`);
  }

  function handleDeleteTicket(id: string) {
    persistTickets(savedTickets.filter((t) => t.id !== id));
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

              <div className="space-y-1">
                <div className="flex items-start justify-center gap-1.5 sm:gap-2">
                  {latestDraw.numbers.map((num) => (
                    <span key={num} className="flex flex-col items-center gap-1">
                      <span
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold shadow-md ${getBallColor(
                          num
                        )}`}
                      >
                        {num}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-300 leading-none">
                        {recentCounts.get(num) ?? 0}번
                      </span>
                    </span>
                  ))}
                  <span className="text-slate-400 font-bold text-sm px-0.5 h-8 sm:h-9 flex items-center">+</span>
                  <span className="flex flex-col items-center gap-1">
                    <span
                      title="보너스 번호"
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs sm:text-sm font-extrabold shadow-md ring-2 ring-amber-400/60 ${getBallColor(
                        latestDraw.bonus_no
                      )}`}
                    >
                      {latestDraw.bonus_no}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-300 leading-none">
                      {recentCounts.get(latestDraw.bonus_no) ?? 0}번
                    </span>
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 text-center">
                  공 아래 숫자: 최근 100회 동안 당첨번호로 나온 횟수
                </p>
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

          <p className="text-xs font-semibold text-indigo-300">{currentConfig.subtitle}</p>

          <div className="flex gap-2">
            <select
              value={gameCount}
              onChange={(e) => setGameCount(Number(e.target.value))}
              aria-label="게임 수"
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-3 text-sm text-white font-medium focus:outline-none focus:border-indigo-500"
            >
              <option value={1}>1게임</option>
              <option value={3}>3게임</option>
              <option value={5}>5게임</option>
              <option value={10}>10게임</option>
            </select>

            <button
              type="button"
              onClick={handleGenerate}
              className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base py-3 px-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all"
            >
              {`${selectedRank}등 스타일로 ${gameCount}게임 만들기 ›`}
            </button>
          </div>

          <div className="bg-slate-950/80 border border-slate-800/90 rounded-xl p-4 space-y-1.5">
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

        </section>

        {/* 내 번호 보관함 (자동 채점) */}
        {savedTickets.length > 0 && (
          <section className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 space-y-3 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  📌 내 번호 보관함
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  추첨 결과가 나오면 자동으로 채점돼요.
                </p>
              </div>
              {!confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="shrink-0 text-xs font-bold px-3 py-2 rounded-lg border border-rose-400/60 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition"
                >
                  🗑 전체 삭제
                </button>
              )}
            </div>

            {confirmClear && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/50 bg-rose-950/40 px-3 py-2.5">
                <span className="text-xs font-semibold text-rose-200">
                  저장한 번호 {savedTickets.length}개를 모두 지울까요?
                </span>
                <span className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-xs font-bold px-3 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      persistTickets([]);
                      setConfirmClear(false);
                    }}
                    className="text-xs font-bold px-3 py-2 rounded-lg bg-rose-500 text-white hover:bg-rose-400 transition"
                  >
                    모두 삭제
                  </button>
                </span>
              </div>
            )}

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
                      className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 self-end sm:self-center transition"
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

        {/* 개발자에게 의견 보내기 */}
        <Link
          href="/contact"
          className="flex items-center justify-between gap-3 bg-indigo-950/50 hover:bg-indigo-900/50 border border-indigo-400/40 rounded-2xl px-5 py-4 transition"
        >
          <span>
            <span className="block text-sm font-bold text-white">💬 개발자에게 의견 보내기</span>
            <span className="block text-xs text-indigo-200/80 mt-0.5">
              오류 제보, 기능 제안 모두 환영해요. 개발자가 직접 읽어요.
            </span>
          </span>
          <span className="shrink-0 text-xs font-bold px-3 py-2 rounded-lg bg-indigo-500 text-white">문의하기</span>
        </Link>

        {/* 쿠팡 파트너스 제휴 링크 (법적 고지 문구를 링크 위에 표시) */}
        <section className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 space-y-3 shadow-lg">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400">
                ☕ 무료 서비스 유지를 위한 개발자 후원하기
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-slate-600 text-slate-300">광고</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed bg-slate-950/70 border border-slate-700 rounded-lg px-3 py-2">
              이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              아래 링크로 쿠팡에서 구매하시면 구매자에게 추가 비용 없이 서버 운영에 도움이 됩니다.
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

        </section>
      </div>
    </main>
  );
}