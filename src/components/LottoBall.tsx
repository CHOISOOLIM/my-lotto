export function ballColor(num: number): string {
  if (num <= 10) return 'bg-amber-400 text-slate-950';
  if (num <= 20) return 'bg-sky-400 text-slate-950';
  if (num <= 30) return 'bg-rose-400 text-white';
  if (num <= 40) return 'bg-slate-400 text-slate-950';
  return 'bg-emerald-400 text-slate-950';
}

export default function LottoBall({ num, size = 'md', bonus = false }: { num: number; size?: 'sm' | 'md'; bonus?: boolean }) {
  const dim = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-10 h-10 text-sm';
  return (
    <span
      className={`${dim} rounded-full inline-flex items-center justify-center font-extrabold shadow-md ${ballColor(num)} ${
        bonus ? 'ring-2 ring-amber-400/60' : ''
      }`}
    >
      {num}
    </span>
  );
}
