'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { DrawRecord, evaluateGame } from '../lib/lottoEngine';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ParsedTicket {
  drawNo: number;
  games: number[][];
}

function getBallColor(num: number): string {
  if (num <= 10) return 'bg-amber-400 text-slate-950';
  if (num <= 20) return 'bg-sky-400 text-slate-950';
  if (num <= 30) return 'bg-rose-400 text-white';
  if (num <= 40) return 'bg-slate-400 text-slate-950';
  return 'bg-emerald-400 text-slate-950';
}

function parseLottoQrUrl(rawText: string): ParsedTicket | null {
  try {
    const match = rawText.match(/[?&]v=(\d{4})([a-zA-Z0-9]+)/);
    if (!match) return null;

    const drawNo = parseInt(match[1], 10);
    const body = match[2];
    const chunks = body.split(/[qmnQMN]/).filter((c) => c.length >= 12);

    const games: number[][] = [];
    for (const chunk of chunks) {
      const nums: number[] = [];
      for (let i = 0; i < 12; i += 2) {
        const n = parseInt(chunk.slice(i, i + 2), 10);
        if (!isNaN(n) && n >= 1 && n <= 45) {
          nums.push(n);
        }
      }
      if (nums.length === 6) {
        games.push(nums.sort((a, b) => a - b));
      }
    }

    if (games.length === 0) return null;
    return { drawNo, games };
  } catch {
    return null;
  }
}

export default function LottoChecker() {
  const [activeTab, setActiveTab] = useState<'manual' | 'qr'>('qr');
  const [drawNoInput, setDrawNoInput] = useState<string>('');
  const [manualNumsInput, setManualNumsInput] = useState<string>('');
  const [qrUrlInput, setQrUrlInput] = useState<string>('');

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isFileScanning, setIsFileScanning] = useState<boolean>(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [targetDraw, setTargetDraw] = useState<DrawRecord | null>(null);
  const [checkedGames, setCheckedGames] = useState<number[][]>([]);

  const scannerRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line/i.test(ua)) {
        setIsInAppBrowser(true);
      }
    }

    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function fetchDrawAndEvaluate(drawNo: number, games: number[][]) {
    setErrorMsg('');
    const { data, error } = await supabase
      .from('lotto_draws')
      .select('draw_no, draw_date, numbers, bonus_no')
      .eq('draw_no', drawNo)
      .single();

    if (error || !data) {
      setTargetDraw(null);
      setCheckedGames([]);
      setErrorMsg(`제 ${drawNo}회 당첨 데이터를 찾을 수 없습니다. (아직 추첨 전이거나 미등록 회차)`);
      return;
    }

    setTargetDraw(data as DrawRecord);
    setCheckedGames(games);
  }

  async function handleManualCheck() {
    const dNo = parseInt(drawNoInput.trim(), 10);
    if (isNaN(dNo) || dNo < 1) {
      setErrorMsg('올바른 회차 번호를 입력해 주세요.');
      return;
    }

    const nums = manualNumsInput
      .split(/[\s,]+/)
      .map((s) => parseInt(s, 10))
      .filter((n) => !isNaN(n) && n >= 1 && n <= 45);

    const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
    if (unique.length !== 6) {
      setErrorMsg('1~45 사이의 서로 다른 숫자 6개를 입력해 주세요. (예: 3, 12, 19, 27, 34, 42)');
      return;
    }

    await fetchDrawAndEvaluate(dNo, [unique]);
  }

  async function handleQrTextSubmit(text: string) {
    const parsed = parseLottoQrUrl(text.trim());
    if (!parsed) {
      setErrorMsg('올바른 동행복권 로또 QR 주소가 아닙니다.');
      return;
    }
    setQrUrlInput(text.trim());
    await fetchDrawAndEvaluate(parsed.drawNo, parsed.games);
  }

  async function startLiveCamera() {
    setErrorMsg('');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      setIsScanning(true);

      setTimeout(async () => {
        try {
          const qr = new Html5Qrcode('lotto-qr-reader');
          scannerRef.current = qr;
          await qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            async (decodedText: string) => {
              await qr.stop().catch(() => {});
              setIsScanning(false);
              await handleQrTextSubmit(decodedText);
            },
            () => {}
          );
        } catch {
          setIsScanning(false);
          setErrorMsg(
            '실시간 카메라를 실행할 수 없습니다. 위 [크롬으로 바로 열기] 버튼을 누르거나 [QR 사진 / 앨범 업로드]를 이용해 주세요.'
          );
        }
      }, 150);
    } catch {
      setIsScanning(false);
      setErrorMsg('QR 스캐너 모듈을 불러오지 못했습니다.');
    }
  }

  async function stopLiveCamera() {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setIsScanning(false);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    setIsFileScanning(true);

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const qr = new Html5Qrcode('lotto-qr-file-temp');
      const decodedText = await qr.scanFile(file, false);
      await handleQrTextSubmit(decodedText);
    } catch {
      setErrorMsg(
        '사진에서 QR 코드를 인식하지 못했습니다. QR 코드가 중앙에 선명하게 보이도록 가까이서 다시 찍어주세요.'
      );
    } finally {
      setIsFileScanning(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function openInExternalBrowser() {
    const url = window.location.href;
    const ua = navigator.userAgent || '';

    if (/android/i.test(ua)) {
      const cleanUrl = url.replace(/^https?:\/\//, '');
      window.location.href = `intent://${cleanUrl}#Intent;scheme=https;package=com.android.chrome;end`;
    } else {
      alert('화면 우측 하단의 [공유/외부 열기] 버튼을 눌러 Safari로 열어주세요.');
    }
  }

  return (
    <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
      <div>
        <h2 className="text-base font-bold text-white">
          3. 당첨 번호 조회 &amp; QR / 내 번호 대조
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          역대 회차 당첨 번호 확인 및 구매 용지 QR 스캔 자동 채점
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => {
            stopLiveCamera();
            setActiveTab('manual');
            setErrorMsg('');
          }}
          className={`py-2 rounded-lg text-xs font-bold transition ${
            activeTab === 'manual'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          회차 · 번호 대조
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('qr');
            setErrorMsg('');
          }}
          className={`py-2 rounded-lg text-xs font-bold transition ${
            activeTab === 'qr'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          QR 스캔 · 용지 확인
        </button>
      </div>

      {activeTab === 'manual' ? (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="number"
              placeholder="회차 (예: 1252)"
              value={drawNoInput}
              onChange={(e) => setDrawNoInput(e.target.value)}
              className="sm:w-32 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              placeholder="번호 6개 입력 (예: 3, 12, 19, 27, 34, 42)"
              value={manualNumsInput}
              onChange={(e) => setManualNumsInput(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleManualCheck}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition"
            >
              대조하기
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {isInAppBrowser && (
            <div className="bg-indigo-950/70 border border-indigo-500/50 rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs text-indigo-200 leading-relaxed">
                💡 <strong>네이버 블로그·카톡 앱 내부 브라우저</strong>에서는 카메라 실행이 제한됩니다. 아래 버튼으로 크롬에서 열면 실시간 QR 스캔이 바로 작동합니다.
              </p>
              <button
                type="button"
                onClick={openInExternalBrowser}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs py-2.5 rounded-lg transition"
              >
                🌐 크롬(외부 브라우저)으로 바로 열기
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {!isScanning ? (
              <button
                type="button"
                onClick={startLiveCamera}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs py-3 rounded-xl shadow-lg shadow-indigo-600/20 transition"
              >
                🎥 실시간 카메라로 QR 스캔
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveCamera}
                className="w-full bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs py-3 rounded-xl transition"
              >
                ⏹ 카메라 스캔 중지
              </button>
            )}

            <button
              type="button"
              disabled={isFileScanning}
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs py-3 rounded-xl shadow-lg shadow-amber-500/20 transition"
            >
              {isFileScanning ? '사진에서 QR 인식 중...' : '📷 QR 사진 / 앨범 업로드'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {isScanning && (
            <div
              id="lotto-qr-reader"
              className="w-full overflow-hidden rounded-xl border border-slate-700 bg-black"
            />
          )}

          <div id="lotto-qr-file-temp" className="hidden" />

          <div className="space-y-1.5 pt-1">
            <label className="block text-[11px] text-slate-400">
              또는 QR 인식 주소 직접 붙여넣기
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="http://m.dhlottery.co.kr/?v=..."
                value={qrUrlInput}
                onChange={(e) => setQrUrlInput(e.target.value)}
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => handleQrTextSubmit(qrUrlInput)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bg-amber-950/50 border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-xs text-amber-200 leading-relaxed">
          {errorMsg}
        </div>
      )}

      {targetDraw && checkedGames.length > 0 && (
        <div className="space-y-3 pt-3 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="text-xs font-bold text-white">
              제 <span className="text-amber-400">{targetDraw.draw_no}회</span> 당첨번호
            </div>
            <div className="flex items-center gap-1">
              {targetDraw.numbers.map((n) => (
                <span
                  key={n}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${getBallColor(
                    n
                  )}`}
                >
                  {n}
                </span>
              ))}
              <span className="text-slate-400 text-xs px-0.5">+</span>
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ring-2 ring-amber-400/60 ${getBallColor(
                  targetDraw.bonus_no
                )}`}
              >
                {targetDraw.bonus_no}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            {checkedGames.map((nums, idx) => {
              const res = evaluateGame(nums, targetDraw);
              const winSet = new Set(targetDraw.numbers);

              return (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 w-4">
                      {String.fromCharCode(65 + (idx % 26))}
                    </span>
                    <div className="flex gap-1">
                      {nums.map((n) => {
                        const isHit = winSet.has(n);
                        const isBonus = !isHit && n === targetDraw.bonus_no;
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

                  <div>
                    {res.rank > 0 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                        🎉 {res.rank}등 당첨!
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">
                        낙첨 ({res.matchedCount}개 적중)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}