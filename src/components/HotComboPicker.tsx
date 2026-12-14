'use client';

import { useState } from 'react';
import Link from 'next/link';
import { pickHotCombos, type HotNumber } from '../lib/hotNumbers';
import LottoBall from './LottoBall';

export default function HotComboPicker({ pool }: { pool: HotNumber[] }) {
  const [combos, setCombos] = useState<number[][]>([]);
  const [copied, setCopied] = useState(false);

  function handlePick() {
    setCombos(pickHotCombos(pool, 5));
    setCopied(false);
  }

  async function handleCopy() {
    const text = combos.map((c, i) => `${String.fromCharCode(65 + i)}: ${c.join(', ')}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 복사 실패 시 무시
    }
  }

  if (pool.length < 6) return null;

  if (combos.length === 0) {
    return (
      <button
        type="button"
        onClick={handlePick}
        className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base py-4 rounded-2xl shadow-lg shadow-amber-500/25 transition"
      >
        🎲 이 번호들로 추천 조합 받기
      </button>
    );
  }

  return (
    <section className="bg-slate-900/90 border border-amber-400/30 rounded-2xl p-4 space-y-3 shadow-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">🎲 많이 나온 번호 추천 조합</h2>
        <button
          type="button"
          onClick={handleCopy}
          className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition"
        >
          {copied ? '복사됨' : '전체 복사'}
        </button>
      </div>

      <ul className="space-y-2">
        {combos.map((c, i) => (
          <li key={c.join(',')} className="flex items-center gap-2.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
            <span className="text-xs font-bold text-slate-500 w-4">{String.fromCharCode(65 + i)}</span>
            <span className="flex gap-1.5">
              {c.map((n) => (
                <LottoBall key={n} num={n} size="sm" />
              ))}
            </span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={handlePick}
        className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm py-3 rounded-xl shadow-lg shadow-amber-500/25 transition"
      >
        🔄 다시 뽑기
      </button>

      <Link href="/" className="block text-center text-xs text-indigo-300 hover:underline">
        목표 등수(1~5등)에 맞춘 AI 조합도 받아보기 →
      </Link>
    </section>
  );
}
