import Link from 'next/link';

export default function InfoPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen px-4 py-8">
      <article className="max-w-2xl mx-auto space-y-5 text-sm leading-relaxed text-slate-300">
        <Link href="/" className="text-xs text-amber-400 hover:underline">
          ← 로또 분석기로 돌아가기
        </Link>
        <h1 className="text-2xl font-extrabold text-white">{title}</h1>
        {children}
      </article>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold text-white">{title}</h2>
      {children}
    </section>
  );
}
