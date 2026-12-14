import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { GUIDES, GUIDES_UPDATED, getGuide } from '../../../lib/guides';
import { SITE_NAME } from '../../../lib/site';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return { title: `로또 안내 | ${SITE_NAME}` };
  return {
    title: `${guide.title} | ${SITE_NAME}`,
    description: guide.description,
    alternates: { canonical: `/guide/${guide.slug}` },
    openGraph: {
      title: guide.title,
      description: guide.description,
      url: `/guide/${guide.slug}`,
      type: 'article',
      locale: 'ko_KR',
    },
  };
}

async function GuideContent({ params }: Props) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const others = GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <article className="space-y-5 text-sm leading-relaxed text-slate-300">
      <Link href="/guide" className="text-xs text-amber-400 hover:underline">
        ← 로또 안내 글 목록
      </Link>
      <header className="space-y-1">
        <h1 className="text-xl font-extrabold text-white leading-snug">{guide.title}</h1>
        <p className="text-xs text-slate-500">{GUIDES_UPDATED} 기준</p>
      </header>

      {guide.sections.map((s) => (
        <section key={s.heading} className="space-y-2">
          <h2 className="text-base font-bold text-white">{s.heading}</h2>
          {s.paragraphs?.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {s.list && (
            <ul className="list-disc pl-5 space-y-1">
              {s.list.map((li, i) => (
                <li key={i}>{li}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <p className="text-xs text-slate-500">
        이 글은 일반적인 안내이며, 제도는 바뀔 수 있어요. 정확한 내용은 동행복권 공식 홈페이지에서 확인해 주세요.
      </p>

      <nav className="border-t border-slate-800 pt-4 space-y-2">
        <h2 className="text-xs font-semibold text-slate-400">다른 안내 글</h2>
        <ul className="space-y-1.5 text-sm">
          {others.map((g) => (
            <li key={g.slug}>
              <Link href={`/guide/${g.slug}`} className="text-amber-400 hover:underline">
                {g.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}

export default function GuidePage({ params }: Props) {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Suspense fallback={<p className="text-sm text-slate-400">글을 불러오는 중입니다...</p>}>
          <GuideContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
