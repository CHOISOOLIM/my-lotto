import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage from '../../components/InfoPage';
import { GUIDES } from '../../lib/guides';
import { SITE_NAME } from '../../lib/site';

export const metadata: Metadata = {
  title: `로또 안내: 당첨 확률·당첨금 세금·수령 방법 | ${SITE_NAME}`,
  description:
    '로또 6/45 1등 확률 계산법, 당첨금 세금과 실수령액, 수령 장소와 기한, 등수별 당첨 기준, 구매 방법을 쉽게 정리한 안내 글 모음입니다.',
  alternates: { canonical: '/guide' },
};

export default function GuideIndexPage() {
  return (
    <InfoPage title="로또 안내">
      <p>로또를 살 때, 당첨됐을 때 알아두면 좋은 내용을 쉽게 정리했어요.</p>
      <ul className="divide-y divide-slate-800 border-y border-slate-800">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/guide/${g.slug}`} className="block py-3 hover:bg-slate-900/60">
              <span className="block font-semibold text-white">{g.title}</span>
              <span className="block text-xs text-slate-400 mt-0.5">{g.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </InfoPage>
  );
}
