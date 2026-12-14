import type { HotNumber } from '../lib/hotNumbers';
import LottoBall from './LottoBall';

// 많이 나온 번호 순위표 (5칸씩 줄바꿈 — 모바일에서도 한눈에)
export default function HotNumbers({ hot }: { hot: HotNumber[] }) {
  if (hot.length === 0) {
    return <p className="text-sm text-slate-400 text-center py-6">당첨 데이터를 불러오지 못했습니다.</p>;
  }
  return (
    <ol className="grid grid-cols-5 gap-x-1 gap-y-3">
      {hot.map((h, idx) => (
        <li key={h.num} className="flex flex-col items-center gap-1">
          <span className="text-[11px] font-bold text-amber-300 leading-none">{idx + 1}위</span>
          <LottoBall num={h.num} />
          <span className="text-[11px] font-semibold text-slate-200 leading-none">{h.count}번</span>
        </li>
      ))}
    </ol>
  );
}
